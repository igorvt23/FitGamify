# FitGamify (Expo)

App de gestão de treinos com gamificação, feito com React Native + Expo para Android, iOS e Web.

## Projeto feito com IA

Este projeto esta sendo desenvolvido inteiramente com inteligencia artificial, de ponta a ponta:

- Imagens com Nano Banana
- Estilo das telas com Figma Make
- Código com Codex

## Design no Figma

- [FitGamify MVP Design (Figma Make)](https://www.figma.com/make/8pqK3JqOSVD3RjxgXlk5Xg/FitGamify-MVP-Design?p=f&t=vz32m6okP6zqDFOf-0)

## Screenshots do app

<p align="center">
  <img src="./src/img/home_app.png" alt="Tela inicial com planos de treino" width="280" />
  <img src="./src/img/dashboard_app.png" alt="Tela de desempenho com grafico" width="280" />
  <img src="./src/img/treino_app.png" alt="Tela de treino" width="280" />
  <img src="./src/img/ajustes_app.png" alt="Tela de ajustes" width="280" />
</p>

Use estas paths para as imagens que voce enviou:
- `docs/screenshots/tela-home-planos.png`
- `docs/screenshots/tela-desempenho-dashboard.png`

## Perfil de teste (portfólio)

Na tela de login há o botão **Entrar com perfil de teste**, que abre o app direto na home sem criar conta. No web, o link `https://<seu-domínio>/?demo` faz o mesmo automaticamente.

- Os dados de demonstração (planos, histórico, streak e próximos treinos) ficam salvos só no navegador/aparelho de quem usa; nada vai para a nuvem.
- Ao tocar em **Sair** em Ajustes, os dados de teste são apagados e o app volta ao login.

## Regras de negócio

As regras do app (check-in, sequência, conquistas, níveis do mascote, backup etc.) estão documentadas em [docs/REGRAS_DE_NEGOCIO.md](./docs/REGRAS_DE_NEGOCIO.md).

## Requisitos

- Node.js 24 LTS (validado para o app Expo e as Functions da Vercel)
- npm 10+
- App Expo Go no celular (Android ou iPhone)

## Rodar localmente

1. Criar arquivo de ambiente:
   - `cp .env.example .env` (ou crie manualmente no Windows)
   - Preencha as quatro variáveis `EXPO_PUBLIC_FIREBASE_*` conforme [docs/FIREBASE.md](./docs/FIREBASE.md).
2. Instalar dependências:
   - `npm install`
3. Subir o app:
   - `npx expo start`
4. Abrir no celular:
   - Android: escaneie o QR Code no Expo Go ou rode `npm run android`.
   - iPhone: escaneie o QR Code no Expo Go.

## Scripts

- `npm run start` inicia o Expo
- `npm run ios` abre simulador iOS (somente em Mac)
- `npm run android` abre Android
- `npm run web` abre versão web
- `npm run test` roda testes unitários
- `npm run lint` roda lint

## Build para Web

- `npx expo export -p web` gera a versão estática em `dist/`.
- O Metro já está configurado para empacotar o WASM usado pelo SQLite no navegador.
- A abertura e as consultas SQLite do app são assíncronas, sem exigir
  `SharedArrayBuffer`. A inicialização web também ignora a permissão de notificações
  locais nativas para não bloquear a abertura da tela.
- Operações SQLite síncronas exigem isolamento entre origens. O arquivo
  `public/_headers` declara `Cross-Origin-Embedder-Policy: credentialless` e
  `Cross-Origin-Opener-Policy: same-origin` para hospedagens compatíveis.

## Testar na sua máquina (Windows)

No PowerShell, abra a pasta do projeto e execute:

```powershell
npm ci
npm test -- --runInBand
npm run lint
npm run typecheck
npm run build:web
npm run web
```

O último comando inicia o app no navegador. Para testar no celular, use `npm start`,
abra o Expo Go e escaneie o QR Code com o celular na mesma rede Wi-Fi.
Use um Expo Go compatível com o SDK 54; versões que não aceitam esse SDK exigem um build de desenvolvimento.

Confira manualmente: criar um modelo com exercícios, iniciar treino, salvar peso/repetições,
fazer check-in e reabrir o app para conferir a persistência. Valide também login, backup e
restauração com uma conta de teste; restauração substitui os dados locais.
Testes unitários e exportação não validam a interface nem a conexão real com Firebase.

## Mapa local do código (Graphify)

Mesma ferramenta usada no TVC: `graphifyy==0.9.94`, instalada em `.graphify-runtime`.
O mapa usa extração estrutural local (AST), sem enviar código para APIs.
Documentos e imagens não são analisados semanticamente nesse modo.

Para instalar em outro checkout com Python disponível:

```powershell
python -m venv .graphify-runtime
.\.graphify-runtime\Scripts\python.exe -m pip install "graphifyy[sql]==0.9.94"
```

Para atualizar o mapa e gerar relatório/HTML:

```powershell
.\.graphify-runtime\Scripts\python.exe -m graphify extract . --code-only --no-cluster --max-workers 2
.\.graphify-runtime\Scripts\python.exe -m graphify cluster-only . --no-label --no-viz
.\.graphify-runtime\Scripts\python.exe -m graphify export html
.\.graphify-runtime\Scripts\python.exe -m graphify query "pullBackup"
```

Abra `graphify-out/graph.html` no navegador e consulte `graphify-out/GRAPH_REPORT.md`.
A instalação e os resultados são locais e ignorados pelo Git; `.graphifyignore`
exclui dependências, builds, ambientes e o código Swift legado do mapa do app atual.
O grafo ajuda a investigar dependências; não substitui testes nem a documentação de negócio.

## Funcionalidades MVP

- Check-in diário
- Treino do dia com exercícios e imagens (ícone/referência)
- Home no treino do dia
- Sequência de treino em loop (padrao A > B > C), com ordem customizável
- Cadastro de treino por grupo muscular
- Cadastro de exercícios personalizados
- Registro de peso, intensidade e check por exercício
- Séries/repetições variáveis por exercício (ex.: `1x15,2x12,2x8`)
- Alertas locais (lembrete e mensagem motivacional)
- Gamificação com conquistas
- Dashboard com estatísticas, gráfico e mini calendario de histórico
- Tema claro/escuro
- PT-BR, EN e ES
- Offline-first com SQLite local
- Login por email/senha (Firebase)
- Backup/restauração em nuvem por usuario (Firebase)

## Persistência que não se perde

Para não perder dados ao trocar/apagar app:

1. Use o projeto Firebase no plano Spark (sem faturamento).
2. Ative Authentication > E-mail/senha e crie o Cloud Firestore Standard.
3. Publique as regras de [firestore.rules](./firestore.rules).
4. Preencha as variáveis de `.env.example` com a configuração pública do app Web.
5. Reinicie o Expo e entre na sua conta. Os dados salvam primeiro no SQLite e sincronizam automaticamente; em Ajustes, aguarde o status de sincronização.

Configuração, limites, recuperação de senha e validação: [docs/FIREBASE.md](./docs/FIREBASE.md).
Sem configurar o Firebase, o SQLite permanece local, mas o login não fica disponível.
Apagar os dados do navegador ou desinstalar o app apaga os dados locais.

## Rodar sempre e acessar no Android

Este app e offline-first: para abrir e usar no Android instalado, ele não depende de servidor local 24h.
O que precisa ficar online o tempo inteiro, se você usar login/backup, e o Firebase (que ja fica hospedado em nuvem).

### Desenvolvimento no celular (Expo Go)

1. Rode `npx expo start --tunnel`.
2. Abra o app Expo Go no Android.
3. Escaneie o QR code.

Use `--tunnel` quando o celular não consegue acessar sua rede local.

## Gerar e baixar APK no Android

1. Instale EAS CLI:
   - `npm install -g eas-cli`
2. Faca login na Expo:
   - `eas login`
3. Gere APK com o perfil `preview` (ja configurado em [eas.json](./eas.json)):
   - `eas build --platform android --profile preview`
4. Ao terminar, abra o link do build no navegador e baixe o `.apk`.
5. No Android, permita instalação de fontes desconhecidas para o navegador/gerenciador usado.
6. Instale o arquivo APK baixado.

Se quiser publicar na Play Store depois, gere AAB:

- `eas build --platform android --profile production`

## Interface, segurança e publicação

- [Interface arcade responsiva](./docs/INTERFACE.md)
- [Revisão de segurança e dependências](./docs/SEGURANCA.md)
- [Publicação web manual no Firebase Hosting](./docs/PUBLICACAO_WEB.md)

A interface local não está publicada automaticamente. Instalação reproduzível: `npm ci`. O adaptador local `tools/image-size-compat` mantém o Metro compatível com o parser corrigido de imagens.

## XP e comunidade

Home → Perfil e desafios: personalização do macaco (oito combinações, três estágios), missão diária e XP. Lembretes de água disponíveis no perfil e em Ajustes.

A área de amigos/salas tem cliente implementado, mas depende de regras novas do Firestore revisadas e aplicadas manualmente. Não está ativada entre contas nesta entrega. [Regras e ativação social](./docs/GAMIFICACAO_SOCIAL.md). [Assets e prompts dos avatares](./docs/AVATARES.md).

## Minha meta semanal

Home/Ajustes → definir quantidade ou dias da academia → revisar e confirmar. Uma definição por semana, nova edição na segunda. Ofensiva soma dias de treino respeitando a meta semanal; extras continuam rendendo XP. [Regras e testes](./docs/META_SEMANAL.md).
