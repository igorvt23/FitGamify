# FitGamify — Regras de Negócio

Este documento descreve as regras de negócio do app e onde cada uma está implementada.
As regras marcadas com 🧪 têm testes unitários em `__tests__/`.

---

## 1. Visão geral

O FitGamify é um app **offline-first** de treinos com gamificação:

- Treinos, perfil privado, conquistas e preferências ficam no **SQLite local** (`src/db/database.ts`). Avatar e água migram do AsyncStorage antigo; o backup privado sincroniza essas preferências por UID. Dados sociais opt-in ficam em coleções próprias do Firebase.
- A conexão é aberta com `openDatabaseAsync` dentro de `initDatabase`, antes da criação
  das tabelas, migrações e carga inicial. Importar o módulo não abre o banco.
  Isso evita a dependência de `SharedArrayBuffer` da abertura síncrona no navegador.
  O arquivo continua sendo `fitgamify.db`; dados e regras de migração são preservados.
  Cobertura: `__tests__/databaseInitialization.test.ts`.
- O **Firebase** é opcional e serve para **login** e **backup em nuvem**.
- Sem configuração do Firebase, o SQLite e a interface inicializam, mas o login fica indisponível. Apagar os dados do app apaga o banco local.

---

## 2. Treinos e planejamento

### 2.1 Modelos de treino (templates)
- Um modelo tem nome, grupo muscular, ordem, dias da semana atribuídos e flag de ativo.
- Cada modelo tem uma lista de exercícios com **esquema de séries/repetições** (ex.: `1x15,2x12,2x8`) e peso planejado.
- Modelos e exercícios **desativados** não aparecem nas sugestões e não podem ser usados para criar treino
  (`createWorkoutForDate` lança erro *"Este treino esta desativado."*).

### 2.2 Modos de agenda (`WorkoutScheduleMode`)
| Modo | Regra |
|------|-------|
| `sequence` | Treinos em loop na ordem definida (A → B → C → A…). A sugestão do dia é o **próximo modelo ativo** da sequência. |
| `weekday` | A sugestão do dia são **todos os modelos ativos** atribuídos ao dia da semana atual. |

Implementação: `getSuggestedTemplatesForDate` em `src/db/database.ts`.

### 2.3 Sessões de treino
- Uma sessão pertence a uma data (`dateIso`) e pode haver **várias sessões no mesmo dia** (`sessionIndex`).
- Ao criar uma sessão a partir de um modelo, os exercícios do modelo são copiados para a sessão.
- Sem modelo, a sessão é criada com exercícios padrão (Agachamento, Supino, Remada).
- O usuário registra por exercício: peso, intensidade, séries executadas e se concluiu.
- Cada exercício do modelo pode ter um músculo alvo primário. Ao criar a sessão, esse alvo é copiado para o histórico; editar o modelo só afeta sessões futuras.
- O mapa muscular do Dashboard considera o dia local selecionado pela aplicação. Uma sessão conta para cada músculo no máximo uma vez, quando o exercício é concluído ou a sessão recebe check-in. O preenchimento aumenta com até três sessões no mesmo dia.
- Sessões antigas sem alvo por exercício usam o texto do grupo muscular do modelo como aproximação quando ele corresponde a grupos conhecidos; grupos personalizados sem correspondência não pintam o mapa.
- A migração adiciona colunas opcionais no SQLite. Backups antigos sem músculo continuam válidos e são restaurados com alvos vazios.
- **Próximos treinos** 🧪: a aba Treino lista os treinos planejados para os próximos 14 dias (a partir de amanhã), agrupados por data.
  Entram só treinos ativos e sem check-in, ordenados por data e `sessionIndex`, sem repetir IDs. É assim que os treinos criados
  pela API do JARVIS para outros dias aparecem no app; o treino de hoje aparece no card principal. Implementação: `src/core/upcomingWorkouts.ts`.
- Treinos criados pela API chegam ao aparelho pela sincronização com a nuvem (ao entrar na conta, ao voltar para o app e ao reconectar),
  mesclados por ID com os treinos locais, sem duplicar.

