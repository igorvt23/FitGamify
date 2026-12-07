# Integração JARVIS (Muse)

## Base URL e autenticação

Base URL: `https://fitgamify.vercel.app/api/jarvis`

Todas as rotas exigem `Authorization: Bearer <JARVIS_API_TOKEN>`. A API não recebe nem usa a senha do usuário. O servidor fixa o UID da conta por `JARVIS_OWNER_UID`; nenhum endpoint aceita UID informado pelo Muse. As respostas, inclusive erros, usam JSON e `Cache-Control: no-store`.

O projeto Firebase fixo é `fitgamify-d83c5`. O servidor acessa somente `user_backups/{JARVIS_OWNER_UID}` e suas partes `chunks`. O backup atual é lido e gravado em transação; alterações do Muse são mescladas com as sincronizações do app pela versão de cada treino.

O app lê os treinos no SQLite local. Ao abrir ou retomar uma sessão autenticada, ele envia mudanças locais pendentes e mescla os treinos do backup remoto por ID. Os treinos JARVIS aparecem na tela de treino na data definida; sem check-in continuam sem gerar XP. A mesclagem preserva sessões locais e remotas sem duplicar IDs.

## Configuração segura na Vercel

No painel do projeto Vercel, cadastre estas variáveis como **secrets de servidor** para Production e os ambientes que serão usados:

| Nome | Valor |
| --- | --- |
| `JARVIS_API_TOKEN` | Token aleatório de pelo menos 64 caracteres. |
| `JARVIS_OWNER_UID` | UID Firebase do Igor; nunca o e-mail. |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | JSON da service account do projeto `fitgamify-d83c5`. |

Gere o token localmente:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Crie uma service account dedicada no Google Cloud e conceda somente `roles/datastore.user` para o projeto Firestore. Guarde a chave JSON diretamente no secret `FIREBASE_SERVICE_ACCOUNT_JSON`; não a coloque no repositório, no `.env` do Expo, em mensagens para o Muse ou em respostas da API. A credencial administrativa ignora as regras Firestore, por isso o UID fixo e as verificações no servidor são obrigatórios.

Depois de configurar os secrets, publique um novo deployment da Vercel. Para revogar, gere outro token, substitua `JARVIS_API_TOKEN` e publique novamente. O token antigo deixa de funcionar sem trocar a senha do Igor.

As Functions usam Node.js `24.x` e são configuradas para `gru1`, em São Paulo, próximo à região do Firestore `southamerica-east1`. O endpoint é server-to-server e não habilita CORS.

## Endpoints

### `GET /workouts?from=YYYY-MM-DD&to=YYYY-MM-DD`

Lista treinos ativos no período. O intervalo é inclusivo e aceita até 367 dias. Para também incluir inativos, use `include_inactive=true`.

Exemplo:

```http
GET /api/jarvis/workouts?from=2026-12-01&to=2026-12-31
Authorization: Bearer <JARVIS_API_TOKEN>
```

Resposta `200`:

```json
{
  "workouts": [
    {
      "id": "86a63fd4-94c5-49e1-9e93-80a6631b1dc5",
      "date": "2026-12-01",
      "type": "Peito",
      "duration_minutes": 45,
      "notes": "Série leve",
      "is_active": true,
      "checked_in_at": null,
      "updated_at": "2026-12-01T15:00:00.000Z",
      "exercises": [
        {
          "id": "5eb1c985-f5b2-49d7-9839-d8a7d055e9b4",
          "name": "Supino",
          "rep_scheme": "1x8",
          "planned_weight_kg": 40,
          "weight_kg": 40,
          "intensity": 5,
          "anxiety_level": null,
          "is_completed": true,
          "image_key": "dumbbell",
          "target_muscle": "chest",
          "sets": [
            { "target_reps": 8, "actual_reps": 8, "difficulty": "medium" }
          ]
        }
      ]
    }
  ]
}
```

### `POST /workouts`

Cria um treino ativo e ainda sem check-in. Criar o treino não concede XP; o XP do app continua condicionado ao check-in.

Request:

```json
{
  "date": "2026-12-01",
  "type": "Peito",
  "duration_minutes": 45,
  "notes": "Série leve",
  "exercises": [
    {
      "name": "Supino",
      "rep_scheme": "1x8",
      "weight_kg": 40,
      "target_muscle": "chest",
      "sets": [
        { "target_reps": 8, "actual_reps": 8, "difficulty": "medium" }
      ]
    }
  ]
}
```

