# XP, amigos e desafios

## Decisões e estado

Escolhas do proprietário: ranking por XP no período, pedidos de entrada aprovados pelo criador e avatares gratuitos do macaco. Cliente implementado. **Ativação entre contas depende da aplicação manual das regras abaixo.** Não publicamos regras nem alteramos produção nesta demanda.

## XP e progressão

`check-in` existente → contexto de sessões → `xpProgress` → resumo na Home. Cada dia UTC com check-in vale 100 XP uma única vez, independente de peso, volume ou sessões adicionais. 500 XP por nível. XP pessoal é derivado do histórico, sem nova consulta e sem gravar contadores duplicados. Check-ins inválidos/futuros são ignorados. Restaurar o mesmo backup não multiplica os dias.

O nível XP não substitui níveis/ofensiva anual existentes. Dias UTC deixam o limite de pontuação verificável pelas regras; streaks antigos continuam no calendário local. No Brasil, o dia UTC vira às 21h: a interface deve explicitar esse horário para evitar surpresa.

Salas contam somente registros posteriores ao início e à aprovação do membro, enviados durante o prazo e no mesmo dia UTC do treino. Histórico anterior não é lançado retroativamente no desafio. Empatados têm o mesmo total; a ordenação de exibição por UID não desempata. Após o encerramento não é possível pontuar, entrar ou aprovar.

**Limite de confiança:** o treino é informado pelo próprio usuário em SQLite. Regras impedem XP arbitrário, alteração de pontuação alheia, duplicação diária e envio fora do prazo, mas não comprovam exercício físico. Não apresentar esse ranking como antifraude ou apropriado para prêmios financeiros. Validação independente de execução exigiria um backend confiável.

## Perfil, amizade e sala

Home/Ajustes → `CommunityScreen`. Aparência local funciona sem ativar compartilhamento. Ao ativar o perfil social, publica apenas UID, apelido, avatar e código aleatório. E-mail, telefone, idade, peso e backup não são publicados.

Código/link → busca pontual em `friend_codes` → pedido em `friendships` → destinatário aceita/recusa. Pedido repetido e amizade consigo mesmo são rejeitados. Limite de exibição inicial: 100 relações; paginação é necessária antes de ampliar esse volume.

Criador define nome (3–60 caracteres), prazo futuro de até 90 dias e grupo/duelo. Duelo exige amizade aceita e somente o destinatário indicado pode pedir entrada. Criar sala grava sala, membro proprietário e índice em lote. Entrada grava membro pendente, índice pessoal e contador em transação. Só o dono aprova/recusa. Convite nunca aceita amizade ou inscrição automaticamente.

Capacidade inicial: 50 solicitações/membros por sala, 2 em duelo, incluindo pedidos recusados. Não há remoção/reentrada nesta versão. A lista pessoal carrega até 30 salas; deve ganhar paginação antes de atingir esse volume. Ranking lê até 50 membros e usa `getCountFromServer` por membro aceito, multiplicando dias por 100 XP. Não baixa todos os documentos diários; consulta somente ao abrir/atualizar, sem listeners permanentes ou coleção global de histórico.

`CommunitySync` tenta enviar o treino atual ao abrir/retomar app e quando há check-in novo. Atualizar a área social repete a tentativa. Sem rede, o histórico local continua; envio em outro dia UTC não recupera XP de desafio. O aplicativo informa erro de permissão quando a configuração social ainda não foi aplicada.

Links `/?friend=CODIGO` e `/?room=CODIGO` preservam o convite ao passar pelo login. URL inválida é ignorada; o usuário confirma a ação na tela. Links localhost não funcionam no computador do amigo. No nativo, o link HTTPS abre a versão web; abertura automática no app instalado exige configuração manual de universal/app links.

## Água

`HydrationProvider` → preferências por UID em SQLite → horários validados → notificações locais Expo no Android/iOS. Dados antigos em AsyncStorage são migrados na primeira leitura. Desativado inicialmente, início/fim 0–23h, intervalo de 1/2/3/4h, sem atravessar a noite. Não define meta médica de consumo nem concede XP por beber água.

Cancela somente identificadores de água, preservando treino. Operações de agendamento serializadas evitam corridas. Ativação explícita pede permissão; inicialização apenas consulta. Na web, aviso dentro do app aberto; não há promessa de push com navegador fechado. As escolhas privadas de água/avatar ficam no SQLite e entram no backup automático; publicar avatar entre amigos continua sendo uma ação social separada.

## Aplicação manual no Firebase

Arquivo: `firestore.rules` / editor de regras do Firestore.
Trecho: `match /databases/{database}/documents`.
Ação: manter regras privadas existentes e adicionar coleções sociais conforme código completo abaixo.
Motivo: permitir amizade e salas com autorização e validação no servidor.
Impacto: apelidos/avatares consultáveis por usuários autenticados que conheçam o código/UID; salas consultáveis por quem tem seu ID; membros e pontuação restritos à sala. Nunca liberar o backup para amigos.

