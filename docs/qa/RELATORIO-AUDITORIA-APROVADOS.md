# Operação Pente-Fino do APROVADOS

**Veredito: APROVADO COM RESSALVAS no ambiente auditado.** Os fluxos essenciais passaram no ambiente local com SQLite, e os cinco defeitos reproduzidos foram corrigidos. A decisão de lançamento público ainda depende da validação da infraestrutura de produção, da capacidade com dados representativos e de uma avaliação de segurança independente.

**Data da rodada:** 8 de dezembro de 2026, horário de Brasília.

A demonstração foi executada no Chromium integrado, com a aba de QA visível. Foi usado um banco temporário em uma instância de loopback separada. Os cadastros, as partidas, as denúncias e as operações de banco da suíte usaram dados de teste. A instância de QA foi interrompida duas vezes para a demonstração de recuperação. A instância local principal recebeu as correções e foi confirmada na página inicial.

## Contagem e escopo

| Camada | Executados | Aprovados | Reprovados na rodada final | Bloqueados |
| --- | ---: | ---: | ---: | ---: |
| Suíte Node | 27 | 27 | 0 | 0 |
| Visitas a rotas no Chromium | 48 | 48 | 0 | 0 |
| Matriz de responsividade | 35 | 35 | 0 | 0 |
| Amostras HTTP locais | 180 | 180 respostas esperadas | 0 | 0 |
| Cenários complementares dependentes de ambiente ou autorização específica | 0 | 0 | 0 | 7 |

As contagens têm unidades diferentes e não são somadas. A visita valida a renderização de uma tela e o estado esperado, inclusive restrições. A suíte e os cenários visíveis abaixo verificam comportamento e persistência. Os defeitos observados antes do reteste constam na seção de correções. A lista de validação pendente inclui as combinações de controles e parâmetros que não foram exercitadas.

## Inventário

O [inventário gerado](INVENTARIO-APROVADOS.json) contém **59 rotas ou padrões de interface**, **151 declarações de método e endpoint**, **73 tabelas SQLite** e **21 migrações**. Também lista formulários, ações, links e títulos de modais literais em 16 arquivos de interface, além das colunas, dos índices declarados e das chaves estrangeiras do esquema. Nomes e combinações calculados em execução podem ampliar o que aparece em uma tela. A [varredura no navegador](evidencias/rotas-navegador-final.json) registra as 48 páginas abertas e a primeira seção observada.

| Área | Recursos identificados |
| --- | --- |
| Conta | Cadastro e disponibilidade do usuário, confirmação, entrada, saída, recuperação, troca de senha, onboarding, perfil, privacidade, notificações, exclusão de conta |
| Estudo | Banco e filtros, favoritos, resolvidas, revisão de erros, anotações, gabaritos, tutor, desempenho, histórico, semana de atividade, Intensivão, calendário, biblioteca, revisão de véspera |
| Planejamento | Concursos, carreira, edital e versões, PDF autorizado, objetivos, Painel, Mapa, mundos, portais e fases |
| Jogabilidade | Arena e roleta, 14 formatos de treino contra IA, Modo Banca, simulados, sobrevivência, sala e duelo, torneios, desafios competitivos, ranking, temporadas e placares |
| Social | Feed, reações, denúncias, amizades, convites, grupos, foco compartilhado, perfis e moderação |
| Progressão | XP, nível, sequência, missões, campanhas, medalhas, estrelas, moedas, loja do Aprovinho e recompensas |
| Operação | Administração de questões, lotes JSON/PDF, cobertura editorial, usuários, concursos, moderação e trilha de auditoria |
| Integrações | SQLite local, PostgreSQL e Redis para implantação, HTTP e WebSocket, e-mail por outbox em desenvolvimento ou SMTP, interpretador de PDF e provedor opcional do tutor |

## Rastreabilidade

