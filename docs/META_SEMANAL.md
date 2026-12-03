# Meta semanal e ofensiva

## Regra aprovada

- Usuário escolhe quantidade de dias (1–7), ou marca dias da semana; nesse modo, a quantidade é o número de dias selecionados.
- Dias marcados orientam a rotina. Trocar quarta por quinta continua contando para a quantidade semanal. Não se exige treinar sete dias nem em dias consecutivos.
- Semana: segunda-feira 00h até domingo, no calendário local do dispositivo, seguindo o tratamento de datas dos treinos existentes. Timestamps persistidos continuam ISO UTC; não somar/subtrair três horas novamente ao lê-los como `Date`.
- Apenas a primeira semana é adaptada ao início: por quantidade, o alvo é limitado aos dias restantes (incluindo hoje); por dias escolhidos, conta somente os dias selecionados ainda disponíveis. A meta salva não muda. Ex.: começa quinta com segunda–sexta (5 dias) → 2 dias na primeira semana, 5 a partir da próxima. Se nenhum dia escolhido restar, a rotina começa na semana seguinte, sem premiar uma semana gratuita. Treinos opcionais continuam rendendo XP e dias de ofensiva.
- A primeira confirmação grava a meta da semana e bloqueia outra definição até a próxima segunda. A meta anterior continua valendo nas semanas seguintes enquanto não houver nova definição.
- O formulário pede confirmação antes de consumir a alteração semanal. Cancelar/Revisar não grava nada.
- Cada dia local com check-in conta uma vez para a meta/ofensiva, mesmo com várias sessões. Dias extras também somam ofensiva. Treino sem check-in não conta.

## Exemplo da ofensiva

Meta 3 → treina segunda/quarta/sexta → semana concluída, ofensiva 3. Descansa sábado/domingo → continua 3. Na semana seguinte, novo dia treinado → 4. Cumpre mais três dias → 6. Se treinar sete dias, soma sete dias, mesmo com meta menor.

A adaptação inicial é aplicada também ao verificar a primeira semana encerrada, para preservar a ofensiva de quem cumpriu esse alvo reduzido. Uma semana em andamento não zera a ofensiva por descanso. Se terminar sem alcançar a meta, a sequência anterior é quebrada na segunda-feira seguinte. Os dias da nova semana passam a formar uma nova sequência. As metas históricas são preservadas: reduzir a meta na semana atual não transforma uma semana antiga incompleta em concluída.

O acompanhamento semanal começa na semana da primeira definição. Antes disso, o app mantém a regra diária anterior. Depois da configuração, `profile.currentStreak` é recalculado pelos dias das semanas cumpridas e os dias já treinados na semana em andamento. Conquistas já liberadas não são apagadas. Descrições das conquistas de sequência usam dias de ofensiva, sem exigir dias corridos.

## XP e mascote

XP continua independente da meta: 100 por dia de XP com treino concluído, sem bônus por reduzir a meta. Três dias = 300 XP; sete dias = 700 XP. Mais de uma sessão no mesmo dia de XP não duplica pontos.

A regra de XP em UTC existente foi preservada, inclusive nos desafios: renovação às 00h UTC (21h Brasília). Alterar a meta não muda a pontuação de salas nem as regras do Firebase. XP acumulado e estágios da Home não são apagados quando a ofensiva quebra. A Home mantém três estágios aos 0/7/14 dias acumulados. No Dashboard, o primeiro ciclo de 12 meses desde o check-in inicial segue a meta; no aniversário, começa a sequência em forma no nível 1, que reinicia a cada ciclo anual. Cada nível avança após sete dias UTC únicos com check-in no ciclo atual. Detalhes em [AVATARES.md](./AVATARES.md).

## Fluxo e persistência

Home → Minha meta semanal (`WeeklyTrainingScreen`) ou Ajustes → `WeeklyTrainingCard` → validação de escolha → confirmação → `AppContext.saveWeeklyTrainingPlan` → SQLite → atualização do contexto/ofensiva → agendamento do backup existente.

`app_settings` guarda um registro por UID/semana, chave `weekly_training:UID:AAAA-MM-DD`. Não é criada tabela nem alterada estrutura do servidor. `INSERT` com chave primária única impede que dois cliques salvem metas diferentes na mesma semana; não existe operação de UPDATE para a escolha semanal.

`getWeeklyTrainingPlans` consulta somente o intervalo de chaves da conta atual. Trocar de conta no mesmo dispositivo não importa a meta nem a trava da outra pessoa. Home e Ajustes reutilizam o mesmo formulário; a Home também mostra progresso e extras.

Na inicialização, check-in e virada de dia/retorno ao app, a ofensiva é recalculada usando sessões já disponíveis. Agregação por semana e dias únicos; a busca retrocede apenas por semanas consecutivas cumpridas, encerrando no primeiro intervalo incompleto. Não há consultas por treino ou por semana.

Templates de exercícios, ordem A/B/C e configuração de lembretes continuam independentes. Esta meta define frequência/consistência; não troca exercícios nem solicita permissões de notificação.

## Backup e limites

`weeklyTrainingPlans` é opcional no payload para compatibilidade com backups antigos. Validação de modo, quantidade, dias, datas e semanas duplicadas ocorre antes de qualquer exclusão. Importação permanece transacional.

Na restauração, metas ausentes são importadas para a conta atual; uma meta já existente para a mesma semana é preservada (`ON CONFLICT DO NOTHING`). Restaurar backup antigo não apaga nem substitui o compromisso local, evitando reabrir a edição por esse caminho.

A trava é local e acompanha o backup privado existente. Não é uma autoridade global contra edição do relógio, manipulação do SQLite, reinstalação ou duas instalações offline concorrentes. Caso seja necessário impor uma única definição entre dispositivos em tempo real, isso requer uma regra de servidor específica e aplicação manual, conforme AGENTS. Nada foi publicado ou alterado no servidor nesta demanda.

## Validação

Testes: quantidade/dias inválidos; sessões repetidas, incompletas e futuras; virada de mês/ano; descanso sem reset; semana incompleta encerrada; continuidade para a próxima semana; extras; metas históricas; segunda gravação rejeitada; liberação em nova semana; isolamento por UID; restauração que preserva a escolha e rejeita payload inválido antes de SQL destrutivo.

No navegador: alternar modos, marcar dias, abrir confirmação e usar Revisar. Não confirmar uma meta de teste na conta real: isso consumiria a definição semanal do proprietário.

Resultado: 172 testes em 18 suítes passaram; TypeScript e ESLint passaram. Navegador validado com escolha por quantidade/dias, confirmação cancelada sem gravação e estado bloqueado de uma meta salva pelo proprietário. A meta real não foi substituída pelo agente; a adaptação inicial é calculada mantendo a escolha original.

Exportações web e Android/Hermes finais passaram. A tela real mostrou o alvo inicial adaptado, a meta completa preservada e a edição bloqueada até a segunda seguinte, inclusive em largura de 320 px. Não foram alterados arquivos protegidos ou configurações de servidor.
