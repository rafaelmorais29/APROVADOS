# Relatório de atualização · APROVADOS 2.0

Atualizado em 7 de dezembro de 2026. A versão 2.0 foi aplicada à aplicação e ao banco SQLite existentes. As migrações preservaram IDs, perfis, vínculos, questões e respostas. Uma cópia SQLite anterior à atualização foi criada em `.data/pre-v2-*.sqlite`.

## Diagnóstico e autenticação

| Problema encontrado na primeira versão | Alteração entregue |
| --- | --- |
| Cadastro sem confirmação de senha ou aceite registrado | Confirmação no formulário e no servidor, versão e data do aceite gravadas, verificação de disponibilidade do usuário e mensagens para e-mail já cadastrado. |
| Entrada disponível apenas por e-mail | Login por e-mail ou nome de usuário, com comparação segura dos hashes existentes. |
| HTTP podia manter sessões concorrentes e a interface só consultava a sessão ao carregar o catálogo | Uma sessão ativa por conta. Um novo login revoga a anterior. A interface confirma a sessão em cada navegação e recupera o estado após recarregar. |
| Entrada em página privada sem retorno à atividade | Redirecionamento para login com destino interno permitido. Cadastro e login de conta nova encaminham para o onboarding até salvar o perfil. |
| A recuperação não pedia confirmação da nova senha | Confirmação e política de senha no servidor. Links de uso único, expiração e invalidação das sessões após a troca. |
| Catálogo pequeno e banco sem procedência estruturada | Expansão territorial, taxonomia ampliada, fonte, autorização, data de revisão, identificador normalizado de enunciado e inspeção de similaridade por assunto. |
| Filtros e treino simples como única prática | Fluxos persistidos de Modo Banca, simulados, Sobrevivência e Batalha. Progresso e perguntas retornam paginados quando aplicável. |

Os termos e o aviso de privacidade da instalação local descrevem o tratamento implementado. Antes de publicação para terceiros, finalize identificação do controlador, contato, regras de retenção e revisão jurídica para a operação real.

## Funcionalidades

| Área | Entrega |
| --- | --- |
| Modo Banca | Cinco perfis de treino, sessão retomável, resultados, tempo médio e assuntos praticados. O Cebraspe treina certo ou errado e aceita penalização explicitamente escolhida para a sessão. |
| Raio-X do Edital | Entrada por PDF com texto, trecho colado ou trilha cadastrada. Revisão humana dos campos extraídos, versões de conteúdo, indicadores de domínio, associação por disciplina e assunto e lacunas com contagem real. Datas de prova são informadas pelo usuário após confirmação. |
| Caminho até a Posse | Múltiplos objetivos e um principal, cargo, prova, edital, disponibilidade, metas diárias e semanais, prioridades baseadas em desempenho e dez marcos com critérios concretos. Aprovação, nomeação e posse são marcos registrados pelo usuário. |
| Estudos | Notas privadas com salvamento automático, indicação de questão respondida, favoritos, histórico, caderno de erros e revisão espaçada por dificuldade, recência e histórico. |
| Gameplay | Simulados com tempo e correção final, Sobrevivência com dificuldade progressiva, Batalha 1×1 com fila e reconexão, partidas entre amigos, e torneios de 2, 4 ou 8 pessoas com chaves e entrada pública ou por código. O servidor controla correção, duração, pontuação e avanço. |
| Progressão | XP, patentes, conquistas, moedas de desafios e ligas mensais por XP de questões. Classificação por período, estado, carreira, amigos, disciplina, banca, precisão, vitórias e melhor pontuação em simulado. Os filtros de disciplina e banca se aplicam a XP e precisão. |
| Comunidade | Busca de pessoas, seguidores, amizades, publicações com conquistas, curtidas, comentários, grupos por categoria, bloqueios, denúncias e moderação. |
| Administração | Perfis de administrador, editor e moderador, edição e suspensão de contas, auditoria, criação e atualização de concursos e cargos, gestão de questões, importação JSON, extração assistida de PDF autorizado e exportação por lote. |
| Professor IA | Integração com provedor configurável, exigência de referência registrada em questão revisada para dúvidas normativas e geração de rascunhos de questões com aceite editorial antes da publicação. O plano do Caminho usa o histórico real e funciona localmente. |
| Experiência | Identidade visual preservada, navegação responsiva, painéis integrados, acesso direto a trilhas e feedback nas sessões. |

## Quantidade de questões

| Medida | Quantidade |
| --- | ---: |
| Publicadas antes da atualização | 20 |
| Publicadas após a atualização | 110 |
| Novas | 90 |
| Crescimento | 450% |
| Enunciados distintos por impressão digital normalizada | 110 |
| Oficiais com autorização de reprodução | 0 |
| Autorais publicadas | 110 |
| Autorais com referência normativa primária | 18 |
| Geradas pelo tutor publicadas neste banco | 0 |
| Meta de 15 vezes | 300 |
| Questões restantes para atingir a meta | 190 |
| Trilhas no catálogo | 277 |

### Por disciplina

| Disciplina | Questões |
| --- | ---: |
| Língua Portuguesa | 14 |
| Raciocínio Lógico | 12 |
| Matemática | 10 |
| Direito Administrativo | 9 |
| Direito Constitucional | 9 |
| Informática | 9 |
| Estatística | 6 |
| Tecnologia da Informação | 6 |
| Administração Geral | 5 |
| Arquivologia | 5 |
| Contabilidade Geral | 4 |
| Economia | 4 |
| Educação | 4 |
| Gestão de Pessoas | 4 |
| Administração Pública | 3 |
| Comunicação | 3 |
| Ética no Serviço Público | 3 |