### 2.4 Mapa muscular diário
- A tela Planos permite adicionar exercício ao editar um modelo e definir o músculo alvo de cada exercício.
- O Dashboard mostra vistas frontal e traseira. Uma nova sessão concluída com o mesmo músculo aumenta a opacidade; após três sessões, a intensidade visual atinge o máximo.
- Músculos suportados: peito, costas, ombros, bíceps, tríceps, antebraços, abdômen, glúteos, quadríceps, posterior de coxa e panturrilhas.
- Durante o treino, exercícios concluídos já aparecem no mapa antes do check-in final. Ao finalizar, os demais alvos do treino entram no mesmo registro sem duplicar a sessão.

Implementação: `src/core/muscleTraining.ts`, `src/components/MuscleTrainingMap.tsx` e `src/db/database.ts`.

### 2.5 Renovação de treino 🧪
- Um modelo **ativo** deve ser renovado a cada **3 meses** contados da criação (`TEMPLATE_REFRESH_INTERVAL_MONTHS`).
- O prazo preserva o dia do mês; se o mês final não tiver esse dia (ex.: 31/01 + 3 meses), usa o último dia do mês (30/04).
- Modelos inativos ou com data inválida nunca são cobrados.

Implementação: `src/core/templateRefresh.ts`.

---

## 3. Check-in e sequência (streak) 🧪

### 3.1 Check-in
- O check-in marca a sessão como concluída (`checkedInAtIso`). Cada sessão só pode receber **um** check-in.
- Opcionalmente registra a intensidade geral do treino.
- Após o check-in: atualiza a sequência, verifica conquistas, envia notificação motivacional e agenda backup.

### 3.2 Regra diária anterior (`calculateUpdatedStreak`)
Aplica-se enquanto não houver meta semanal configurada.
A comparação é por **dia do calendário local**, não por janelas de 24h.

| Último check-in | Resultado | Efeito na sequência |
|-----------------|-----------|---------------------|
| Nenhum / data inválida | `1` | sequência = atual + 1 |
| Hoje | `0` | não muda (2º treino do dia não conta em dobro) |
| Ontem | `1` | sequência + 1 |
| Antes de ontem | `-1` | sequência reinicia em 1 |

### 3.3 Quebra da sequência diária anterior (`reconcileStreakAfterMissedDay`)
Aplica-se somente sem meta semanal.
- Ao abrir o app (e a cada virada de dia), se o último check-in foi **antes de ontem**, a sequência é **zerada**.
- Sem check-in anterior ou com data inválida, a sequência é 0.
- Valores inválidos (negativos, fracionados, NaN) são normalizados para inteiros ≥ 0.

Implementação: `src/core/streak.ts` e `refreshAll`/`doCheckIn` em `src/state/AppContext.tsx`.

---

### 3.4 Frequência semanal e descanso
Após definir a meta, ofensiva continua em **dias treinados**, acumulando nas semanas cumpridas e incluindo os dias da semana atual. Descanso não zera a sequência; uma semana fechada sem meta cumprida interrompe a sequência anterior. Primeira semana adaptada aos dias restantes; depois vale a meta completa. Definição permitida uma vez por semana, nova edição na segunda, com escolha por quantidade ou dias e preservação de histórico/backup. Regras e exemplos: [META_SEMANAL.md](./META_SEMANAL.md).

## 4. Conquistas 🧪

Conquistas são liberadas no check-in, **uma única vez** cada.

| Código | Regra |
|--------|-------|
| `first_checkin` | 1 treino concluído |
| `workout_10` | 10 treinos concluídos |
| `workout_25` | 25 treinos concluídos |
| `workout_50` | 50 treinos concluídos |
| `streak_3` | sequência ≥ 3 dias |
| `streak_7` | sequência ≥ 7 dias |
| `streak_14` | sequência ≥ 14 dias |
| `streak_30` | sequência ≥ 30 dias |

- "Treinos concluídos" = sessões com check-in (sessões sem check-in não contam).
- Título e descrição vêm das traduções (`achievement.*`).

Implementação: `src/core/gamification.ts`.

---

## 5. Ofensiva e níveis do mascote 🧪

### 5.1 Ciclo do mascote
- O primeiro ciclo de **12 meses** começa no primeiro check-in válido do histórico.
- O perfil escolhe a sequência no primeiro ciclo; ao completar 12 meses, o mascote troca para a sequência em forma.
- Cada ciclo de 12 meses seguinte começa no nível 1 da sequência em forma.
- Dias de treino anteriores ao início do ciclo atual não avançam seu nível.

