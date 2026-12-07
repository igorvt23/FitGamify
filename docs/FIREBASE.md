# Firebase — FitGamify

## Projeto e plano

- Projeto: `fitgamify-d83c5`, criado na conta Google do proprietário.
- Plano: Spark, sem conta de faturamento vinculada.
- App registrado: FitGamify Expo, usando o Firebase JavaScript SDK 12 para web e Expo Go.
- Authentication: somente e-mail/senha ativado.
- Cloud Firestore: edição Standard, banco `(default)`, região `southamerica-east1` (São Paulo).
- Analytics, Gemini, SMS, Storage, Firebase Functions e backups gerenciados pagos não são necessários para a sincronização do app. A integração JARVIS usa uma Vercel Function separada.
- Contas e backups do Supabase não são migrados. Treinos no SQLite local são preservados. `supabase.sql` é um script legado sem uso pelo app atual.

## Configuração local

Copie os valores da configuração pública do app Web em Configurações do projeto para `.env`:

```dotenv
EXPO_PUBLIC_FIREBASE_API_KEY=
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=
EXPO_PUBLIC_FIREBASE_PROJECT_ID=
EXPO_PUBLIC_FIREBASE_APP_ID=
```

Esses campos identificam o app cliente. Não colocar chave privada, arquivo de service account ou credencial administrativa no aplicativo. `.env` permanece ignorado pelo Git.

`app.config.js` passa os valores ao Expo; `src/services/firebase.ts` inicializa o SDK sob demanda. Sem configuração completa, a interface e o SQLite abrem, mas login/backup ficam indisponíveis. Reinicie o Expo após mudar o `.env`.

## Dados e segurança

As regras publicadas no console correspondem a `firestore.rules`:

- `user_profiles/{uid}`: perfil da própria conta.
- `user_backups/{uid}`: manifesto do backup.
- `user_backups/{uid}/chunks/{index}`: partes do JSON.
- Apenas `request.auth.uid == uid` pode ler ou gravar. Os demais caminhos permanecem negados.
- O serviço local também confere o UID antes de consultar o banco. A proteção efetiva entre usuários fica nas regras do Firestore.
- O snapshot privado inclui treinos, perfil, modelos, conquistas, meta semanal, avatar e preferências de lembretes, tema e idioma. Foto de perfil, erros locais e dados sociais não entram no backup.

## API JARVIS na Vercel

A API server-side usa `firebase-admin` para ler e atualizar o snapshot `user_backups/{JARVIS_OWNER_UID}`. O Admin SDK ignora as regras do Firestore; por isso o handler fixa o projeto `fitgamify-d83c5`, exige `JARVIS_OWNER_UID` no servidor e não aceita UID em requests. A service account deve ser dedicada, ter somente `roles/datastore.user` e ficar em `FIREBASE_SERVICE_ACCOUNT_JSON` nos secrets da Vercel. A credencial nunca pode entrar no bundle Expo ou no repositório.

Todas as rotas também exigem `JARVIS_API_TOKEN`. O token é independente da senha Firebase. O PATCH pode inativar, nunca reativar; não há DELETE. As alterações são mescladas transacionalmente com o snapshot para que sincronizações antigas do app não restaurem um treino inativo. Detalhes, payloads e curl em [INTEGRACAO_JARVIS.md](../INTEGRACAO_JARVIS.md).

O backup usa até oito documentos de 512 KiB, total de 4 MiB de JSON ASCII. A codificação conserva acentos e emojis. O teto limita o tamanho da transação e não é o limite total de armazenamento do plano. Excesso gera erro, sem excluir dados locais.

Uma transação de gravação lê o manifesto e substitui partes e manifesto em conjunto; partes excedentes do backup anterior são removidas. A restauração lê em transação, rejeita partes ausentes e valida o formato antes da importação. Sem backup, retorna `null`. As consultas usam caminhos diretos; não há varredura de coleções ou listeners permanentes.

O backup normal pequeno usa uma leitura de manifesto e duas gravações (manifesto + uma parte). A restauração pequena usa duas leituras. Depois de um salvamento local, as alterações são agrupadas por dois segundos antes do envio.

Cada alteração autenticada grava um token de pendência por UID em `app_settings`. O token só é removido após o envio terminar e somente se nenhuma alteração mais nova tiver atualizado o marcador. Sem conexão, os dados continuam no SQLite e o envio tenta novamente com espera progressiva até cinco minutos; a tentativa também começa ao receber `online`, reabrir/retomar o app ou entrar na conta. Não há polling contínuo nem listeners de Firestore.

Na primeira abertura de uma instalação antiga, sem marcador de sincronização anterior, o snapshot SQLite atual é enviado uma vez para capturar dados que a versão antiga talvez tenha deixado offline. Depois disso, somente alterações novas criam pendências.