| ID | Funcionalidade | Evidência / teste | Resultado |
| --- | --- | --- | --- |
| QA-01 | Entrada, saída, campos obrigatórios e formato de e-mail | Navegador visível com usuário de QA, suíte Fase 1 com cadastro, e-mail duplicado, confirmação e recuperação | Aprovado. Submissão de aceite no navegador não executada. A criação completa ocorreu em fixtures automatizadas. |
| QA-02 | Perfil, preferências e novo acesso | Fase 1 e Preferências, navegador em conta isolada com tema claro salvo e perfil público | Aprovado |
| QA-03 | Administração e perfis de acesso | Suítes Administração e Feed/moderação, tela administrativa com administrador e bloqueio observado com conta comum | Aprovado |
| QA-04 | Questões e banco editorial | Treino com feedback no navegador, testes de filtros, importação, gabaritos, auditoria de alternativas e integridade | Aprovado após correção |
| QA-05 | Simulados, Modo Banca e sobrevivência | [Questão e marcação após recarga](evidencias/simulado-recarregado.jpg), [resultado e correção](evidencias/simulado-corrigido.jpg), suítes de avaliação | Aprovado |
| QA-06 | Anotações, histórico e revisão | [Reprodução](evidencias/anotacao-antes.json), [duas recargas](evidencias/anotacao-depois.json), suíte QA de reinício e caderno | Aprovado após correção |
| QA-07 | Editais, plano, objetivos e Intensivão | Raio-X e tela de Véspera no navegador, suítes de Raio-X, Intensivão e cobertura editorial. Extração de PDF incluída com Python configurado. | Aprovado no conjunto testado |
| QA-08 | Mapa, Painel, estrelas, chefe e segredo | Alternância e modal com Escape no navegador, suítes Jornada e Aventura, validação de onde a fase é iniciada e liberada | Aprovado |
| QA-09 | Arena, roleta, partidas e reconciliação | Suítes Batalha, Roleta, Torneio contra IA e 14 formatos. A suíte verifica respostas, transições e resultado por participante. | Aprovado |
| QA-10 | Sala multiplayer | [Dois membros em QA](evidencias/multiplayer-dois-membros.jpg), confirmação após reinício, suíte com três jogadores e WebSocket | Aprovado |
| QA-11 | XP, moedas, metas, nível, medalhas e Aprovinho | Suítes Aventura, Recompensas, Missões, partidas simultâneas cobertas pelos testes de integração, fluxo social e mascote | Aprovado nos cenários da suíte |
| QA-12 | Desafios, temporadas, campanhas e ranking | [Desafio iniciado](evidencias/desafio-real.jpg), suítes Central, Temporada, Caderno competitivo e Missões | Aprovado |
| QA-13 | Feed, amigos, grupos e permissões de dados | Suítes Feed, dois cadastros e grupo privado com foco compartilhado | Aprovado nos cenários da suíte |
| QA-14 | Visitas, erros de rota, voltar, avançar e console | [48 visitas](evidencias/rotas-navegador-final.json), URL inexistente mostrou retorno com navegação de ida e volta; 0 erros de console retornados na rodada final | Aprovado após correções visuais |
| QA-15 | Falha do serviço e retomada | [Falha exibida](evidencias/falha-servico-tratada.jpg), botão de nova tentativa, [recuperação](evidencias/recuperacao-servico.jpg), sala mantida no mesmo SQLite | Aprovado após correção |
| QA-16 | Layout, tema, teclado e modal | [35 verificações](evidencias/responsividade-inicial.json) com [matriz complementar no tema claro](evidencias/responsividade-clara.json), rótulos inspecionados e foco/escape no mapa | Aprovado no conjunto verificado |
| QA-17 | Integridade, migrações, rollback e reinício | `integrity_check` retornou `ok`, `foreign_key_check` retornou zero linhas; 21 migrações aplicadas, lote inválido rejeitado integralmente e anotação persistida após reinício | Aprovado em SQLite |
| QA-18 | Latência e volume dos recursos | [Medições HTTP](evidencias/performance-local.json) com 180 respostas HTTP 200 no loopback após aquecimento | Aprovado na amostra local |

A [saída integral da suíte](evidencias/testes-integracao.txt) registra casos de cadastro, autorização normal, duas contas, recuperação, concorrência, travas de recompensa, correção de conteúdo e persistência. O tutor foi verificado com o serviço simulado da suíte. O acesso ao provedor externo permanece sujeito ao item B03.