Implementação: `getAnnualMascotEvolution` em `src/core/annualMascot.ts`.

### 5.2 Níveis
- São **53 níveis**, com títulos em PT-BR, EN e ES, cobrindo o estágio inicial e 52 evoluções semanais.
- No Dashboard, sobe **1 nível a cada 7 dias UTC únicos com check-in dentro do ciclo atual** (`getAnnualMascotEvolution` e `OFFENSIVE_DAYS_PER_LEVEL`). Descanso não apaga o nível; o aniversário de 12 meses inicia um novo ciclo no nível 1.
  - Nível 1: 0–6 dias · Nível 2: 7–13 dias · Nível N: a partir de `(N − 1) × 7` dias.
- `requiredOffensiveDays` = dias mínimos para **alcançar** o nível.
- "Próximo nível em X dias" = dias que faltam para o próximo nível; no nível máximo mostra "nível máximo".
- Valores inválidos (negativos, NaN) são tratados como 0 dias.

### 5.3 Fases
| Fase | Níveis |
|------|--------|
| 1 | 1–7 |
| 2 | 8–15 |
| 3 | 16–23 |
| 4 | 24–30 |
| 5 | 31+ |

### 5.4 Avatar personalizável
A aparência da Home e do perfil é escolhida no perfil: o mesmo macaco, masculino/feminino, mais magro/encorpado, com/sem óculos. Há três estágios após 0, 7 e 14 dias UTC com check-in. No Dashboard, o primeiro ciclo usa o objetivo do perfil; os ciclos seguintes usam a spritesheet em forma, com 53 quadros, reiniciada no nível 1.

Assets, limites de quadros, persistência e geração: [AVATARES.md](./AVATARES.md). O Dashboard usa as spritesheets anuais por objetivo; a personalização social permanece independente.

### 5.5 Normalização do objetivo 🧪
O objetivo aceita texto livre e é convertido (`normalizeFitnessGoal`), ignorando acentos/maiúsculas:
- contém *gain, ganh, massa, masa, muscle, bulk, hipertrof* → `gain`
- contém *lose, emagrec, fat, perder, slim, cut, bajar* → `lose`
- contém *maintain, manter, saud, health, equilibr, keep* → `maintain`
- qualquer outro valor / vazio → `maintain`

---

## 6. Notificações
- **Motivacional:** enviada após cada check-in.
- **Lembrete de treino:** semanal, nos dias e horário configurados em Ajustes; desligado ou sem dias = nenhum lembrete.
- **Renovação de treino:** avisa quando há modelos com mais de 3 meses (ver 2.4).
- Sem permissão de notificação, nada é agendado.
- No web, a inicialização não solicita permissão e o agendamento de lembretes é
  ignorado: o agendamento local usado pelo app é nativo. A abertura do app não
  depende de responder a uma solicitação de permissão do navegador.

Implementação: `src/services/notifications.ts`.

---