### Por perfil de banca

A banca oficial está em branco para os 110 itens autorais. A tabela indica o perfil didático usado no Modo Banca.

| Perfil | Questões |
| --- | ---: |
| FGV | 29 |
| FCC | 22 |
| Cebraspe | 15 |
| Cesgranrio | 12 |
| Vunesp | 12 |
| Sem perfil atribuído | 20 |

### Por trilha de concurso

Os vínculos são curriculares. O nome da trilha identifica uma preparação sugerida e a fonte de cada enunciado aparece separadamente.

| Trilha | Questões |
| --- | ---: |
| Tribunais de Justiça | 28 |
| Órgãos federais | 24 |
| Receita Federal | 20 |
| Banco do Brasil | 13 |
| Polícia Federal | 12 |
| Magistratura | 9 |
| Educação básica | 4 |

### Fontes e licenças

- Os enunciados publicados são conteúdo autoral do APROVADOS. As questões normativas indicam o artigo e a página pública do texto que fundamenta o gabarito. [Constituição Federal](https://www.planalto.gov.br/ccivil_03/constituicao/constituicao.htm) · [Lei 9.784/1999](https://www.planalto.gov.br/ccivil_03/leis/l9784.htm)
- O catálogo armazena referências externas de provas e concursos. Os cadernos e gabaritos investigados ficam acessíveis pelos links da banca enquanto a autorização de republicação estiver pendente. [Concursos da FGV](https://conhecimento.fgv.br/concursos) · [CPNU 2](https://conhecimento.fgv.br/cpnu2) · [Concursos do Cebraspe](https://www.cebraspe.org.br/o-que-fazemos/concurso/) · [Comunicado Itaipu](https://cdn.cebraspe.org.br/concursos/ITAIPU_23/arquivos/2023_ITAIPU_COMUNICADO.PDF)
- A importação de cadernos permite registrar a autorização e a fonte. O material extraído entra em revisão. A publicação oficial exige os dados de procedência. [Lei de Direitos Autorais](https://www.planalto.gov.br/ccivil_03/leis/l9610.htm)

## Validação

- Sete cenários de integração passaram com `node --test`, usando SQLite descartável.
- Autenticação cobriu cadastro inválido e válido, confirmação de e-mail local, login por e-mail e usuário, persistência após reinício, sessão única, logout, recuperação, exclusão de conta e proteção de permissões.
- O banco de questões cobriu filtros e paginação, favoritos, gabarito no servidor, tentativas concorrentes, bloqueio de duplicatas, reversão do lote inválido e revisão humana de conteúdo de IA.
- Os fluxos de PDF foram testados com arquivos sintéticos reais. A extração leu o programa de um edital e encontrou alternativas e gabarito de um caderno autorizado de teste. Os testes usaram Python com `pypdf`.
- Os cenários de jogo cobriram configuração e encerramento, correção e penalização, cronômetro do servidor, WebSocket, dois jogadores, reconexão via consulta de estado, abertura de partida do torneio e avanço da chave. Recompensa duplicada foi rejeitada.
- Comunidade e administração cobriram amizade, curtidas, comentários, denúncia, bloqueio, torneio privado, permissões e cadastro de concurso. O tutor foi testado com um provedor HTTP de teste, incluindo geração de rascunho.
- A interface foi conferida em 1440, 1024 e 390 pixels. O navegador abriu o Modo Banca e extraiu um conteúdo programático para revisão. A verificação de integridade do banco retornou `ok`, e a verificação de chaves estrangeiras não indicou violações.

## Integrações e pendências

| Item | Situação |
| --- | --- |
| Meta editorial | Faltam 190 questões. Priorize disciplinas e trilhas sem questões. Incorpore provas reais após comprovar autorização ou licença compatível. |
| PDF | A extração é assistida por regras. PDFs digitalizados precisam de OCR externo ou transcrição. Revisão de tabelas, anexos, gabaritos complexos e metadados é manual. |
| Atualização jurídica | Links e data de revisão estão registrados. Detecção automática de revogação e atualização de artigos ainda precisa de monitoramento de fontes normativas. |
| Professor IA | Configure `TUTOR_API_URL`, `TUTOR_API_KEY` e `TUTOR_MODEL`. A homologação com o provedor real e validação editorial das respostas permanecem pendentes. |
| Ambiente de produção | PostgreSQL, Redis e Poppler estão configurados no Compose. Docker, Redis/PostgreSQL e SMTP externo precisam ser validados no ambiente de destino. O teste local usa SQLite e caixa de saída. |
| Competição | Liga calcula o mês atual e o anterior; encerramento formal de temporadas, investigação de conluio, detecção dedicada de bots e premiação de chaves permanecem pendentes. A integração WebSocket é local ao processo com consulta HTTP como fallback. |
| Cobertura administrativa | Questões podem ser arquivadas para preservar respostas. Gestão autônoma de cadastros de bancas, fontes e árvore taxonômica por interface fica pendente. |
| Modos e comunidade | Simulado baseado em prova oficial depende de conteúdo autorizado. Agenda de torneios com notificação, desafios assíncronos de grupos e moderação individual de comentários ficam pendentes. |
