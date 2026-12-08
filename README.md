# APROVADOS 2.4 · Lemos Code

**Estude. Compita. Evolua. Aprove.**

Plataforma de preparação para concursos públicos brasileiros. A versão 2.4 reúne temas claro e escuro, o Aprovinho, a Jornada até a Posse, o Intensivão, simulados com navegação livre e histórico persistente. A Arena tem 14 formatos de treino contra IA, torneio individual, desafios personalizados e salas de estudo de grupo. Consulte o [relatório de auditoria e entrega](RELATORIO-2.4.md).

O [relatório da expansão social](RELATORIO-SOCIAL.md) documenta salas de 2 a 6 jogadores, amigos, privacidade, grupos, desafios, a central de atividades, temporadas e a oficina do Nimbo. O [relatório 2.0](RELATORIO-2.0.md) reúne a cobertura e as fontes do banco de questões.

## Executar no computador

Requer Node.js 24 ou superior. Dentro da pasta do projeto:

```powershell
node --env-file-if-exists=.env server/index.js
```

Abra [localhost:3000](http://localhost:3000). Use **Jogar agora** para começar. Na primeira ação que grava dados, o ambiente de demonstração cria uma sessão de visitante. Para uma conta própria, use **Entrar → Criar conta**.

O modo local usa SQLite em `.data/aprovados.sqlite` e limita solicitações por processo. Para mudar opções, copie `.env.example` para `.env`. Com SMTP desconfigurado em desenvolvimento, a confirmação e a recuperação geram arquivos de e-mail em `.data/outbox/`. Abra o link contido no arquivo correspondente. Trate essa pasta como privada, pois ela contém links de uso único.

## Executar com Docker Compose

Requer Docker com Docker Compose e acesso aos registros de imagens e pacotes.

1. Copie `.env.example` para `.env`.
2. Defina `POSTGRES_PASSWORD` com uma senha longa alfanumérica. A aplicação usa o valor na URL de conexão.
3. Execute `docker compose up --build -d`.
4. Abra [localhost:3000](http://localhost:3000). O comando `docker compose logs -f app` exibe a inicialização.

O Compose sobe um serviço web Node.js, PostgreSQL 17 e Redis 7. O PostgreSQL guarda os dados da aplicação. O Redis controla o limite de solicitações de escrita. As migrações SQL e a carga inicial são aplicadas na partida, com controle de versão no banco. Os dados do PostgreSQL e a caixa de saída de desenvolvimento ficam em volumes do Compose. Use `docker compose down` para parar os serviços.

Se alterar `PORT`, ajuste `APP_ORIGIN` para a URL que o navegador usa, incluindo a porta externa. O serviço do Compose publica a porta apenas na interface local. Para uma instalação com HTTPS público, coloque um proxy reverso TLS à frente do serviço. O modo `APP_MODE=production` exige URL pública HTTPS, PostgreSQL, Redis, SMTP e `SEED_DEMO=false`.

### E-mail e demonstração

- `SMTP_URL` configura a entrega por um servidor SMTP compatível. `MAIL_FROM` define o remetente aceito pelo provedor.
- `SEED_DEMO=true` carrega 156 questões autorais em 20 disciplinas, quatro jogadores fictícios e três grupos de demonstração. O catálogo tem 277 trilhas de preparação em sete carreiras.
- As trilhas indicam a data de revisão do catálogo. Consulte o órgão responsável para editais, datas, vagas e equivalência de cargos.
- Para produção, inicie com um banco novo e `SEED_DEMO=false`. Configure `SEED_AUTHORIAL=true` para carregar o banco autoral sem usuários ou grupos fictícios. Um banco de desenvolvimento já semeado conserva seus registros.

### PDF e Professor IA

- O Raio-X aceita PDF com texto selecionável, conteúdo colado ou trilha do catálogo. O conteúdo identificado é editável antes de salvar. PDFs digitalizados requerem texto extraído por OCR externo.
- O Compose instala Poppler. Fora do Docker, instale `pdftotext` e assegure sua presença no PATH, configure `PDF_TEXT_BIN` com o caminho do executável, ou configure `PDF_PYTHON` com o caminho de um Python que tenha `pypdf`.
- O tutor e a geração de rascunhos usam um endpoint compatível com Chat Completions. Configure `TUTOR_API_URL` com o endpoint HTTPS completo, `TUTOR_API_KEY` com a credencial e `TUTOR_MODEL` com o modelo. O endpoint recebe a pergunta, o histórico recente da conversa e o contexto editorial selecionado. O estudante pode autorizar o envio de indicadores agregados de estudo. Dúvidas normativas exigem questão com fonte e referência revisadas. O Aprovinho oferece planos e dicas locais enquanto o tutor está desconfigurado.

### Conta de administração

Defina `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_USERNAME` e `ADMIN_PASSWORD` no ambiente. Escolha uma senha com no mínimo 14 caracteres e um usuário com 3 a 24 caracteres entre letras minúsculas, números, hífen e sublinhado. Na próxima inicialização, entre com essas credenciais e abra **Perfil → Administração**, ou acesse `/#/admin`. O sistema cria a conta uma vez e recusa um endereço já associado a outro perfil. Retire as quatro variáveis após a criação. A recuperação pelo e-mail cadastrado permite trocar a senha.

O painel permite criar, editar, publicar e arquivar questões, importar e exportar lotes e encerrar denúncias. Administradores podem gerenciar usuários e concursos. Editores atuam no banco de questões, e moderadores tratam denúncias do feed. Na importação, cole um array JSON com até 25 itens. O sistema valida todo o lote e mantém cada item como rascunho até a revisão. Na extração de um PDF autorizado, informe o gabarito definitivo, confira a leitura e complete os comentários antes de importar.

```json
[
  {
    "prompt": "Qual é o dobro de sete?",
    "alternatives": ["Doze", "Quatorze", "Dezessete"],
    "solution": 1,
    "explanation": "O dobro de sete é 7 × 2 = 14.",
    "subject": "Matemática",
    "topic": "Operações",
    "kind": "multiple",
    "difficulty": "Fácil",
    "origin": "authorial",
    "source": "Equipe editorial"
  }
]
```

`solution` começa em zero. Para `kind: "boolean"`, o servidor define “Certo” e “Errado”. A origem aceita `authorial`, `official` e `ai`. Para publicar uma questão oficial, registre `sourceUrl` e `license` e confirme que a republicação é autorizada. O formato aceita `subtopic`, `board`, `contest`, `year`, `reference` e `styleBoard`.

## Testes

```powershell
node --test
```

Os 22 testes de integração usam SQLite descartável e portas temporárias. Cobrem autenticação, área editorial, roleta, os 14 formatos contra IA, as atividades da central de desafios, grupos, recompensas, gabaritos, histórico, preferências, simulados, Intensivão e a jornada antes e depois do primeiro objetivo. Para incluir as verificações de PDF, exporte `TEST_PDF_PYTHON` com o caminho do Python que tem `pypdf`. O provedor de IA de teste é local e descartável.

A interface foi conferida em desktop, tablet e celular. A execução integrada PostgreSQL/Redis, a entrega SMTP e o provedor real de IA precisam ser verificados no ambiente de destino.

## Arquitetura

- `public/` contém a interface responsiva em HTML e JavaScript modular. A interface consome a API HTTP no mesmo domínio.
- `server/index.js` configura a aplicação HTTP, a política de conteúdo e a entrega dos arquivos estáticos.
- `server/api.js` contém rotas REST e a integração entre autenticação, perfil, catálogo, treino e administração.
- `server/db.js` conecta SQLite ou PostgreSQL e executa as migrações em `server/migrations/`.
- `server/security.js` contém o hash scrypt, os serviços de e-mail e o limite de solicitações. As sessões usam cookies HttpOnly e armazenam no banco apenas o hash do token.
- `server/progress.js` transforma respostas persistidas em indicadores, medalhas e sequência de estudos. O primeiro acerto de cada questão concede 15 XP. O dia de estudo segue o horário de São Paulo.
- `server/assessments.js`, `battles.js`, `arena.js` e `competition.js` controlam sessões, partidas e recompensas. O WebSocket avisa o cliente quando há mudança de partida, e o cliente consulta o estado persistido.
- `server/studies.js` e `documents.js` implementam editais, objetivos, revisão, anotações e extração assistida. `server/content.js` e `editorial.js` mantêm fontes, taxonomia, dados de referência e a carga autoral.
- `server/community.js` e `tutor.js` integram comunidade, permissões, auditoria e provedor de IA.
- `server/opponents.js`, `missions.js`, `answer-keys.js` e `study-guide.js` implementam adversários, missões, revisões de gabaritos e recomendações de estudo.
- `test/foundation.test.js` contém os testes de integração.

A arquitetura foi escolhida para executar o produto no computador desde o primeiro dia com as ferramentas disponíveis. O cliente web usa módulos nativos, e o backend usa Node.js com uma API independente, que também pode ser consumida por outros clientes. Consulte o [contrato da API](API.md) e o [acompanhamento das fases](FASES.md).

## Identidade visual

O símbolo original de APROVADOS está em [public/mark.svg](public/mark.svg). A arte do painel está em [public/hero.png](public/hero.png), criada com a ferramenta integrada de geração de imagens.

<details>
<summary>Prompt da arte</summary>

Wide 3:1 gaming dashboard hero art for a Brazilian study platform. A dramatic three-dimensional polished gold trophy with luminous golden star recessed into its angular faceted body, sculptural handles, dark violet stone pedestal; dramatic purple spotlight and violet particles and small floating gold stars. Trophy occupies right third, whole silhouette visible, all left half empty near-solid deep royal purple #3c1a92 for web copy. Sophisticated esport game achievement collectible, high-end product render, sharp silky metal. Deep violet background fills edges. No letters, words, UI, or watermark.

</details>
