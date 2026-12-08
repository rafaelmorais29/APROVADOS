# APROVADOS 2.1 · Expansão social e multiplayer

Atualização de 7 de dezembro de 2026 no projeto APROVADOS existente. O banco de trabalho permaneceu em SQLite, com backup em `.data/pre-social-*.sqlite` antes das migrações. O catálogo mantém as 110 questões publicadas da versão anterior. Cadastro, perfil, treino, Modo Banca, simulados, Raio-X, Caminho até a Posse e Arena continuam usando as mesmas contas e tabelas de estudo.

## Entregas

| Área | Funcionalidade |
| --- | --- |
| Amigos | Busca por nome, usuário ou identificador, solicitações com aceite, recusa e cancelamento, remoção, bloqueio, presença e última atividade sob controle do usuário. Perfis exibem avatar, Nimbo, carreira e preferências, além de XP, liga, sequência, acertos, vitórias e evolução quando autorizados. |
| Multiplayer | Fila que aproxima XP e precisão recente, duelos entre amigos e salas privadas com link ou código para 2 a 6 jogadores. Modos clássico, relâmpago e Sobrevivência. O servidor distribui a mesma questão, valida respostas, controla prazos, contabiliza tempo e pontuação e informa quem respondeu primeiro após a rodada. |
| Resultados | Classificação durante a partida, estado persistido para retomada, reconexão WebSocket com consulta HTTP de contingência, abandono, histórico e recompensas. As vitórias elegíveis concedem 30 XP, com limite de três recompensas por dia e de uma por conjunto de adversários. |
| Nimbo | Mascote original, estágio conforme o nível, reações a acertos, erros, sequência, retorno, melhora, revisão e resultado multiplayer. Loja e inventário usam as moedas já conquistadas em desafios e temporadas. Trajes, acessórios, fundos, expressões, chapéus e efeitos equipados persistem após novo login. |
| Feed e central | Feed paginado da comunidade ou só de amigos, visibilidade por publicação, curtidas, comentários, cinco reações e compartilhamento explícito de resultados. Conquistas automáticas são opcionais e vão para amigos. A central registra avisos com leitura individual ou coletiva e preferências por categoria. |
| Desafios | Convites a um ou mais amigos ou membros do grupo, prazo, regra, classificação e resultado histórico. Regras de acertos distintos, XP, dias de estudo, conclusão de simulado, precisão e evolução, com filtros de disciplina e banca. Pontuação toma como referência as atividades reais no período. |
| Grupos | Grupos públicos e privados por carreira, concurso, disciplina, banca, estado ou edital. Convites, solicitações, emblema, proprietário, moderadores, discussão paginada, denúncias, ranking e meta semanal. |
| Temporadas | Classificação por XP obtido em questões diferentes, Bronze a Mestre, recompensas em moedas e medalha de campeonato. O padrão é mensal. `SEASON_DAYS` aceita 0 para mês civil ou 7 a 90 dias para ciclos de duração fixa. |

## Migrações e tecnologias

A arquitetura continua com Node.js, JavaScript modular no navegador, SQLite local e suporte a PostgreSQL e Redis no Compose. As partidas usam WebSocket de notificação e REST autenticado para estado e respostas. A arte do Nimbo tem transparência e as animações CSS respeitam a preferência por movimento reduzido.

| Migração | Alteração |
| --- | --- |
| `011_social_profiles.sql` | Privacidade, atividade, visibilidade de publicações, reações, notificações e conquistas persistidas. |
| `012_multiplayer.sql` | Participantes normalizados, resultados e abandono, fila por modo, recompensas, salas e membros. Duelos existentes foram migrados para os participantes normalizados. |
| `013_mascot.sql` | Perfil do mascote, inventário, itens equipados e recompensas de temporadas no saldo de moedas. |
| `014_events_groups.sql` | Desafios e classificação, janelas de temporada e permissões, convites, discussão e denúncias dos grupos. |

