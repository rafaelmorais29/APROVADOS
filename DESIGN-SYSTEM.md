# Identidade visual do APROVADOS

A interface usa azul-ardósia para navegação e estrutura, âmbar para conquista e ações da Jornada, e cores semânticas para resultados. A Arena preserva seu fundo próprio durante a partida. A paisagem da Jornada mantém as cores de cada mundo e usa os mesmos controles e acabamentos do restante do produto.

## Tokens

| Uso | Claro | Escuro |
| --- | --- | --- |
| Fundo, `--bg` | `#f3f5f8` | `#101827` |
| Superfície, `--surface` | `#ffffff` | `#192538` |
| Texto, `--ink` | `#192338` | `#f2f5fb` |
| Ação, `--accent` | `#244f96` | `#a6c7ff` |
| Conquista, `--gold` | `#ffc477` | `#ffc477` |
| Sucesso, `--success-text` | `#185b41` | `#b2f0d2` |
| Alerta, `--warning-text` | `#76460d` | `#ffd290` |
| Erro, `--failure-text` | `#952e47` | `#ffbcce` |
| Informação, `--info-text` | `#244b83` | `#c0d8ff` |
| Bloqueio, `--locked-text` | `#536074` | `#b2c0d4` |

Cada estado semântico usa o token correspondente de fundo. Os nomes antigos de cor usados em dados e templates continuam válidos. O tom `violet` identifica o azul de ação no tema atual.

- **Tipo.** Manrope para interface. IBM Plex Mono para XP, tempo, contagens e classificações. Texto corrente de 15 px, rótulos de 11 a 13 px, títulos de seção de 17 a 21 px e títulos de página escaláveis de 28 a 42 px.
- **Ritmo.** `--s1` a `--s7` definem 4, 8, 12, 16, 24, 32 e 48 px. Os raios de 7, 9, 15 e 20 px atendem rótulos, controles, painéis e superfícies principais.
- **Elevação.** `--shadow` dá uma separação discreta a painéis. `--overlay-shadow` sinaliza modais, menus e notificações.
- **Movimento.** O foco tem contorno próprio, botões respondem ao pressionamento e a Arena usa transições distintas para respostas, sequência e vitória. Os efeitos respeitam a preferência de movimento reduzido.

## Componentes

| Componente | Padrão |
| --- | --- |
| Navegação | `shell()` agrupa áreas no desktop. A barra de celular reúne atalhos e mantém as demais áreas no menu Mais. |
| Botões e links | `button()`, `link()`, `.btn.primary`, `.btn.secondary`, `.btn.destructive` e `.btn.gold` para prioridades distintas. Botões somente com ícone recebem rótulo acessível. |
| Campos e preferências | `input()`, `select()`, rótulos nativos, `.check-chip` e opções de tema com controles de rádio. Validar o estado pelo texto e pelo contorno. |
| Progresso e desempenho | `progress()` para metas, `meter` para séries comparáveis e tipografia tabular nos valores. O painel usa contagens registradas. |
| Recompensas e classificação | `insignia()` e `achievement()` usam silhueta própria com pictograma Lucide. O ranking completo usa tabela. Seu resumo usa uma lista. |
| Respostas e revisão | `outcomeLabel()` une pictograma e texto. `.result-item` e `.product-record` dão acesso à explicação com expansão nativa. |
| Feedback | `.notice`, `.form-error`, `.toast`, campos inválidos, estados da Arena e avisos de bloqueio. |
| Imagens e mascote | `aprovinho()` usa poses existentes para feedback. A peça principal é separada do texto e dos controles da página. |

Os tokens estão em `public/design.css`. Os módulos de layout base, Arena, produto e aventura usam esse mesmo vocabulário. Os breakpoints reorganizam a navegação, a apresentação principal e as colunas, inclusive a leitura linear no celular.

## Recursos locais

- Lucide 0.468.0 em `public/assets/brand/lucide-icons.js`, com a licença no mesmo diretório. [Lucide](https://lucide.dev/)
- Manrope Variable e IBM Plex Mono, distribuídas por Fontsource 5.3.2, em `public/assets/brand` com as respectivas licenças. [Manrope](https://fontsource.org/fonts/manrope), [IBM Plex Mono](https://fontsource.org/fonts/ibm-plex-mono)
- Monograma em `public/mark.svg` e peça principal em `public/assets/brand/aprovinho-estudo.webp`. A peça foi gerada com a ferramenta integrada usando a folha existente do Aprovinho como referência de identidade.
- A landing e o painel inicial usam `public/home.css` e a ilustração `public/assets/brand/aprovinho-jornada.webp`. A landing também apresenta o atlas existente em `public/assets/adventure/atlas.webp`.

### Prompt da ilustração da jornada

> Editorial campaign illustration for the Brazilian study platform APROVADOS. Use the attached existing mascot illustration ONLY as identity reference: the exact same plum-purple owl with cream facial mask, amber eyes, navy study coat and brass badge. Paint an all-new scene in a wide landscape 3:2 frame that will occupy the right half of a web hero. The owl stands centered slightly to the right, studying an unfolded illustrated route map on an elegant walnut table, a brass compass and one book, with a tall sunlit archival university window in the background. Warm natural afternoon light, soft ivory plaster, a subtle sky blue shadow, deep ink blue coat and rich plum feathers, restrained amber accents. Tactile high-end collectible character illustration, modern editorial art direction, purposeful luxurious negative space around the face, legible when cropped to 4:3. No text, no logos, no interface, no typography, no humans.

### Prompt da peça principal

> Use case: illustration-story. Create a wide landscape (about 3:2) editorial hero illustration for the study and competitive learning platform APROVADOS. Image 1 is an identity reference for its mascot, Aprovinho, a compact purple owl with amber eyes, light cream feather mask, coiffed purple tufts and a little amulet. Depict exactly ONE recognizable version of this same owl, in a refined 3D clay/rendered game cinematic style with slightly less playful expression, in an ink-blue field jacket with muted plum feathers and a small brass collar pin, absorbed studying an open parchment book. Owl on the right third, face clearly recognizable and eyes looking toward the pages. In the foreground on the far right, add two restrained books and a brass compass. Background is midnight navy slate, subtle bespoke geometric round map lines and a few small constellation points. The complete LEFT HALF should be atmospheric nearly flat midnight slate #10192b so a web headline can sit there; no objects left of center. Dark velvety graphic score with amber rim light and slight cold edge light; tactile finish and soft film grain, prestige collectible vinyl feel, no glowing portals, no gaming UI, no words, no text, no logo, no additional characters, no repetitive composition. Artwork needed as a full bleed product banner.
