# APROVADOS 2.4 · Auditoria e entrega

## Diagnóstico inicial

O projeto 2.3 já tinha autenticação, banco SQLite local, uma configuração Docker com PostgreSQL e Redis, Arena sincronizada por WebSocket, banco editorial, editais, metas, revisão e comunidade. O principal trabalho foi completar os fluxos de estudo e aproveitar os motores já existentes. A auditoria combinou leitura do frontend, backend, migrações, configuração e testes, além de execução com banco isolado e navegação nas áreas reformuladas.

| Gravidade | Achado | Correção |
| --- | --- | --- |
| Alta | O simulado validava o cargo, mas selecionava questões sem aplicar esse filtro. | A consulta aplica o cargo e informa quando o banco é insuficiente. |
| Alta | O gabarito de tentativas antigas de partidas e simulados podia depender da versão atual do banco. | As novas tentativas guardam o gabarito, a explicação e as alternativas usados na correção. O histórico identifica quando só pode mostrar o gabarito atual. |
| Alta | Uma eliminação na sobrevivência podia ser interpretada como abandono durante a fase de correção. | O servidor deixa a correção terminar e decide a classificação pela regra de sobrevivência. |
| Média | Simulados só aceitavam respostas em sequência e faltava uma revisão de entrega. | Caderno navegável, marcações, rascunhos no servidor e confirmação de entrega. |
| Média | A navegação repetia consultas ao painel de desempenho e podia mostrar uma mensagem técnica quando a resposta da API falhava. | Reuso do painel por conta durante a navegação, estados de conexão e tratamento de respostas inesperadas. |
| Média | Trocar o mapa pelo painel podia apagar a preferência carregada pela sessão. | O estado de preferências foi separado da atualização do perfil e verificado após recarregar a página. |
| Média | A meta coletiva descrevia o total como se fosse uma meta em cada integrante. | A interface explica que soma acertos em questões distintas por pessoa e permite ao grupo ajustar a meta. |
| Visual | A navegação dispersava estudo, desafios e histórico. | Menu agrupado por tarefas, atalhos de estudo, navegação móvel compacta e superfícies temáticas compartilhadas. |

## Situação dos módulos

| Módulo | Estado | Entrega e pendências |
| --- | --- | --- |
| Marca, navegação, configurações e temas | Concluído localmente | Assinatura “Estude. Compita. Evolua. Aprove.”, tema claro, escuro ou do sistema, alteração imediata e preferências persistidas. Verificação manual nas telas descritas abaixo. |
| Aprovinho | Concluído localmente | Coruja original com 12 poses, integração com a oficina e a economia, reações na Arena e painel acessível. Dicas usam o histórico. |
| Tutor conversacional | Parcial | Integração existente preservada e validada com provedor local de teste. O provedor externo depende de configuração e consentimento para uso dos indicadores do estudante. |
| Jornada e plano de estudos | Concluído localmente | Mapa e painel com 12 marcos, próxima etapa, prioridades e recomposição da agenda de até sete dias. Prova, resultado, nomeação e posse são registros pessoais. |
| Radar e assistente de edital | Parcial | PDF com texto e conteúdo colado, revisão versionada, assuntos, data, órgão, cargo, banca, critérios e requisitos quando localizados em campos explícitos. OCR e leitura confiável de estruturas atípicas ainda exigem trabalho. |
| Arena, multiplayer e IA | Concluído localmente | Roleta e placar sincronizados, 14 formatos contra cinco adversários, torneio individual em três rodadas, tempo médio registrado, correção, revanche e histórico. Os adversários são simulados por regras de dificuldade e ritmo no servidor. |
| Desafios, missões e campanhas | Concluído localmente | Central reorganizada, caderno competitivo compartilhado com convite ou código, prazo, classificação e medalha opcional. O formato personalizado contra IA usa a configuração de partida da Arena. |
| Intensivão | Concluído localmente | Seis etapas persistidas. Dificuldade e reforço dependem das respostas anteriores e da disponibilidade no banco. A duração é planejada. O resultado informa o tempo medido nos exercícios. |
| Histórico e caderno de erros | Parcial | Tentativas, marcação de domínio, anotações, favoritos, filtros, retomada e intervalos por reincidência. A versão antiga da correção e o tempo individual podem estar indisponíveis em registros anteriores. |
| Simulados | Parcial | Caderno livre, distribuição por assunto, montagem adaptativa, regra Cebraspe quando aplicável, comparativo e correção. O limite atual é 30 itens. Provas integrais maiores e critérios específicos de novos editais precisam de suporte adicional. |
| Banco e administração editorial | Parcial | Importação e extração de PDFs autorizados, gabaritos versionados, revisão, deduplicação e fontes. O banco local passou de 125 para 156 questões autorais, com 31 novas e comentários por alternativa. O catálogo tem 10 referências oficiais. A meta de milhares de itens e a licença para enunciados oficiais jogáveis seguem pendentes. |
| Comunidade, amigos e grupos | Concluído localmente | Fluxos anteriores preservados, com sala de foco de relógio comum, meta semanal ajustável e permissões por integrante e moderação. |
| Biblioteca, calendário e revisão de véspera | Concluído localmente | Referências permitidas, datas confirmadas ou estimadas, compromissos pessoais e revisão por prioridade. |
| Desempenho | Parcial | Intervalos de 7, 30 e 90 dias, agregados por disciplina, assunto e banca, sessões e tempos observados. Comparação com coortes de terceiros permanece pendente. |
| Docker, disponibilidade e produção | Pendente de homologação | Serviço local validado com SQLite. Este computador não expôs o executável Docker. PostgreSQL, Redis, SMTP e o provedor real de IA ainda exigem instalação e teste. |