No primeiro login, backup existente é restaurado como antes. Se não existir backup, os dados locais são enviados. Se houver envio local pendente para a conta, o app preserva o SQLite e envia esse snapshot. Em conflito entre aparelhos, vence o snapshot cujo envio termina por último, conforme a regra escolhida pelo proprietário; não há merge por treino e uma edição offline antiga pode substituir dados enviados por outro aparelho.

Avatar e lembrete de água, antes guardados em AsyncStorage por UID, migram para `app_settings` sem perder os valores existentes. Tema e idioma passam a ser persistidos ali também. Os campos novos são opcionais na validação/importação para aceitar backups antigos.

## Fluxos de conta

Cadastro → Firebase Authentication → perfil no Firestore → envio de confirmação → encerra a sessão → Login. Falha no envio permite entrar e reenviar por Ajustes, sem repetir cadastro.

Login → valida e-mail/senha no Firebase → consulta perfil → verifica pendência local → restaura snapshot remoto se existir e não houver pendência local; caso contrário preserva e envia o snapshot local → atualiza o contexto e abre o app. Não regrava o mesmo perfil sem necessidade.

Se salvar o perfil falhar depois de criar o usuário, a conta já pode existir: o serviço encerra a sessão e informa erro. É possível entrar com a conta criada; não é preciso cadastrar o mesmo e-mail novamente.

Esqueci minha senha → valida o formato do e-mail → Firebase envia o link → usuário escolhe a nova senha na página hospedada pelo Firebase → volta ao app para entrar. Nenhuma tela local de nova senha ou redirecionamento para localhost é necessário. A mensagem de envio não comprova entrega; conferir caixa de entrada e spam.

Não usar a senha antiga do Supabase: o usuário deve criar uma conta nova no app. A senha é definida pelo próprio usuário; não fica no código, nos testes ou na documentação.

## Validação

- Testes unitários: cadastro, login inválido, recuperação, estado persistido, ausência de configuração, isolamento por UID, backup novo, falhas de rede/permissão, partes ausentes, Unicode e limite de tamanho.
- Regras publicadas verificadas no simulador do console: leitura anônima negada, titular permitido e leitura de partes de outra conta negada. São simulações, sem criar contas ou gravar dados de teste na nuvem.
- Conexão real web validada com login de credenciais fictícias: Firebase respondeu e o app apresentou a mensagem traduzida de credenciais inválidas, em vez de falha de DNS. Não foi criada conta de teste.
- Exportações web e Android (incluindo compilação Hermes) passaram. A exportação Android não substitui execução em um aparelho.
- Executar `npm test -- --runInBand`, `npm run typecheck`, `npm run lint` e `npm run build:web`.
- Validação real final: entrar, salvar dados com e sem rede, reabrir e confirmar que o estado passa de pendente para sincronizado. Restauração manual deve ser testada somente quando houver autorização para substituir o conteúdo local.

## Referências oficiais

- [Firebase com Expo](https://docs.expo.dev/guides/using-firebase/)
- [Plano Spark](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans)
- [Recuperação de senha](https://firebase.google.com/docs/auth/web/manage-users)
- [Transações](https://firebase.google.com/docs/firestore/manage-data/transactions)
- [Limites do Firestore](https://firebase.google.com/docs/firestore/quotas)

O plano gratuito tem cotas, não uso ilimitado. A configuração permanece no Spark; nenhum recurso que exige Blaze deve ser ativado sem solicitação do proprietário.

## Confirmação e revisão atual

Ajustes permite reenviar confirmação, recarregar `emailVerified` e solicitar recuperação para o e-mail da sessão. Recuperação usa resposta genérica e espera de 60 segundos após sucesso. Não exige SMTP próprio. Ambos os e-mails foram enviados pelo Firebase e o proprietário confirmou o recebimento. Isso comprova entrega, sem afirmar que a senha foi alterada ou o link de confirmação concluído.

Importação valida todos os registros antes de SQL e usa transação local. Restauração pede confirmação e suspende autosync. Testes adicionais em `validateBackup.test.ts` e `databaseInitialization.test.ts`.

Hospedagem estática ainda pendente: [publicação manual](./PUBLICACAO_WEB.md). Revisão de dependências e limites: [segurança](./SEGURANCA.md).

## Comunidade (cliente preparado, ativação manual pendente)

`players` é separado do perfil privado `user_profiles`; só publica UID, apelido, avatar e código. Amizades, salas e XP diário usam coleções próprias. As regras atuais continuam privadas e ainda negam essas coleções novas. Não liberar backups ou dados pessoais para habilitar a comunidade. Código de regras completo, limitações e roteiro de teste em [GAMIFICACAO_SOCIAL.md](./GAMIFICACAO_SOCIAL.md). Nenhuma publicação foi executada nesta demanda.
