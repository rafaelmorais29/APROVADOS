# API do APROVADOS 2.4

As rotas usam o prefixo `/api` e JSON. A sessão é mantida em cookie HttpOnly. Envie `Content-Type: application/json` nas escritas, inclusive para rotas que recebem `{}`. Os erros usam `{"error":"mensagem"}`. Resultados e pontuações são calculados no servidor.

| Área | Rotas e parâmetros |
| --- | --- |
| Cadastro | `POST /auth/register` recebe `name`, `username`, `email`, `password`, `confirmPassword`, `accepted` e `policyVersion` com o valor vigente `2026-12-07`. `POST /auth/username` consulta a disponibilidade do usuário. |
| Acesso | `POST /auth/login` recebe `identifier` e `password`. `email` continua aceito por clientes existentes. `GET /session` retorna o perfil da sessão. `POST /auth/logout` encerra a sessão. `POST /auth/demo` está disponível no ambiente de demonstração. |
| E-mail | `POST /auth/verify`, `/auth/resend`, `/auth/forgot`, `/auth/reset`. A troca usa `token`, `password` e `confirmPassword`. |
| Perfil | `PATCH /profile` atualiza preferências, incluindo `region`, e conclui o onboarding. `DELETE /profile` exclui a conta autenticada após validar a senha. |
| Catálogo | `GET /catalog`, `GET /careers/{id}`, `GET /content/references`. |
| Questões | `GET /questions` aceita `id`, `subject`, `topic`, `subtopic`, `career`, `contest`, `board`, `difficulty`, `year`, `offset`, `mode=favorites` ou `mode=errors`. Retorna até 25 itens e `next`. `POST /questions/{id}/answer` usa `selection` e UUID `attempt`. Favoritos e denúncias em `PUT /questions/{id}/favorite` e `POST /questions/{id}/report`. |
| Anotações e revisão | `PUT /studies/notes/{id}` recebe `note`. `GET /studies/review` lista o caderno por prazo. `PUT /studies/review` grava a revisão de `subject` e `topic`. |
| Editais | `POST /studies/notices/preview` recebe `pdf` em Base64 ou `text`. `GET /studies/notices/template?contest={id}` gera modelo curricular. `GET/POST /studies/notices` lista e cria. `GET/PUT /studies/notices/{id}` consulta e cria uma nova revisão. O conteúdo aprovado usa linhas no formato `Disciplina | assunto | subassunto`. |
| Objetivos | `GET/POST /studies/goals` lista ou cria e `PUT /studies/goals/{id}` atualiza. Recebe `title`, `position`, `contest`, `notice`, `examDate`, `minutes`, `baseline`, `known`, `primary` e `milestone`. |
| Sessões de estudo | `GET/POST /assessments` lista sessões ou cria com `mode` (`board`, `exam`, `survival`), filtros, `count`, `minutes`, `board` e `penalty`. `GET /assessments/{id}` permite retomar. `POST /assessments/{id}/answer` usa `index` e `selection` (nulo para em branco). `POST /assessments/{id}/finish` corrige e encerra. |
| Batalha | `GET /battles` lista estado da fila e histórico. `POST/DELETE /battles/queue` entra ou sai. `GET /battles/{id}` sincroniza a partida. `POST /battles/{id}/answer` recebe `round` e `selection`. `/battles/socket` envia avisos WebSocket de mudança para sessões autenticadas da mesma origem. |
| Arena | `GET/POST /arena` lista ou cria torneios. `GET /arena/{id}` retorna inscrições e chave. `POST /arena/{id}/join`, `/start` e `/play` operam a chave. `POST /arena/join-code` inscreve em torneio privado. `POST /arena/challenges` e `/arena/challenges/{id}` enviam ou respondem a um desafio. |
| Ranking e recompensas | `GET /ranking` aceita `period=all\|week\|month`, `metric=xp\|accuracy\|wins\|exam` e filtros de elegibilidade. `GET /challenges` lista progresso, moedas e liga. `POST /challenges/{id}/claim` resgata uma vez por período. |
| Comunidade | `GET /social?q={busca}`, `PUT /social/links/{id}`, `POST /social/posts`, `POST /social/posts/{id}/comments`, `PUT /social/posts/{id}/like`, `POST /social/posts/{id}/report`, `DELETE /social/posts/{id}`. Grupos em `GET/POST /groups` e `PUT /groups/{id}`. |
| Administração | `GET /admin`, `GET /admin/content`, `GET /admin/content/export`, `PUT /admin/questions/{id}`, `POST /admin/questions/import`, `POST /admin/content/preview-pdf`, `DELETE /admin/reports/{id}`. Usuários em `GET /admin/users` e `PATCH /admin/users/{id}`. Concursos em `POST /admin/contests` e `PUT /admin/contests/{id}`. Moderação social em `GET /social/moderation` e `DELETE /social/moderation/{id}`. |
| Tutor | `GET /tutor` informa disponibilidade. `POST /tutor/ask` recebe `question`, `subject` e `questionId` opcional. `POST /tutor/draft` exige editor ou administrador e retorna um rascunho sem publicar. |
| Operação | `GET /health` indica que o servidor foi inicializado com o banco e as migrações. |