Resposta `201`:

```json
{
  "workout": {
    "id": "86a63fd4-94c5-49e1-9e93-80a6631b1dc5",
    "date": "2026-12-01",
    "type": "Peito",
    "duration_minutes": 45,
    "notes": "Série leve",
    "is_active": true,
    "checked_in_at": null,
    "updated_at": "2026-12-01T15:00:00.000Z",
    "exercises": [
      {
        "id": "5eb1c985-f5b2-49d7-9839-d8a7d055e9b4",
        "name": "Supino",
        "rep_scheme": "1x8",
        "planned_weight_kg": 40,
        "weight_kg": 40,
        "intensity": 5,
        "anxiety_level": null,
        "is_completed": true,
        "image_key": "dumbbell",
        "target_muscle": "chest",
        "sets": [
          { "target_reps": 8, "actual_reps": 8, "difficulty": "medium" }
        ]
      }
    ]
  }
}
```

`exercises` segue o mesmo formato da resposta de `GET /workouts`. `sets` é obrigatório ou pode ser derivado de `rep_scheme` (`4x8` ou `1x15,2x12`). Um exercício deve ter de 1 a 30 séries; o treino deve ter de 1 a 50 exercícios.

### `GET /workouts/:id`

Retorna um treino pelo ID, inclusive se estiver inativo.

```http
GET /api/jarvis/workouts/86a63fd4-94c5-49e1-9e93-80a6631b1dc5
Authorization: Bearer <JARVIS_API_TOKEN>
```

Resposta `200`:

```json
{
  "workout": {
    "id": "86a63fd4-94c5-49e1-9e93-80a6631b1dc5",
    "date": "2026-12-01",
    "type": "Peito",
    "duration_minutes": 45,
    "notes": "Série leve",
    "is_active": true,
    "checked_in_at": null,
    "updated_at": "2026-12-01T15:00:00.000Z",
    "exercises": [
      {
        "id": "5eb1c985-f5b2-49d7-9839-d8a7d055e9b4",
        "name": "Supino",
        "rep_scheme": "1x8",
        "planned_weight_kg": 40,
        "weight_kg": 40,
        "intensity": 5,
        "anxiety_level": null,
        "is_completed": true,
        "image_key": "dumbbell",
        "target_muscle": "chest",
        "sets": [
          { "target_reps": 8, "actual_reps": 8, "difficulty": "medium" }
        ]
      }
    ]
  }
}
```

### `PATCH /workouts/:id`

Atualiza `date`, `type`, `duration_minutes`, `notes` ou substitui `exercises`. Campos omitidos permanecem iguais. Para inativar, use `{"is_active": false}`. A API nunca reativa um treino e nunca apaga dados. Treinos inativos não aparecem nas listagens normais nem nas estatísticas.

Inativação:

```http
PATCH /api/jarvis/workouts/86a63fd4-94c5-49e1-9e93-80a6631b1dc5
Authorization: Bearer <JARVIS_API_TOKEN>
Content-Type: application/json

{"is_active": false}
```

Resposta `200`:

```json
{
  "workout": {
    "id": "86a63fd4-94c5-49e1-9e93-80a6631b1dc5",
    "date": "2026-12-01",
    "type": "Peito",
    "duration_minutes": 45,
    "notes": "Série leve",
    "is_active": false,
    "checked_in_at": null,
    "updated_at": "2026-12-01T15:10:00.000Z",
    "exercises": [
      {
        "id": "5eb1c985-f5b2-49d7-9839-d8a7d055e9b4",
        "name": "Supino",
        "rep_scheme": "1x8",
        "planned_weight_kg": 40,
        "weight_kg": 40,
        "intensity": 5,
        "anxiety_level": null,
        "is_completed": true,
        "image_key": "dumbbell",
        "target_muscle": "chest",
        "sets": [
          { "target_reps": 8, "actual_reps": 8, "difficulty": "medium" }
        ]
      }
    ]
  }
}
```

### `GET /exercises`

Lista exercícios únicos da biblioteca pessoal, dos planos e do histórico.

