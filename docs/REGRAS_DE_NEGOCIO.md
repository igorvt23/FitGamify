# FitGamify — Regras de Negócio

Este documento descreve as regras de negócio do app e onde cada uma está implementada.
As regras marcadas com 🧪 têm testes unitários em `__tests__/`.

---

## 1. Visão geral

O FitGamify é um app **offline-first** de treinos com gamificação:

- Todos os dados ficam no **SQLite local** (`src/db/database.ts`).
- O **Supabase** é opcional e serve para **login** e **backup em nuvem**.
- Sem Supabase o app funciona normalmente, mas apagar o app apaga os dados.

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

### 2.4 Renovação de treino 🧪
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

### 3.2 Cálculo da sequência (`calculateUpdatedStreak`)
A comparação é por **dia do calendário local**, não por janelas de 24h.

| Último check-in | Resultado | Efeito na sequência |
|-----------------|-----------|---------------------|
| Nenhum / data inválida | `1` | sequência = atual + 1 |
| Hoje | `0` | não muda (2º treino do dia não conta em dobro) |
| Ontem | `1` | sequência + 1 |
| Antes de ontem | `-1` | sequência reinicia em 1 |

### 3.3 Quebra da sequência (`reconcileStreakAfterMissedDay`)
- Ao abrir o app (e a cada virada de dia), se o último check-in foi **antes de ontem**, a sequência é **zerada**.
- Sem check-in anterior ou com data inválida, a sequência é 0.
- Valores inválidos (negativos, fracionados, NaN) são normalizados para inteiros ≥ 0.

Implementação: `src/core/streak.ts` e `refreshAll`/`doCheckIn` em `src/state/AppContext.tsx`.

---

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

### 5.1 Dias de ofensiva
- **Dia de ofensiva** = dia do ano atual com **pelo menos um** treino com check-in.
- Vários treinos no mesmo dia contam como **um** dia.
- O contador **zera na virada do ano** (reset anual do avatar).

Implementação: `countOffensiveDaysInYear` em `src/core/offensiveLevels.ts`.

### 5.2 Níveis
- São **37 níveis**, com títulos em PT-BR, EN e ES.
- Sobe **1 nível a cada 7 dias** de ofensiva (`OFFENSIVE_DAYS_PER_LEVEL`).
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

### 5.4 Imagem do mascote por objetivo
O objetivo do perfil define a pasta de imagens:

| Objetivo | Pasta | Imagens próprias |
|----------|-------|------------------|
| `lose` (emagrecer) | `src/img/fat` | níveis 1–4, depois repete a do nível 4 |
| `gain` (ganhar massa) | `src/img/skinny` | níveis 1–11, depois repete a do nível 11 |
| `maintain` (manter) | `src/img/in_shape` | níveis 1–4, depois repete a do nível 4 |

- Toda imagem usada precisa estar registrada em `src/core/offensiveImageSources.ts`
  (o Metro só empacota imagens com import estático). Há um teste que falha se faltar alguma.
- **Para adicionar uma imagem nova:** coloque o arquivo na pasta, atualize
  `OFFENSIVE_LEVEL_IMAGE_HREFS_BY_GOAL` e adicione o import em `offensiveImageSources.ts`.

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

Implementação: `src/services/notifications.ts`.

---

## 7. Conta e backup em nuvem (Supabase)
- Login por e-mail/senha, cadastro e recuperação de senha (`src/services/auth.ts`).
- Backup: o banco local inteiro é exportado (`exportBackupPayload`) e salvo em `user_backups`
  (um registro por usuário, `upsert` por `user_id`).
- **Backup automático:** com usuário logado, ~2s após cada alteração. Falhas (offline / Supabase fora do ar)
  são registradas no log de erros do app e não interrompem o uso.
- Restauração: baixa o backup do usuário e substitui os dados locais.
- Segurança: Row Level Security garante que cada usuário só lê/escreve os próprios dados (`supabase.sql`).

---

## 8. Idiomas e tema
- Idiomas: PT-BR, EN, ES (`src/i18n/translations.ts`). Fallback de títulos de nível: PT-BR.
- Tema claro/escuro (`src/theme`).

---

## 9. Qualidade

```powershell
npm test          # testes unitários
npm run lint      # lint
npx tsc --noEmit  # checagem de tipos
```