## 7. Conta e backup em nuvem (Firebase)
- Contas novas no Firebase Authentication com e-mail/senha. Contas e backups do provedor anterior não são importados; o SQLite local é preservado.
- Cadastro cria o usuário e `user_profiles/{uid}`, envia confirmação por e-mail, encerra a sessão e retorna a Login. Se o envio falhar, a conta já pode existir: entrar e reenviar em Ajustes. Se salvar o perfil falhar, a conta pode já existir; o usuário deve entrar para completar o fluxo.
- Login aguarda a restauração da sessão persistida. Na web, usa a persistência padrão do Firebase; no Android/iOS, AsyncStorage pelo SDK.
- Ajustes permite reenviar confirmação, atualizar o estado de verificação e solicitar redefinição para o próprio e-mail. Reenvio tem espera de 60 segundos após sucesso.
- Recuperação envia um e-mail cujo link abre a página de redefinição hospedada pelo Firebase. Depois de definir a senha, o usuário volta ao app e entra. Não depende de callback para localhost ou deep link nativo.
- Perfis e backups só podem ser acessados pelo próprio UID, validado no serviço local e nas regras do Firestore (`firestore.rules`). Usuários anônimos e acesso a dados alheios são negados.
- Após salvar, o backup agrupa alterações por cerca de 2 segundos. Um token de pendência por UID fica no SQLite até a transação do Firebase concluir; a limpeza do token é condicional para não perder alterações feitas durante o envio.
- Sem rede, o salvamento local não espera o Firebase. A tentativa recomeça ao voltar online, retomar/reabrir o app e entrar na conta; falhas usam espera progressiva até 5 minutos. Ajustes mostra se está local, pendente, enviando ou sem pendências.
- Na primeira abertura após esta atualização, uma conta antiga sem marcador envia o snapshot local uma vez para recuperar alterações offline da versão anterior. Depois, só alterações novas criam pendências.
- O snapshot inclui avatar, lembrete de água, tema e idioma, além dos dados existentes. Campos opcionais preservam compatibilidade com backups anteriores. Os dados sociais e logs de erro ficam fora do backup privado.
- Em conflito entre aparelhos, vence o snapshot cujo envio conclui por último. Não há merge de registros; um snapshot offline antigo pode substituir dados enviados por outro aparelho.
- O backup é serializado como JSON ASCII e dividido em até 8 documentos de 512 KiB, limite total de 4 MiB. Esse teto evita ultrapassar os limites por documento/requisição do Firestore; excesso gera erro e preserva os dados locais.
- Manifesto `user_backups/{uid}` contém formato, número de partes e data; partes ficam em `chunks/{index}`. Uma transação grava o conjunto e remove partes antigas excedentes. Falha não publica backup parcial.
- Restauração lê manifesto e partes em transação para evitar mistura entre versões concorrentes. Conta sem backup retorna `null`. Falhas, partes ausentes e formato inválido interrompem a operação antes de importar dados locais.
- Restauração exige confirmação, validação profunda antes de SQL e transação SQLite com rollback em falha. Sincronização automática é suspensa durante importação. Sem backup, informa ausência.
- Restauração válida mantém o comportamento existente: substitui o conteúdo local pelo backup da conta. Não executamos restauração real sobre dados do usuário durante a migração.
- Sem configuração, o Firebase não é inicializado e não bloqueia a abertura da interface; as mudanças ficam no SQLite local e login/sincronização precisam da configuração.
- Testes: `auth.test.ts`, `firebase.test.ts`, `authErrors.test.ts`, `cloudBackup.test.ts` e `backupChunks.test.ts`.
- Configuração e validação manual: [FIREBASE.md](./FIREBASE.md).

---

## 8. Idiomas e tema
- Idiomas: PT-BR, EN, ES (`src/i18n/translations.ts`). Fallback de títulos de nível: PT-BR.
- Tema claro/escuro (`src/theme`).
- Interface web: login, cadastro e recuperação usam `src/components/AuthLayout.tsx`.
  A partir de 900 px, mascote e formulário ficam lado a lado, com conjunto limitado
  a 960 px e formulário de 420 px. Abaixo disso, usam uma coluna de até 460 px,
  com rolagem vertical. As regras de autenticação permanecem nas telas existentes.
- Após login, o web usa conteúdo de até 1200 px e navegação lateral a partir de 1100 px. Abaixo disso, barra arredondada com Home central elevado abre o treino do dia. Painéis usam duas colunas a partir de 700 px. O gráfico mede o próprio card. Detalhes em [INTERFACE.md](./INTERFACE.md).
- O favicon web usa `src/img/monkey-transparent.png`, sem fundo branco; os ícones
  de instalação Android/iOS permanecem os originais. O mesmo recorte aparece nas
  telas de autenticação web. Gerado com imagegen a partir do ícone existente:
  preservar macaco, faixa e halter; remover fundo branco e arcos decorativos;
  transparência real, enquadramento quadrado e sem texto.

---

## 9. Qualidade

```powershell
npm test          # testes unitários
npm run lint      # lint
npx tsc --noEmit  # checagem de tipos
```

## 10. XP, amizades, salas e água

XP diário, aprovação de amizade/entrada, limites e implantação manual das permissões estão em [GAMIFICACAO_SOCIAL.md](./GAMIFICACAO_SOCIAL.md). XP pessoal é calculado pelos check-ins, sem nova tabela ou contadores duplicados. Salas não acessam backup nem dados físicos. Preferências de avatar/água são por conta/dispositivo; perfil público só é criado por ação explícita do usuário.
