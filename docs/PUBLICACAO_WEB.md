# Publicação web manual

Estado: Authentication/Firestore já estão na nuvem no projeto `fitgamify-d83c5`. Interface roda em localhost; o console Hosting ainda exibe o início da configuração. Não há publicação web concluída.

Conforme AGENTS, produção/servidor são alterados manualmente pelo proprietário. Nenhum deploy ou arquivo de servidor foi aplicado automaticamente. `192.168.99.2`, `configuration.php` e `web.config` permanecem intocados.

## Fluxo e impacto

Arquivo manual: `firebase.json` na raiz. Trecho: `hosting`. Ação: servir somente `dist`, com fallback SPA e cabeçalhos. Impacto: interface pública por HTTPS; Firestore continua exigindo usuário titular. Não muda regras do banco nem exige SQL.

Antes de trocar de endereço, entre no localhost e espere **Ajustes → Sincronização em nuvem** mostrar que os dados estão sincronizados. SQLite web é separado por origem: dados de localhost não aparecem no endereço publicado. No novo endereço, entre na mesma conta; o app baixa o snapshot da conta no login. Confira os treinos e ajustes antes de apagar os dados antigos.

## Comandos para o proprietário

Na pasta do projeto, com `.env` Firebase já configurado:

```powershell
npm ci
npm run build:web
npx firebase-tools login
npx firebase-tools init hosting --project fitgamify-d83c5
```

Selecionar Hosting clássico estático, projeto existente, diretório `dist`, SPA **sim**, integração GitHub **não**, sobrescrever `index.html` **não**. Não escolher App Hosting ou habilitar Blaze.

Revisar manualmente o `firebase.json` gerado e usar esta configuração:

```json
{
  "hosting": {
    "public": "dist",
    "ignore": ["firebase.json", "**/.*", "**/node_modules/**", "_headers"],
    "rewrites": [{ "source": "**", "destination": "/index.html" }],
    "headers": [
      { "source": "**", "headers": [
        { "key": "Cross-Origin-Opener-Policy", "value": "same-origin" },
        { "key": "Cross-Origin-Embedder-Policy", "value": "credentialless" },
        { "key": "X-Content-Type-Options", "value": "nosniff" },
        { "key": "X-Frame-Options", "value": "DENY" },
        { "key": "Referrer-Policy", "value": "strict-origin-when-cross-origin" }
      ]},
      { "source": "/index.html", "headers": [
        { "key": "Cache-Control", "value": "no-cache" }
      ]},
      { "source": "/_expo/static/**", "headers": [
        { "key": "Cache-Control", "value": "public,max-age=31536000,immutable" }
      ]}
    ]
  }
}
```

O arquivo `public/_headers` não configura Firebase Hosting: os cabeçalhos acima devem ser aplicados em `firebase.json`. COOP/COEP dão suporte ao SQLite/WASM. Conferir compatibilidade no navegador publicado.

Publicação manual:

```powershell
npx firebase-tools deploy --only hosting --project fitgamify-d83c5
```

Usar o endereço HTTPS retornado pela CLI. Conferir em Authentication → Settings → Authorized domains se o domínio publicado está autorizado. Não publicar `.env`, regras, código-fonte ou diretório raiz como conteúdo estático.

## Aceitação após publicação

Abrir em janela nova; verificar favicon sem fundo, login, cinco abas, gráfico, SQLite sem erro, indicador de sincronização e recebimento dos dois tipos de e-mail. Inspecionar cabeçalhos e status dos arquivos WASM/JS. Renovar a página em URL interna para conferir o fallback.

Rollback: reverter para a versão anterior no histórico do Hosting. O primeiro deploy não tem uma versão anterior do app; interromper a distribuição até corrigir. Publicar não deve apagar Firestore/SQLite. O plano Spark tem cotas; acompanhar uso sem ativar cobrança automaticamente.

Referências: [início do Hosting](https://firebase.google.com/docs/hosting/quickstart), [configuração de Hosting](https://firebase.google.com/docs/hosting/full-config).