```http
GET /api/jarvis/exercises
Authorization: Bearer <JARVIS_API_TOKEN>
```

Resposta `200`:

```json
{
  "exercises": [
    { "id": "5eb1c985-f5b2-49d7-9839-d8a7d055e9b4", "name": "Supino", "image_key": "dumbbell", "target_muscle": "chest", "source": "history" }
  ]
}
```

`source` é `library`, `template` ou `history`.

### `GET /stats?month=YYYY-MM`

Retorna resumo mensal sem dados pessoais do perfil. `workouts` e duração usam a data do treino; XP usa dias UTC distintos com check-in.

```http
GET /api/jarvis/stats?month=2026-12
Authorization: Bearer <JARVIS_API_TOKEN>
```

Resposta `200`:

```json
{
  "stats": {
    "month": "2026-12",
    "workouts": 8,
    "checked_in_workouts": 6,
    "duration_minutes": 360,
    "xp_earned": 500,
    "total_xp": 2400,
    "level": 5,
    "level_progress": 0.8,
    "goal": "maintain",
    "weekly_goals": [
      { "week_start": "2026-12-07", "mode": "count", "days_per_week": 3, "weekdays": [] }
    ]
  }
}
```

XP segue a regra atual: 100 XP por dia UTC com check-in e 500 XP por nível. Inativar um treino remove sua contribuição às estatísticas da API e aos cálculos do app depois que o backup inativo for restaurado no aparelho.

## Roteamento na Vercel

O projeto não usa Next.js, e nesse caso a Vercel não casa rotas catch-all (`[...path]`) com mais de um segmento.
Por isso a função fica em `api/jarvis.ts` e o `vercel.json` reescreve qualquer subcaminho para ela:

```json
{ "source": "/api/jarvis/:path*", "destination": "/api/jarvis?__jarvis_path=:path*" }
```

`resolveJarvisUrl` (em `src/server/jarvisApi.ts`) reconstrói o caminho original. Não volte a usar `api/jarvis/[...path].ts`:
com ele, `GET/PATCH /workouts/:id` respondem o 404 da própria Vercel (`NOT_FOUND`) sem chegar na API.

## Onde os treinos aparecem no app

- Treino de **hoje**: card principal da aba Treino.
- Treinos dos **próximos 14 dias**: seção "Próximos treinos" da aba Treino.
- Depois do check-in: histórico e calendário do Dashboard.

O app recebe os treinos da API pela sincronização com a nuvem, que roda ao entrar na conta, ao voltar para o app e ao reconectar.

## Erros

Todo erro tem o formato `{"error":"mensagem clara"}`. Códigos: `400` entrada inválida; `401` token ausente/inválido; `404` treino/rota inexistente; `405` método proibido (DELETE é sempre proibido); `409` backup ainda não sincronizado ou treino inativo; `413` payload/backup acima do limite; `415` Content-Type incorreto; `500` falha interna; `503` secrets ausentes ou inválidos.

## Teste com curl

Exemplo PowerShell. Configure `$env:JARVIS_TOKEN` localmente sem salvar o token no arquivo:

```powershell
$env:JARVIS_TOKEN = "<cole o token gerado apenas no seu terminal>"
$base = "https://fitgamify.vercel.app/api/jarvis"
$created = curl.exe -sS -X POST "$base/workouts" `
  -H "Authorization: Bearer $env:JARVIS_TOKEN" `
  -H "Content-Type: application/json" `
  --data-raw '{"date":"2026-12-01","type":"Teste Muse","duration_minutes":1,"notes":"Treino de integração","exercises":[{"name":"Supino","rep_scheme":"1x1","weight_kg":0,"target_muscle":"chest","sets":[{"target_reps":1,"actual_reps":null,"difficulty":null}]}]}' | ConvertFrom-Json

$id = $created.workout.id
curl.exe -sS "$base/workouts/$id" -H "Authorization: Bearer $env:JARVIS_TOKEN"
curl.exe -sS -X PATCH "$base/workouts/$id" `
  -H "Authorization: Bearer $env:JARVIS_TOKEN" `
  -H "Content-Type: application/json" `
  --data-raw '{"is_active":false}'
```

O teste cria, lê e inativa o registro. Não há comando de exclusão. Treinos que ainda estão somente no SQLite offline não ficam visíveis para a API até o app concluir a sincronização.