O limite normal do corpo JSON é 64 KiB. A prévia de PDF aceita arquivo de até 5 MiB, com limite do texto extraído e tempo máximo de execução. As rotas de autenticação, PDF, tutor e escrita têm limites próprios. Sessões e autorização são checadas no servidor. As operações de treino só mostram solução na correção, conforme as regras do modo.

## Expansão social 2.1

| Área | Métodos e recursos sob o prefixo `/api` |
| --- | --- |
| Perfil e presença | `GET /social/profiles/{id ou username}?compare=1`, `GET/PUT /social/privacy`, `POST /social/presence`. Preferências incluem `profile`, `presence`, `stats` com valor `public`, `friends` ou `private`, além de `ranking`, `autoShare` e `notificationOff`. |
| Feed | `GET /social?q=...&filter=friends&offset=0`, `PUT /social/links/{id}` com tipos `friend`, `accepted`, `reject`, `follow`, `block`. `PUT /social/posts/{id}/reaction` recebe `emoji`. `POST /social/share` recebe `type` (`battle` ou `assessment`), `id` e `audience`. |
| Central | `GET /notifications?offset=0`, `PUT /notifications/read` com `id` ou `all: true`. |
| Salas | `GET/POST /rooms`, `GET/DELETE /rooms/{code}`, `POST /rooms/{code}/join`, `/invite`, `/start`. A criação recebe `name`, `mode`, `subject` e `capacity` de 2 a 6. |
| Multiplayer | A fila de `/battles/queue` aceita `mode=standard\|lightning\|survival`. `GET /battles/{id}` retorna `ranking`, `serverNow` e `deadline` com estado de cada jogador. `POST /battles/{id}/leave` registra abandono. |
| Mascote | `GET /mascot`, `POST /mascot/shop/{item}`, `PUT /mascot/equip/{slot}` com `item`, `PUT /mascot/preferences` com `muted`. A compra desconta saldo virtual atomicamente. |
| Desafios e temporadas | `GET/POST /events`, `GET/PUT /events/{id}`, `GET /seasons`. O desafio recebe `title`, `metric`, `players`, `endsAt` e filtros opcionais `subject`, `board` e `group`. A resposta ao convite usa `accept`. |
| Grupos | `GET /groups/{id}` retorna a página conforme vínculo. `POST /groups/{id}/messages`, `/invite`, `PUT /groups/{id}/members/{target}`, `POST /groups/{id}/messages/{message}/report`, `DELETE /groups/{id}/messages/{message}`. |

## Expansão de estudo e jogos 2.2

| Área | Métodos e recursos sob o prefixo `/api` |
| --- | --- |
| Adversários de IA | `GET /bot-games` lista cinco perfis e até 25 partidas recentes da sessão. `POST /bot-games` recebe `opponent`, `subject`, `topic`, `contest`, `position`, `board`, `difficulty`, `count` de 3 a 20 e `seconds` de 8 a 60. Aceita `random: true` ou `rematch` com o ID de uma partida encerrada. O jogo segue por `/battles/{id}` e `/battles/{id}/answer`. |
| Desafios jogáveis | `GET /challenge-play` lista atividades e disponibilidade. `POST /challenge-play/{id}` cria sessão de estudo a ser consumida por `/assessments/{id}`. |
| Missões e campanhas | `GET /challenges` inclui missões adicionais. `GET /campaigns` retorna campanhas, etapas e classificação do evento atual. `POST /challenges/{id}/claim` resgata recompensas elegíveis, inclusive etapas em ordem. |
| Provas | `GET /exams` lista referências externas e tipos de gabarito. Aceita `board` e `year`. |
| Gabaritos | `GET /questions/{id}/key` retorna metadados, versão atual e revisões. A consulta a respostas jogáveis exige tentativa registrada, salvo para editores. `POST /admin/questions/{id}/key` recebe `state`, índices `accepted` a partir de zero, `explanation`, `alternatives`, `steps`, `reason`, `sourceUrl`, `referenceDate`, `provenance` e `validated` quando aplicável. |
| Nimbo | `GET /study-guide?minutes=20` retorna evidências e o plano sugerido. `GET /study-guide/hint/{id}` retorna orientação sem revelar a alternativa correta. `PUT /mascot/preferences` aceita `frequency` (`balanced`, `rare` ou `on-demand`) e `muted`. |
| Tutor | `POST /tutor/ask` aceita até seis mensagens anteriores em `history`, cada uma com `role` e `text`. `personalize: true` inclui indicadores agregados de estudo. O contexto de correção de `questionId` exige tentativa registrada, salvo para editores. |