Na configuração inicial de contas existentes, o perfil básico é público, estatísticas são privadas, presença é restrita a amigos e compartilhamento automático fica desativado. A visibilidade histórica das publicações existentes e a participação já usada nos rankings são preservadas. Os novos formulários propõem amigos como audiência padrão e a pessoa pode ocultar seu perfil ou sair dos rankings. Os bloqueios impedem busca, consulta de perfis, convites e interações sociais entre as partes.

## Rotas principais adicionadas

Veja a [documentação da API](API.md) para a lista por método. Links iniciais na aplicação: [comunidade](http://localhost:3000/#/comunidade), [salas privadas](http://localhost:3000/#/salas), [Nimbo](http://localhost:3000/#/mascote), [desafios](http://localhost:3000/#/desafios-amigos) e [temporadas](http://localhost:3000/#/temporadas).

## Validação

- `node --test`: nove cenários de integração passaram. A execução com `TEST_PDF_PYTHON` também executou as verificações dos PDFs existentes.
- Dois cadastros isolados foram usados de ponta a ponta para testar busca, amizade, notificações, presença, convite, mesmas questões, pontuação calculada pelo servidor, recompensa, histórico e feed restrito a amigos.
- A suíte também verificou bloqueios, sigilo de estatísticas, autorização por sala, simetria de questões, abandono, compra concorrente sem duplicação, inventário e equipamento depois de sair e entrar, solicitação em grupo privado, resultado de desafio e pagamento único da temporada.
- O navegador carregou o Nimbo, abriu oficina, atividades e salas. As verificações responsivas cobriram celular, tablet e desktop.

## Operação e pendências

- As notificações são internas. Web Push exige credenciais VAPID, assinaturas de navegador, service worker e serviço de envio. Nenhum envio externo está ativo.
- O resultado vencido dos desafios é consolidado na consulta do desafio. A consulta de temporadas consolida ciclos cadastrados que encerraram, inclusive o ciclo imediatamente anterior. Ainda cabe adicionar um agendador de consolidação para instalações continuamente ociosas.
- A comparação social exibe indicadores e atividade recente autorizados. Os grupos oferecem emblema configurável e discussão persistente. Entrega instantânea de mensagens e upload de imagem própria permanecem pendentes.
- Ainda é necessário homologar PostgreSQL, Redis e o proxy WebSocket em um ambiente Docker. O teste local usa SQLite. WebSocket publica avisos dentro do processo, com reconexão e consulta HTTP como contingência. Instalações distribuídas precisam de um canal de distribuição compartilhado para entrega instantânea entre processos.
- O acesso de convidados ocorre por código de sala. Ao implantar para outros dispositivos, configure um endereço acessível aos participantes e TLS, com suporte do proxy a WebSocket.

## Arte do mascote

Nimbo foi criado com a ferramenta integrada de geração de imagens e está salvo como [public/nimbo.png](public/nimbo.png). As variações, expressões complementares e movimentos são camadas na aplicação.

<details>
<summary>Prompt da arte</summary>

One single polished 3D game mascot collectible called Nimbo for a Brazilian competitive study app, isolated on truly transparent background. Original character: a small charming lilac cloud astronaut, three soft lavender cloud lobes form its head, expressive dark indigo oval eyes and tiny enthusiastic smile within the cloud, a midnight-purple floating spacesuit with a golden four-point star chest emblem, rounded purple mittens and amber little sneaker soles. Slightly asymmetrical enthusiastic pose, one mitten waving, other holding a closed small purple study notebook with no text. Cute confident companion, distinctive premium collectible vinyl designer toy with soft satin texture, crisp edges, warm studio lighting. Centered full body, ample clear padding, square composition. No owl, no bird, no green, no text, no letters, no backdrop, no ground, no shadow outside subject. Original clean silhouette readable at avatar size.

</details>