## Defeitos encontrados e corrigidos

| ID | Severidade | Defeito e reprodução | Correção e reteste |
| --- | --- | --- | --- |
| PF-01 | Alta | Na mesma questão, editar a anotação e recarregar imediatamente descartava o texto durante o intervalo do salvamento automático. | Um rascunho da aba fica associado à conta e à questão. A fila reenvia com a sessão correta, tenta sincronizar ao voltar da rede e remove o rascunho após confirmação. O navegador recuperou o texto em duas recargas, e a API devolveu a anotação após um reinício com o mesmo banco. |
| PF-02 | Média | Ao comparar alternativas, o editor descartava pontuação e símbolos que distinguiam referências como `A1` e `$A1`. O teste de integridade também revelou alternativas válidas que só diferiam por vírgulas. | A comparação aplica normalização Unicode e de espaços, preservando a escrita das alternativas. A regressão aceita referências distintas e rejeita duplicatas que só diferem em espaços. |
| PF-03 | Média | Em Missões, na largura útil de 653 px, a barra de categorias elevava a largura de rolagem para 719 px. | A barra permite quebra de linha. O reteste mediu 653 px úteis e 653 px de rolagem, e a matriz clara passou a 360, 390, 820, 1366 e 1920 px. [Antes](evidencias/missoes-excesso-antes.jpg) e [depois](evidencias/missoes-excesso-depois.jpg). |
| PF-04 | Média | Em Véspera, um link com o enunciado de uma questão transbordava em 220 px na sessão com histórico de erros. | O texto longo quebra dentro do componente de link. O reteste mediu 653/653 px e, em celular, 345/345 px. [Antes](evidencias/vespera-excesso-antes.jpg) e [depois](evidencias/vespera-excesso-depois.jpg). |
| PF-05 | Baixa | A interrupção do serviço de QA deixava a mensagem técnica `Failed to fetch` na tela em português. | A falha de conexão ganhou mensagem em português. Em duas interrupções controladas, a interface exibiu nova tentativa e voltou a carregar após a retomada do serviço. |

Também foi endurecida a interação do treino durante a correção. As alternativas e o botão de envio ficam indisponíveis enquanto a resposta está sendo registrada, e a atualização auxiliar do painel deixa de impedir o feedback da correção. A confirmação da anotação passou a verificar a identidade da sessão ativa no servidor. Este último ponto foi tratado por revisão defensiva, com uma regressão da fila por conta, sem demonstração de acesso indevido.

## Segurança defensiva

