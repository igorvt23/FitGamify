# Interface arcade

Paleta solicitada: preto/grafite, branco e vermelho. A versão clara permanece disponível. Tipografia pixelada em marca e títulos curtos; textos, formulários e ações usam Nunito para leitura. Fontes e cena vetorial são locais.

- `tokens.ts` centraliza cores e raios; `Button`, `Card` e `Input` compartilham o acabamento.
- `GameFrame` apresenta marca e dados reais do perfil, sem inventar pontos ou níveis.
- `ScreenLayout` limita o conteúdo web a 1200 px. `ResponsivePanel` usa uma coluna abaixo de 700 px e duas quando há espaço.
- A partir de 1100 px, navegação lateral. Abaixo, barra arredondada de até 700 px, com Home central vermelho elevado. Home abre `WorkoutScreen`; planos, desempenho, conquistas e ajustes mantêm suas rotas. Eventos de seleção e acessibilidade passam pelo React Navigation.
- Barra ocupa espaço no fluxo; não cobre o conteúdo. Área segura nativa respeitada. Teclado nativo oculta a barra.
- Planejador aplica largura/flex ao contêiner do campo, evitando que o wrapper do `Input` exceda a linha.
- Em Planos, editar um treino permite incluir exercícios e escolher o músculo alvo. O Dashboard mostra frente/costas e reforça a cor por músculo em cada sessão concluída no dia.
- Treinos mantêm criação, séries, check-in e validações existentes. Não iniciar um treino apenas para revisar aparência em dados reais.

Validação: conferir 320, 390, 768 e 1440 px; percorrer cinco abas, expandir detalhes, cancelar restauração, verificar foco/contraste e rolagem. Nenhuma mudança de regra de pontuação ou treino é necessária para o novo visual.

## Resultado da revisão

Navegação Home → treino do dia e seleção de Planos/Dashboard verificadas no navegador. Conferidos 320/390/768/1440 px; formulário sem corte e navegação lateral com 224 px. O treino em andamento foi preservado; nenhuma série/check-in foi registrada pelo agente. TypeScript e ESLint passaram; 113 testes passaram. Exportações web e Android/Hermes passaram. O build Android não substitui teste em aparelho; teclado/área segura nativa ainda precisam de conferência no dispositivo.