**Validação pendente:** testes do cliente usam mocks; regras abaixo ainda precisam de teste no emulador/simulador e revisão antes da publicação manual. O ambiente local não tem Java para executar o emulador Firestore. Testar acesso anônimo, outro UID, aceitação pelo remetente, entrada sem aprovação, alteração de XP, reenvio do dia e sala vencida. Só depois publicar manualmente.

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function signed() { return request.auth != null; }
    function own(uid) { return signed() && request.auth.uid == uid; }
    function room(id) { return get(/databases/$(database)/documents/rooms/$(id)).data; }
    function member(id, uid) { return get(/databases/$(database)/documents/rooms/$(id)/members/$(uid)).data; }
    function inRoom(id) {
      return signed() && (room(id).owner == request.auth.uid || member(id, request.auth.uid).status == 'accepted');
    }
    function friends(first, second) {
      let forward = /databases/$(database)/documents/friendships/$(first + '~' + second);
      let reverse = /databases/$(database)/documents/friendships/$(second + '~' + first);
      return (exists(forward) && get(forward).data.status == 'accepted') ||
        (exists(reverse) && get(reverse).data.status == 'accepted');
    }
    match /user_profiles/{uid} { allow read, write: if own(uid); }
    match /user_backups/{uid} {
      allow read, write: if own(uid);
      match /chunks/{chunk} { allow read, write: if own(uid); }
    }
    match /players/{uid} {
      allow get: if signed();
      allow create, update: if own(uid)
        && request.resource.data.keys().hasAll(['uid', 'name', 'avatar', 'code'])
        && request.resource.data.keys().hasOnly(['uid', 'name', 'avatar', 'code'])
        && request.resource.data.uid == uid
        && request.resource.data.name is string
        && request.resource.data.name.size() >= 2 && request.resource.data.name.size() <= 30
        && request.resource.data.avatar in ['m-slim','m-slim-glasses','m-broad','m-broad-glasses','f-slim','f-slim-glasses','f-broad','f-broad-glasses']
        && request.resource.data.code is string && request.resource.data.code.matches('^[a-zA-Z0-9]{20}$')
        && getAfter(/databases/$(database)/documents/friend_codes/$(request.resource.data.code)).data.uid == uid
        && (!exists(/databases/$(database)/documents/players/$(uid)) || request.resource.data.code == resource.data.code);
    }
    match /friend_codes/{code} {
      allow get: if signed();
      allow create: if signed() && code.matches('^[a-zA-Z0-9]{20}$')
        && request.resource.data.keys().hasOnly(['uid']) && request.resource.data.uid == request.auth.uid
        && getAfter(/databases/$(database)/documents/players/$(request.auth.uid)).data.code == code;
    }
    match /friendships/{id} {
      allow get: if signed() && (!exists(/databases/$(database)/documents/friendships/$(id)) || request.auth.uid in resource.data.participants);
      allow list: if signed() && request.auth.uid in resource.data.participants;
      allow create: if signed()
        && request.resource.data.keys().hasAll(['requester','recipient','participants','status','createdAt'])
        && request.resource.data.keys().hasOnly(['requester','recipient','participants','status','createdAt'])
        && request.resource.data.requester == request.auth.uid
        && request.resource.data.recipient is string && request.resource.data.recipient != request.auth.uid
        && request.resource.data.participants == [request.auth.uid, request.resource.data.recipient]
        && request.resource.data.status == 'pending' && request.resource.data.createdAt == request.time
        && exists(/databases/$(database)/documents/players/$(request.auth.uid))
        && exists(/databases/$(database)/documents/players/$(request.resource.data.recipient))
        && (id == request.auth.uid + '~' + request.resource.data.recipient || id == request.resource.data.recipient + '~' + request.auth.uid);
      allow update: if signed() && resource.data.recipient == request.auth.uid && resource.data.status == 'pending'
        && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['status'])
        && request.resource.data.status in ['accepted','declined'];
    }
    match /room_lists/{uid}/entries/{id} {
      allow read: if own(uid);
      allow create: if own(uid) && request.resource.data.keys().hasOnly(['roomId']) && request.resource.data.roomId == id
        && getAfter(/databases/$(database)/documents/rooms/$(id)/members/$(uid)).data.uid == uid;
    }
    match /rooms/{id} {
      allow get: if signed();
      allow create: if signed() && id.matches('^[a-zA-Z0-9]{20}$')
        && request.resource.data.keys().hasAll(['owner','name','kind','target','startsAt','endsAt','memberCount','lastMember'])
        && request.resource.data.keys().hasOnly(['owner','name','kind','target','startsAt','endsAt','memberCount','lastMember'])
        && request.resource.data.owner == request.auth.uid
        && request.resource.data.name is string && request.resource.data.name.size() >= 3 && request.resource.data.name.size() <= 60
        && request.resource.data.startsAt == request.time && request.resource.data.endsAt is timestamp
        && request.resource.data.endsAt > request.time && request.resource.data.endsAt <= request.time + duration.value(90, 'd')
        && request.resource.data.memberCount == 1 && request.resource.data.lastMember == request.auth.uid
        && ((request.resource.data.kind == 'group' && request.resource.data.target == null) ||
          (request.resource.data.kind == 'direct' && request.resource.data.target is string && friends(request.auth.uid, request.resource.data.target)))
        && getAfter(/databases/$(database)/documents/rooms/$(id)/members/$(request.auth.uid)).data.status == 'accepted';
      allow update: if signed() && resource.data.endsAt > request.time
        && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['memberCount','lastMember'])
        && request.resource.data.memberCount == resource.data.memberCount + 1
        && request.resource.data.memberCount <= (resource.data.kind == 'direct' ? 2 : 50)
        && request.resource.data.lastMember == request.auth.uid
        && !exists(/databases/$(database)/documents/rooms/$(id)/members/$(request.auth.uid))
        && getAfter(/databases/$(database)/documents/rooms/$(id)/members/$(request.auth.uid)).data.status == 'pending';
      match /members/{uid} {
        allow get: if own(uid) || inRoom(id);
        allow list: if inRoom(id);
        allow create: if own(uid)
          && request.resource.data.keys().hasAll(['uid','status','joinedAt'])
          && request.resource.data.keys().hasOnly(['uid','status','joinedAt'])
          && request.resource.data.uid == uid && request.resource.data.joinedAt == request.time
          && getAfter(/databases/$(database)/documents/rooms/$(id)).data.endsAt > request.time
          && ((request.resource.data.status == 'accepted'
            && getAfter(/databases/$(database)/documents/rooms/$(id)).data.owner == uid
            && getAfter(/databases/$(database)/documents/rooms/$(id)).data.startsAt == request.time)
          || (request.resource.data.status == 'pending'
            && getAfter(/databases/$(database)/documents/rooms/$(id)).data.lastMember == uid
            && (getAfter(/databases/$(database)/documents/rooms/$(id)).data.target == null
              || getAfter(/databases/$(database)/documents/rooms/$(id)).data.target == uid)));
        allow update: if signed() && room(id).owner == request.auth.uid && uid != request.auth.uid
          && room(id).endsAt > request.time && resource.data.status == 'pending'
          && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['status','approvedAt'])
          && request.resource.data.status in ['accepted','declined'] && request.resource.data.approvedAt == request.time;
        match /days/{bucket} {
          allow read: if inRoom(id);
          allow create: if own(uid) && member(id, uid).status == 'accepted'
            && room(id).startsAt <= request.time && room(id).endsAt > request.time
            && request.resource.data.keys().hasAll(['xp','day','completedAt','createdAt'])
            && request.resource.data.keys().hasOnly(['xp','day','completedAt','createdAt'])
            && request.resource.data.xp == 100
            && request.resource.data.day == int(request.time.toMillis() / 86400000)
            && bucket == string(request.resource.data.day)
            && request.resource.data.createdAt == request.time && request.resource.data.completedAt is timestamp
            && request.resource.data.completedAt <= request.time
            && request.resource.data.completedAt >= room(id).startsAt
            && request.resource.data.completedAt >= (member(id, uid).keys().hasAny(['approvedAt']) ? member(id, uid).approvedAt : member(id, uid).joinedAt)
            && int(request.resource.data.completedAt.toMillis() / 86400000) == request.resource.data.day;
        }
      }
    }
  }
}
```

## Testes e próximos passos operacionais

Testes locais: cálculo/deduplicação XP, limites de data, convites inválidos, amizade consigo mesmo, autorização no serviço, reenvio de XP, treino anterior à aprovação, água/quiet hours/permissões e preservação dos lembretes de treino.

Após regras revisadas/aplicadas manualmente: duas contas reais em navegadores diferentes → criar perfis → compartilhar código → aceitar amizade → criar duelo → pedir entrada → dono aprova → concluir treino → atualizar ranking → verificar mesmo check-in não pontua novamente → verificar sala vencida. Não compartilhar link localhost como produção.

Antes de abrir para público maior: paginação, remoção/bloqueio de amizade, política de privacidade e limitação de abuso devem ser definidos. Interface social inicial está em PT-BR. Não habilita Storage, Functions, cobrança, upload de fotos ou varreduras de backups.

## Resultado local

151 testes em 17 suítes passaram, incluindo XP, convites, serviços sociais e água. TypeScript, ESLint e exportações web e Android/Hermes passaram. No navegador foram conferidos: entrada pela Home, variações do avatar, prévia de evolução, layout a 320/390 px, bloqueio de horários inválidos e mensagem de área social ainda indisponível. Nenhuma série/check-in ou restauração foi realizada para validar aparência.

Limites ainda pendentes: regras sociais não executadas no emulador nem publicadas; amizade/sala entre duas contas e notificações em aparelho exigem o roteiro de aceitação. O Java necessário ao emulador não está instalado no ambiente. Não tratar os mocks como prova de autorização no servidor.

## Rotina e descanso

Meta semanal e ofensiva adaptada à frequência estão em [META_SEMANAL.md](./META_SEMANAL.md). A meta não multiplica XP: cada dia de XP elegível continua valendo 100, inclusive os extras. A Home deixa de apresentar treino diário como uma obrigação e passa a mostrar a meta semanal.
