# Arena APROVADOS 2.3

## Telas reformuladas

| Tela | O que mudou |
| --- | --- |
| Entrada da Arena | Acesso ao multiplayer, ao treino contra IA, às salas privadas e aos torneios. Os cinco adversários da IA ganharam avatares originais com expressões que acompanham seus estados de jogo. |
| Roleta | Disco com cores, símbolos e legenda para as categorias da partida. O ponteiro indica a seleção, com desaceleração e destaque na chegada. O giro manual pode ser disparado por qualquer participante ativo. |
| Rodada | Placar com nível, pontuação, acertos, sequência, liderança e diferença de pontos. A pergunta tem botões adequados ao toque e navegação por teclado. O relógio mostra o tempo da fase, e partidas multiplayer exibem o estado da conexão. O treino contra IA oferece dica sem entregar o gabarito. A saída tem confirmação. |
| Correção | Acerto com impacto e partículas, erro com destaque da escolha e da alternativa correta, tempo esgotado com reação própria. O incremento do placar só aparece depois de a rodada fechar. O Nimbo reage ao giro, ao desempenho e ao resultado e pode ser desativado. |
| Resultado | Apresentações distintas de vitória, derrota e empate. A tela reúne estatísticas, revisão dos itens disputados, recompensas e conquistas da partida e recorde por modo, disciplina, quantidade de rodadas e tempo de resposta. A revanche contra IA reaproveita a configuração. Em duelos entre amigos, a revanche envia um convite. |
| Outros modos | Amigos, salas e torneios usam o mesmo motor de partidas. A central de desafios e a sobrevivência individual têm a mesma identidade visual. Sessões individuais mantêm seu cronômetro e sua regra de correção. |

O servidor seleciona as questões com os filtros da partida e define a categoria da rodada com base na questão selecionada. A roleta inclui as disciplinas sorteadas e pode exibir outras disciplinas elegíveis no mesmo filtro. O giro dura 2,7 segundos antes de o cronômetro da pergunta começar. A correção fica visível por 4,4 segundos. O modo de movimento reduzido remove as animações e conserva esses intervalos sincronizados. O giro automático começa após 12 segundos sem ação.

Os efeitos e a música são sintetizados pelo navegador com Web Audio, a partir de sequências criadas para a Arena. Os dois começam desativados e têm controles independentes, além de volume geral. As preferências de áudio, mascote e movimento ficam no navegador. O mascote reutiliza a ilustração do Nimbo com animações e símbolos de reação.

## Arquivos alterados

| Arquivos | Responsabilidade |
| --- | --- |
| `server/battles.js`, `server/migrations/016_battle_presentation.sql` | Fases, prazos, correção, placar, conquistas e compatibilidade com partidas existentes. |
| `server/assessments.js`, `server/missions.js` | Título persistido dos desafios jogáveis. |
| `public/battle.js`, `public/arena-presentation.js`, `public/arena-audio.js`, `public/arena.css`, `public/index.html` | Interface de partidas, roleta, placar, efeitos, acessibilidade e áudio. |
| `public/arena.js`, `public/learning.js`, `public/social-hub.js`, `public/expansion.js`, `public/expansion-controller.js`, `public/nimbo-float.js`, `public/views.js` | Integração com entradas da Arena, desafios, navegação, sessão de estudo e Nimbo. |
| `test/foundation.test.js`, `package.json`, `README.md`, `API.md`, `FASES.md` | Cobertura, versão, contrato e instruções. |

## Testes realizados

- **Integração local.** 13 testes passaram, incluindo as verificações de PDF habilitadas com `pypdf`. Os cenários cobrem sorteio simultâneo por dois jogadores, categoria igual à questão exibida, giro automático, bloqueio antes da abertura e contra envios duplicados, respostas corretas e incorretas, tempo esgotado, vitória, derrota, empate, conquistas e limite de recompensas. Também exercitam treino de disciplina fixa, salas, sobrevivência em grupo, duelos de amigos, torneios e partidas anteriores à migração.
- **Navegador.** Inspecionei a Arena em larguras de 390, 1024 e 1440 px, sem rolagem horizontal. Joguei contra Ico, usei o teclado, confirmei a indicação da resposta correta após erro, deixei o relógio expirar e abri a revisão pela tela final. Testei as preferências de movimento e mascote, a correção com as animações desativadas, uma roleta de dez categorias e o cancelamento da saída. Também registrei uma resposta em Cinco em sequência.
- **Escopo da verificação.** Música e efeitos foram verificados pelos controles e pela implementação. A saída sonora em alto-falantes e a instalação Docker com PostgreSQL e Redis ficam para homologação. As três apresentações finais também foram exercitadas na suíte de integração.
