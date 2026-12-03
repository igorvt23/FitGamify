# Revisão de segurança — 03/12/2026

## Dependências

Auditoria npm online inicial: 20 vulnerabilidades conhecidas (14 altas e 6 moderadas). Auditoria final: zero vulnerabilidades conhecidas. Evidências em `docs/auditorias/`. Isso não equivale a um pentest ou garantia de ausência de falhas.

Atualização do React Navigation 6 para 7 remove dependências vulneráveis antigas. Overrides atualizam grpc-js, postcss, glob, minimatch e tar mantendo Expo SDK 54.

`tools/image-size-compat` adapta a API antiga esperada pelo Metro ao parser corrigido `image-size@2.0.3`: nomes de arquivo são lidos como bytes antes do parser. A substituição direta pelo parser moderno quebra o bundle. Testes cobrem arquivo, bytes, callback e falhas. O lockfile deve acompanhar `package.json`; instalar com `npm ci`.

## Conta e dados

- Autorização por UID no serviço e nas regras do Firestore já existentes. Usuários anônimos e outros titulares não têm acesso aos documentos da conta.
- Senha permanece no Firebase Authentication, sem gravá-la no código ou SQLite. Configuração pública Firebase não substitui regras de acesso. Credenciais administrativas não devem entrar no bundle.
- Cadastro envia confirmação; Ajustes permite reenviar e recarregar o estado verificado. Não bloquear usuários antigos por confirmação sem decisão explícita de produto.
- Recuperação valida formato de e-mail, oferece mensagem genérica e espera de 60 segundos após sucesso. Limite de interface não substitui proteção do provedor contra abuso.
- Restauração exige confirmação, valida estrutura/IDs/tipos/referências antes de SQL e importa em transação SQLite. Falha reverte a transação; dados inválidos não executam exclusões.
- Pendências de sincronização ficam no SQLite por UID, retomam após rede/reabertura e são suspensas durante restauração. Conta sem backup inicia o primeiro envio dos dados locais; isso não é apresentado como restauração.
- Backup remoto é atômico, limitado a 4 MiB e acessível pelo titular. Não restaurar sobre dados reais em testes sem autorização.

## Limites e operação

Revisão cobre dependências, autenticação, isolamento por usuário e integridade de backup. Não foi executado pentest nem teste destrutivo sobre dados reais. Persistência de sessão segue Firebase/AsyncStorage; proteger também o dispositivo e não usar sessão compartilhada em computador público.

Não foram alteradas configurações de produção nesta revisão. App Check, política de senhas, proteção contra enumeração e monitoramento de cotas devem ser avaliados no console antes de ampliar o público; não ativar proteções sem validar os clientes atuais.

Publicação e cabeçalhos propostos: `PUBLICACAO_WEB.md`. Não servir Metro em produção.

## Validação executada

180 testes em 18 suítes passaram, incluindo falhas de autenticação, autorização por UID, validação de preferências, marcadores de sincronização e primeiro envio, transação/erro de importação e compatibilidade do parser. TypeScript, ESLint e exportações web/Android passaram. Auditoria final online está no JSON de evidência; reexecutar `npm audit` após atualizar dependências.