## Fases da Arena 2.3

O recurso `GET /battles/{id}` inclui `phase`, `serverNow`, `deadline` e `phaseTime` em milissegundos. Fases novas usam `ready`, `spinning`, `answer`, `reveal` e `finished`. Em partidas com uma categoria, cada rodada começa em `answer`. As partidas anteriores à migração podem ser retomadas pelo fluxo original.

Em `ready`, `POST /battles/{id}/spin` recebe só `round`. O servidor resolve o giro uma vez por rodada e usa como resultado a matéria da questão sorteada pelo banco. Após 12 segundos sem giro manual, a próxima sincronização dispara o giro automático. `spinning` entrega a categoria sorteada e nenhuma questão. Em `answer`, a questão contém somente enunciado e opções, e `POST /battles/{id}/answer` registra a resposta autenticada. O objeto `feedback` aparece em `reveal` por 4,4 segundos, com índices `accepted`, seleção, explicação e pontos. O `deadline` de resposta começa após o giro de 2,7 segundos.

O placar expõe acertos, sequência e melhor sequência. A partida encerrada inclui `review` das rodadas disputadas, moedas e conquistas efetivamente concedidas. O WebSocket sinaliza alterações para os participantes, e o cliente atualiza o estado pela API, inclusive por consulta periódica se a conexão cair. Sessões criadas na central de desafios preservam o título da atividade.

## Estudo, Arena e competição 2.4

| Fluxo | Rotas sob `/api` |
| --- | --- |
| Preferências | `GET /session` inclui `settings` se a conta tiver preferências. `PUT /settings` recebe `theme` (`system`, `light`, `dark`) e `journey` (`map`, `summary`). |
| Histórico | `GET /history/questions` filtra por `mode` (`all`, `right`, `wrong`, `unanswered`, `favorites`), `subject`, `topic`, `board`, `contest`, `from`, `to` e `offset`. `GET /history/activities` lista partidas, sessões, revisões e recompensas. |
| Desempenho e erros | `GET /study-insights?days=7\|30\|90` agrega respostas por intervalo, assunto, disciplina e banca. `GET /studies/review/{id}` retorna tentativas de uma questão errada. `PUT /studies/review/{id}` recebe `mastered`. |
| Calendário | `GET/POST /calendar`. Para criar, envie `title`, `kind`, `date` e `state` (`confirmada` ou `estimada`). `DELETE /calendar/{id}` remove compromisso pessoal. |
| Editais e objetivos | A prévia de edital devolve `metadata` quando encontra datas, órgão, cargo, banca, avaliação ou requisitos explícitos. Salvar uma revisão aceita `evaluation` e `requirements`. Objetivos aceitam `examTaken` e retornam `studyPlan` com os próximos dias. `GET /studies/goals` inclui `preview` com os marcos da jornada enquanto a conta não tiver objetivos. |
| Intensivão | `GET/POST /intensive`. A criação recebe `minutes`, `subject`, `topic`, `contest`, `board`, `level` e `objective`. `GET /intensive/{id}` consulta a sessão. `POST /intensive/{id}/advance` recebe `stage` para abrir, retomar ou avançar. |
| Simulado | `POST /assessments` em `mode: exam` aceita `navigator: true`, `strategy: adaptive`, `position` e `distribution` como array de assuntos e quantidades. `PUT /assessments/{id}/draft` recebe `index`, `selection`, `marked` e `next`. `POST /assessments/{id}/finish` entrega as respostas salvas. |
| Formatos contra IA | `GET /bot-games` inclui `formats`. `POST /bot-games` aceita `format` e até 30 questões em formatos configuráveis. Formatos predefinidos controlam regras, quantidade e relógio. `GET/POST /bot-cups` e `GET /bot-cups/{id}` operam torneios individuais. `POST /bot-cups/{id}/advance` recebe `stage`. |
| Desafio personalizado | `POST /events` com `format: workbook` aceita descrição, filtros, `count`, `minutes`, `rule`, `capacity`, `share` e `medal`. `POST /events/join` recebe `code`. `POST /events/{id}/play` cria ou retoma um caderno por participante. A correção detalhada é liberada depois do prazo. |
| Grupo | `PATCH /groups/{id}/goal` recebe `weeklyGoal`. `GET/POST /groups/{id}/focus` consulta ou abre sessão comum. A criação recebe `title` e `minutes` e requer moderação. `POST /groups/{id}/focus/{session}/join` registra a presença de um integrante. |
