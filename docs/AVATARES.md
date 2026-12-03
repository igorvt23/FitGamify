# Macaco personalizável

O personagem permanece o macaco do ícone. Personalização: apresentação masculina/feminina, corpo mais magro/encorpado e óculos ligados/desligados. São oito combinações e três estágios por combinação: **24 imagens**, em oito spritesheets PNG transparentes de 2172×724 px.

Arquivos finais em `src/img/avatars/`: `m-slim.png`, `m-slim-glasses.png`, `m-broad.png`, `m-broad-glasses.png`, `f-slim.png`, `f-slim-glasses.png`, `f-broad.png`, `f-broad-glasses.png`.

`MonkeyAvatar` mostra uma célula do arquivo com recorte por contêiner, preservando o PNG original. Imports estáticos permitem empacotamento pelo Metro. Só a variante em uso precisa ser carregada; não há download de catálogo remoto, upload ou Storage. Cada arquivo tem aproximadamente 1,1–1,4 MiB.

`MascotProvider` lê a escolha por UID em `app_settings`; na primeira leitura, migra a chave antiga de AsyncStorage. Se não houver escolha privada, tenta recuperar a variante do perfil público; se ainda não houver configuração social, usa o padrão. `AvatarEditor` oferece controles e prévia e salva no SQLite; o backup privado envia a escolha automaticamente. Publicar a variante no perfil social continua sendo uma ação separada. A escolha estética não altera peso, objetivo, treino, XP ou conquistas.

Evolução própria: 0–6 dias UTC com check-in = iniciante; 7–13 = intermediário; 14+ = avançado. Dias são únicos e derivados do histórico. Não é preciso esperar sete dias corridos sem treino para evoluir; não há perda de acessórios ao trocar de estágio. O biotipo não é usado como medida de sucesso: evolução é pose, confiança, equipamento e medalha. Os níveis/ofensiva anual existentes continuam calculados separadamente.

Home e perfil mantêm o avatar personalizável e seus três estágios. Amigos/ranking mostram a variante pública no estágio inicial; o total pessoal de dias não é publicado. Não inferir condição física real pelo desenho.

## Mascote antigo no Dashboard

O Dashboard usa três spritesheets anuais em `src/img/annual_mascot/`: `fat-year1.png` (emagrecer), `skinny-year1.png` (ganhar massa) e `in-shape-year1.png` (manter), conforme `profile.goal`; sem objetivo, usa manter. Cada PNG transparente contém 53 quadros em uma grade 8×7 (os últimos três espaços são vazios), empacotados localmente pelo Metro.

Primeiro check-in válido → início do ciclo de 12 meses → dias UTC únicos com check-in no ciclo atual → nível e título → quadro da spritesheet. Datas futuras/inválidas e treinos sem check-in são ignorados. O cálculo usa as sessões já carregadas, sem consulta ou gravação adicional no banco.

0–6 dias no ciclo = nível/quadro 1; 7–13 = nível/quadro 2; segue um novo quadro a cada sete dias acumulados. Nos primeiros 12 meses desde o primeiro check-in, usa o objetivo do perfil. Se alcançar a última pose, ela permanece até o fim desse ciclo; no aniversário de 12 meses, começa em forma no nível 1. Todos os ciclos seguintes usam a sequência em forma e reiniciam no nível 1 a cada aniversário. O caminho de emagrecimento começa muito acima do peso e fica progressivamente definido; o de ganho de massa começa extremamente magro e fica forte; a sequência em forma conserva o físico. As expressões evoluem de assustada para determinada e as poses variam aparelhos/atividades. O avatar social e o XP permanecem independentes.

## Geração e prompts

Ferramenta: **image_gen integrado**, habilidade `imagegen`, sem CLI nem chave de API do proprietário. Referência: `src/img/monkey-transparent.png`. Cada variante foi gerada/inspecionada como um spritesheet; versões com artefatos foram substituídas por revisão do próprio gerador. Alpha e proporção 3:1 conferidos no cabeçalho PNG; não foi feita edição por script.

Prompt-base:

> Use case: identity-preserve. Create one production game avatar evolution strip, based on reference monkey mascot, same brown fur, beige face, huge friendly eyes, red headband, strong clean cartoon outline and polished 2D shading. Exactly THREE full-body versions of this SAME monkey, in one horizontal row of three equal square cells, total canvas aspect ratio 3:1. Each monkey centered fully inside its own cell with clear margin, feet at same baseline and head height consistent. Cell1 beginner: cheerful relaxed stance, red sporty shorts, modest dumbbell. Cell2 intermediate: confident posture, red wristbands and slightly heavier dumbbell. Cell3 advanced: confident victory pose and a small red/white training medal. Keep body identity throughout all stages, never shame or caricature physique. Match reference character face identity; no human characters, no text, no labels, no background, no panels, no ground shadow. Actual transparent alpha outside each character; characters must not cross cell borders. Palette brown fur, red/black/white sportswear.

Variações do prompt:

| Arquivo | Aparência solicitada |
|---|---|
| m-slim | Male presenting, slim body, no glasses. |
| m-slim-glasses | Same slim male monkey, black round eyeglasses in all three stages. |
| m-broad | Male presenting, larger round body, rounded belly and thicker limbs in all three stages, no glasses. |
| m-broad-glasses | Same round-bodied male monkey, black round eyeglasses in all three stages. |
| f-slim | Female presenting, slim body, soft eyelashes, brown high ponytail, modest red athletic tank top and shorts, no glasses. |
| f-slim-glasses | Same slim female monkey, black round eyeglasses in all three stages. |
| f-broad | Female presenting, larger round body, rounded belly and thicker limbs, soft eyelashes, brown high ponytail, modest red athletic tank top and shorts, no glasses. |
| f-broad-glasses | Same round-bodied female monkey, black round eyeglasses in all three stages. |

Prompt de revisão usado quando necessário:

> Clean up transparent background ONLY. Remove ALL stray red/white pixel artifacts in corners, lower border and cell boundaries. Preserve the horizontal THREE-cell 3:1 sprite strip layout, equal full-body framing, same baseline, every character fully inside their own equal square cell. Preserve monkey face identity, colors, body types, all 3 stages of progression, cartoon line style. Actual clean transparent alpha background everywhere outside the characters. No new scenery, text, lines, objects, labels, or decorative pixels.

Os dias de evolução são acumulados, não uma exigência de ir todos os dias da semana. A frequência é definida em Minha meta semanal; descanso não apaga XP nem o estágio visual conquistado.
