const lp='Língua Portuguesa';
const math=['Matemática','Raciocínio Lógico'];
const constitutional='Direito Constitucional';
const administration=['Direito Administrativo','Administração Pública'];
const tech=['Informática','Tecnologia da Informação'];
const laws=['Legislação específica','Direito Penal','Direito Processual Penal','Direito Civil','Direito Processual Civil','Direito do Trabalho','Direito Processual do Trabalho'];

const stage=(id,title,subjects,topics=[],kind='practice')=>({id,title,subjects:[subjects??[]].flat(),topics,kind});
const topicStages=(subject,entries)=>entries.map(([id,title,...topics])=>stage(id,title,subject,topics.length?topics:[title]));
const boss=(title,subjects)=>stage('chefe',title,subjects,[],'boss');
export const adventureWorlds=[
  {id:'vila',name:'Vila dos Primeiros Passos',short:'Primeiros Passos',landmark:'Escola do Horizonte',scene:'vila',tone:'clover',boss:'Sentinela da Sabedoria',guide:'Aprenda a jogar e experimente seu primeiro desafio antes de atravessar a floresta.',stages:[
    stage('questao','Primeira Questão',null,[],'intro'),stage('aprendiz','Aprendiz do Conhecimento',null),
    stage('memoria','Desafio da Memória',null,[],'review'),stage('portugues','Português em Ação',lp),
    stage('conquista','Primeira Conquista',null,[],'speed'),boss('O Portão da Sabedoria',null)]},
  {id:'floresta',name:'Floresta da Língua Portuguesa',short:'Floresta das Palavras',landmark:'Biblioteca dos Cedros',scene:'floresta',tone:'fern',boss:'Guardião da Gramática',guide:'Siga o rio entre as árvores. A biblioteca esconde uma passagem.',stages:[
    ...topicStages(lp,[['ortografia','Ortografia'],['acentuacao','Acentuação'],['classes','Classes Gramaticais','Classes de palavras'],['sintaxe','Sintaxe','Paralelismo','Voz verbal'],['concordancia','Concordância','Concordância','Concordância nominal'],['regencia','Regência','Regência','Crase'],['pontuacao','Pontuação'],['interpretacao','Interpretação de Texto','Interpretação','Coesão','Referência','Semântica']]),boss('Desafio do Guardião das Palavras',lp)]},
  {id:'montanhas',name:'Montanhas do Raciocínio',short:'Montanhas do Raciocínio',landmark:'Torre do Conhecimento',scene:'montanhas',tone:'ice',boss:'Mestre da Lógica',guide:'As trilhas nevadas sobem até o observatório do Mestre da Lógica.',stages:[
    ...topicStages(math,[['basica','Matemática Básica','Geometria','Frações','Equações','Divisibilidade'],['porcentagem','Porcentagem'],['razao','Razão e Proporção','Razões','Proporcionalidade','Escala'],['logica','Lógica','Proposições','Condicionais','Argumentos','Conjuntos'],['sequencias','Sequências'],['combinatoria','Análise Combinatória','Contagem','Princípio das gavetas'],['probabilidade','Probabilidade']]),boss('Desafio da Montanha Suprema',math)]},
  {id:'constituicao',name:'Reino da Constituição',short:'Reino da Constituição',landmark:'Tribunal de Mármore',scene:'constituicao',tone:'violet',boss:'Juiz Constitucional',guide:'Explore o palácio, enfrente as questões do tribunal e conheça os poderes do Estado.',stages:[
    ...topicStages(constitutional,[['principios','Princípios Fundamentais'],['direitos','Direitos e Garantias','Direitos políticos','Direitos e garantias fundamentais'],['estado','Organização do Estado'],['administracao','Administração Pública'],['legislativo','Poder Legislativo'],['executivo','Poder Executivo'],['judiciario','Poder Judiciário'],['controle','Controle de Constitucionalidade']]),boss('O Tribunal Supremo',constitutional)]},
  {id:'cidade',name:'Cidade da Administração',short:'Cidade da Administração',landmark:'Prefeitura dos Arcos',scene:'cidade',tone:'bronze',boss:'Senhor da Administração',guide:'Atravesse o rio cívico e visite os edifícios que guardam os desafios da administração.',stages:[
    ...topicStages(administration,[['atos','Atos Administrativos'],['poderes','Poderes Administrativos'],['organizacao','Organização Administrativa','Organização Administrativa','Gestão de processos','Planejamento'],['licitacoes','Licitações','Licitações','Licitações e contratos'],['contratos','Contratos','Contratos administrativos','Licitações e contratos'],['servidores','Servidores Públicos'],['responsabilidade','Responsabilidade Civil do Estado']]),boss('Desafio da Gestão Pública',administration)]},
  {id:'deserto',name:'Deserto da Tecnologia',short:'Deserto da Tecnologia',landmark:'Núcleo Digital',scene:'deserto',tone:'sand',boss:'Guardião da Tecnologia',guide:'Siga os cabos luminosos e alcance o laboratório que mantém o portal ativo.',stages:[
    ...topicStages(tech,[['basica','Informática Básica','Planilhas','Arquivos','Navegação'],['sistemas','Sistemas Operacionais','Sistemas Operacionais','Armazenamento'],['redes','Redes'],['seguranca','Segurança da Informação','Segurança da Informação','Cópias de segurança'],['dados','Banco de Dados','Banco de dados','Bancos de dados'],['programacao','Programação','Programação','Engenharia de software'],['ia','Inteligência Artificial']]),boss('Desafio do Núcleo Digital',tech)]},
  {id:'ilhas',name:'Arquipélago das Leis',short:'Arquipélago das Leis',landmark:'Farol dos Códigos',scene:'ilhas',tone:'reef',boss:'Guardião dos Códigos',guide:'Cada farol aponta para uma matéria jurídica. O seu edital dá prioridade às ilhas que você precisa estudar.',stages:[
    ...laws.map((name,index)=>stage('lei-'+index,name,name)),boss('Travessia das Leis',laws)]},
  {id:'fortaleza',name:'Fortaleza dos Conhecimentos Específicos',short:'Fortaleza dos Específicos',landmark:'Salão do Edital',scene:'fortaleza',tone:'ember',boss:'Guardião do Edital',guide:'As salas desta fortaleza são organizadas conforme o seu cargo e o conteúdo do edital.',stages:[
    stage('especificos','Conhecimentos Específicos','Conhecimentos específicos'),boss('O Guardião do Edital','Conhecimentos específicos')]},
  {id:'planicie',name:'Planície dos Simulados',short:'Planície dos Simulados',landmark:'Grande Arena',scene:'planicie',tone:'gold',boss:'Campeão dos Simulados',guide:'Aqui começam as provas longas, as corridas contra o relógio e a arena de sobrevivência.',stages:[
    stage('ritmo','Prova Cronometrada',null,[],'speed'),stage('precisao','Desafio de Precisão',null,[],'precision'),
    stage('sobrevivencia','Arena de Sobrevivência',null,[],'survival'),stage('maratona','Maratona de Questões',null,[],'marathon'),
    stage('simulado','Simulado Completo',null,[],'exam'),
    {...stage('duelo-ia','Duelo com Luma',lp,[],'rival'),extra:true},boss('A Grande Arena',null)]},
  {id:'castelo',name:'Castelo da Aprovação',short:'Castelo da Aprovação',landmark:'POSSE',scene:'castelo',tone:'royal',boss:'Examinador Supremo',guide:'O castelo representa o destino da preparação. Prova, aprovação, nomeação e posse são registradas na sua jornada.',stages:[
    stage('estrategia','Estratégia Final',null,[],'review'),stage('intensivao','Intensivão da Reta Final',null,[],'intensive'),
    stage('prova','Prova da Coroa',null,[],'exam'),boss('Examinador Supremo',null)]},
  {id:'biblioteca',name:'Biblioteca Proibida',short:'Biblioteca Proibida',landmark:'Arquivo Submerso',scene:'biblioteca',tone:'fern',secret:{from:'floresta',stars:3},boss:'Bibliotecário das Sombras',guide:'Os livros encontrados na floresta abriram o arquivo antigo.',stages:[
    stage('revisao','Páginas Perdidas',lp,[],'review'),stage('perfeita','A Página Perfeita',lp,[],'precision'),boss('Bibliotecário das Sombras',lp)]},
  {id:'templo',name:'Templo dos Mestres',short:'Templo dos Mestres',landmark:'Pórtico dos Enigmas',scene:'templo',tone:'ice',secret:{from:'montanhas',stars:6},boss:'Mestre dos Enigmas',guide:'A neve esconde uma coleção de enigmas e provas de precisão.',stages:[
    stage('enigma','Enigma do Gelo',math,[],'precision'),stage('tempo','Relógio do Templo',math,[],'speed'),boss('Mestre dos Enigmas',math)]},
  {id:'bancas',name:'Ilha das Bancas',short:'Ilha das Bancas',landmark:'Cais das Organizadoras',scene:'bancas',tone:'reef',secret:{from:'ilhas',stars:9},boss:'Almirante das Bancas',guide:'Cada ancoradouro tem o estilo de uma organizadora diferente.',stages:[
    ...['Cebraspe','FGV','FCC','Vunesp','Cesgranrio'].map(board=>({...stage(board.toLowerCase(),board,null,[],'board'),board})),boss('Almirante das Bancas',null)]},
  {id:'lendarios',name:'Torre dos Lendários',short:'Torre dos Lendários',landmark:'Farol da Coroa',scene:'torre',tone:'royal',secret:{from:'castelo',stars:15},boss:'Sentinela Lendária',guide:'Somente exploradores experientes encontram a última torre.',stages:[
    stage('resistencia','Ascensão Lendária',null,[],'survival'),stage('prova','Prova dos Lendários',null,[],'exam'),boss('Sentinela Lendária',null)]}
];
export const adventureKinds={
  intro:{label:'Questão de estreia',count:1,minutes:6,pass:100,xp:25,coins:2},
  practice:{label:'Treino por assunto',count:3,minutes:8,pass:67,xp:30,coins:3},
  review:{label:'Revisão',count:3,minutes:8,pass:67,xp:35,coins:4},
  speed:{label:'Contrarrelógio',count:4,minutes:2,pass:75,xp:45,coins:5},
  precision:{label:'Precisão',count:4,minutes:8,pass:100,xp:50,coins:6},
  survival:{label:'Sobrevivência',count:5,minutes:8,pass:60,xp:50,coins:6,mode:'survival'},
  board:{label:'Prova de banca',count:5,minutes:8,pass:60,xp:50,coins:6,mode:'board'},
  marathon:{label:'Maratona',count:10,minutes:15,pass:70,xp:65,coins:7},
  exam:{label:'Simulado',count:12,minutes:20,pass:75,xp:75,coins:8,navigator:true},
  rival:{label:'Desafio contra IA',count:5,minutes:3,pass:60,xp:65,coins:7,special:'battle'},
  intensive:{label:'Intensivão',count:14,minutes:20,pass:70,xp:90,coins:10,special:'intensive'},
  boss:{label:'Guardião',count:6,minutes:10,pass:67,xp:100,coins:10}
};
export const adventureEvents=[
  ['2026-12-07','Semana da Língua Portuguesa','floresta'],['2026-12-21','Festival da Matemática','montanhas'],
  ['2027-01-04','Copa dos Tribunais','constituicao'],['2027-01-18','Desafio Fiscal','cidade'],
  ['2027-02-01','Jornada Policial','ilhas'],['2027-02-15','Maratona das Bancas','bancas']
];