## Persistência, segurança e desempenho

As migrações `017_study_workspace.sql`, `018_event_workspaces.sql` e `019_notice_details.sql` são aditivas. Guardam preferências, tentativas e tempo medido, agenda, domínio por questão, sessões do Intensivão, rascunhos de simulados, torneios, cadernos compartilhados, sala de foco e metadados do edital. O banco anterior foi copiado antes da aplicação das migrações.

Os servidores continuam controlando autorização, sessão, pontuação, relógio, recompensas e gabaritos. Desafios personalizados usam a mesma seleção congelada de questões para todos os participantes. No caderno compartilhado, a entrega fecha a edição, e a correção individual fica disponível após o prazo. Consultas privadas exigem identidade e titularidade. Listas têm limites e índices por usuário e data. Arquivos estáticos usam validação por ETag. O painel evita uma consulta de desempenho em cada troca de tela.

As rotas adicionadas estão no [contrato da API](API.md). O [README](README.md) descreve as variáveis de integração. `SEED_AUTHORIAL=true` permite instalar o banco autoral com a demonstração desativada. O ambiente de produção requer HTTPS, PostgreSQL, Redis e SMTP. Para o tutor, configure `TUTOR_API_URL`, `TUTOR_API_KEY` e `TUTOR_MODEL`.

## Conteúdo e identidade

Os novos itens são autorais, com situações hipotéticas quando aplicável. A expansão editorial acrescentou cobertura em engenharia, meio ambiente, saúde coletiva, educação, comunicação, gestão e tecnologia. O catálogo referencia as organizadoras sem republicar seus enunciados. [Cadernos do CPNU no MGI](https://www.gov.br/gestao/pt-br/concursonacional/caderno-de-provas/caderno-de-provas) · [Cadernos da CASAN no Instituto AOCP](https://link.institutoaocp.org.br/visualizar-prova-public/index.jsp?concurso=709) · [Gabaritos e resultados da FCC](https://www.concursosfcc.com.br/)

O atlas [public/aprovinho.webp](public/aprovinho.webp) tem aproximadamente 379 kB e preserva a transparência. Foi produzido com o gerador integrado de imagens e codificado como WebP. O mapa usa um percurso vetorial com 12 estações. Os avatares da Arena e a iconografia existente foram reaproveitados.

Prompt da arte do Aprovinho

> Create one sprite atlas, a 4-column by 3-row uniform grid of twelve cutout reaction poses of an original Brazilian education mascot. A small burrowing owl with ivory facial disks, deep aubergine and violet feathers, amber eyes, a golden beak and a gold-accented purple scout scarf. Use a premium 3D collectible style, a transparent background and consistent anatomy and lighting. The poses, in order, are curious greeting, happy, concentrating with a book, surprised, encouraging, doubtful, excited, celebratory, victorious with a trophy, disappointed, sleepy and sad. Keep each pose within its own cell. No text, grid lines, logos or existing franchise references.

## Verificação

- **Integração.** 19 testes aprovados com SQLite descartável e verificação de PDF habilitada com pypdf. A suíte exercitou autenticação, administração, WebSocket, proteção de dados privados, gabaritos, recompensas, grupos, Arena, as etapas do Intensivão, navegação do simulado e compartilhamento do caderno competitivo.
- **Navegador.** Verifiquei larguras de 390, 1024 e 1440 px. Alterei o tema sem recarregar, abri o painel do Aprovinho, salvei um objetivo, conferi os 12 marcos e a persistência do painel, respondi ao aquecimento do Intensivão, marquei e naveguei entre questões de um simulado, fiz a entrega, consultei o histórico, adicionei um compromisso e abri um caderno com código de convite. O console da sessão de teste não registrou erros nessas ações.
- **Execução.** A aplicação foi entregue no endereço local. O banco migrado respondeu com integridade válida, zero erros de chaves estrangeiras e zero impressões digitais duplicadas. Foram conferidos 156 itens em 20 disciplinas, 51 gabaritos detalhados e 10 referências externas. A carga autoral isolada também criou 156 itens com zero usuários de demonstração e zero grupos fictícios. A arte retornou HTTP 304 quando consultada com seu ETag. SMTP, tutor real, Docker com PostgreSQL/Redis e validação com tecnologias assistivas externas precisam de homologação própria.

## Próximas entregas recomendadas

1. Homologar a instalação externa com migrações em PostgreSQL, Redis, TLS, SMTP e tutor.
2. Ampliar o banco em lotes revisados, com metas de 500 e 1.000 itens publicados. Acompanhar por disciplina, dificuldade, fonte e permissão de uso.
3. Desenvolver suporte a provas maiores, critérios de pontuação por edital, OCR e avaliação de acessibilidade com tecnologias assistivas.