A revisão usou as categorias do OWASP como referência. Foram examinados consultas com parâmetros, validação do corpo JSON, escapes na interface, guards de papéis, escopo de registros por usuário, limites de requisição, hashing de senha, tratamento de eventos de sessão e cabeçalhos HTTP. Os testes de papéis, privacidade e separação de contas foram executados pelos fluxos da aplicação. [OWASP Top 10 2025](https://owasp.org/projects/top-ten/)

| Controle | Evidência |
| --- | --- |
| Conta e perfis | Sessões com cookie HttpOnly e SameSite, login e recuperação exercitados, administração bloqueada para conta comum no navegador |
| Conteúdo e dados | Limites verificados no backend e operações com parâmetros, importação com rollback e leitura de registros limitada às contas e papéis autorizados nos testes |
| Integração HTTP | CSP, tipo MIME, restrição de origem, limite de requisição e mensagens de erro revisados no código. HTTPS real e topologia do proxy continuam pendentes. |
| Dependências e logs | Manifesto e arquivos estáticos revisados como parte do inventário. O Dockerfile instala dependências de intervalos declarados sem lockfile presente no projeto. Auditoria das versões efetivamente instaladas e da coleta de logs em produção permanece pendente. |

## Performance

Foram usados Node 24.22.3, rede de loopback, SQLite com dados de demonstração e uma requisição de aquecimento por recurso. Cada um dos dez recursos teve 12 amostras sequenciais e seis paralelas. Tempo medido desde o início da requisição até o recebimento completo da resposta. O p95 tem uma amostra pequena.

| Recurso | p50 sequencial | p95 sequencial | Máximo com seis requisições | Resposta |
| --- | ---: | ---: | ---: | ---: |
| Catálogo | 8,64 ms | 10,00 ms | 45,05 ms | 93.766 bytes |
| Questões de Matemática | 3,63 ms | 5,29 ms | 16,73 ms | 8.720 bytes |
| Jornada | 14,45 ms | 16,80 ms | 79,09 ms | 35.122 bytes |
| Arte da tela inicial | 3,24 ms | 3,71 ms | 14,59 ms | 129.846 bytes |
| Atlas | 8,08 ms | 15,13 ms | 36,81 ms | 759.490 bytes |

O atlas foi o maior recurso medido e a API da Jornada registrou a maior latência no grupo de seis. A amostra serve de referência local. Duração de renderização, consumo prolongado de memória, redes móveis e capacidade de produção requerem os cenários B05 e B07.

## Bloqueios e cobertura ainda pendente

| ID | Estado | Cenário e condição necessária |
| --- | --- | --- |
| B01 | Bloqueado | Subir e reiniciar Docker com PostgreSQL e Redis. O host auditado não disponibilizou Docker ou PostgreSQL. Repetir as regressões em ambiente isolado com o compose e volumes próprios. |
| B02 | Bloqueado | Envio real e recebimento de e-mail por SMTP. Exige um serviço de homologação e caixa de teste. A alternativa local por outbox foi exercitada. |
| B03 | Bloqueado | Resposta de tutor por provedor externo real e comportamento sob falha desse provedor. Exige credenciais e ambiente de integração. A suíte usa provedor simulado. |
| B04 | Bloqueado | Controle de cookies Secure, HSTS, TLS, proxy, limitação distribuída e coleta de logs na topologia de implantação. Exige um ambiente de homologação HTTPS com a topologia final. |
| B05 | Bloqueado | Lighthouse, volume representativo, memória prolongada e capacidade de publicação. Lighthouse não estava disponível neste host e a amostra usou um banco pequeno. |
| B06 | Bloqueado | Testes ofensivos e exploração de vulnerabilidades. A revisão desta rodada foi defensiva e as verificações de permissões usaram os fluxos normais. |
| B07 | Bloqueado | Safari, Firefox, aparelhos físicos e perfis reais de rede móvel. A revisão ocorreu no Chromium com variação da área visível. |

**Cobertura parcial.** Abertura de 48 telas e exercícios representativos de controles são distintos de verificar independentemente todo botão, link, formulário e combinação de parâmetros. As rotas dependentes de convite, edição, código, token e conta receberam cobertura variada na suíte e nos cenários descritos. A aba de cadastro demonstrou validação de campos. O cadastro completo e a recuperação automatizada ocorreram com contas sintéticas. Em falhas de rede foram validados desligamento, retomada e reenvio de anotação após falha simulada, sem medição de todos os perfis de lentidão.

## Reproduzir os testes

Execute a partir da raiz do projeto com Node 24 ou superior.

```powershell
node --test
node --test test/qa-auditoria.test.js
node scripts/qa-inventario.mjs
node scripts/qa-medir.mjs
```

Para incluir a extração de PDF na suíte, defina `TEST_PDF_PYTHON` para um executável compatível com as dependências de extração do projeto. O relatório de execução foi produzido com esse suporte disponível. Os scripts de medição e inventário inicializam bancos temporários próprios.

Para repetir a demonstração, inicie uma instância com `DATA_DIR` apontando para uma pasta de QA, `PORT=3001`, `APP_ORIGIN=http://127.0.0.1:3001` e `SEED_DEMO=true`. Percorra treino → anotação → recarga, simulados → marcação → recarga → entrega, Jornada → Mapa e Painel, e salas com duas contas de demonstração. Use as áreas visíveis 1920×1080, 1366×768, 820×1024, 390×844 e 360×800. A [pasta de evidências](evidencias/) reúne os registros e as capturas produzidos.
