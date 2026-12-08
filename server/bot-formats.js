export const botFormats={
  duelo:{label:'Duelo configurável'},
  rapida:{label:'Partida rápida',count:3,seconds:12},
  roleta:{label:'Roleta de categorias',require:'mixed'},
  disciplina:{label:'Desafio de disciplina',require:'subject'},
  banca:{label:'Desafio por banca',require:'board'},
  concurso:{label:'Desafio por concurso',require:'contest'},
  sobrevivencia:{label:'Sobrevivência',count:10,rules:'elimination'},
  maratona:{label:'Maratona',count:30,seconds:35},
  escalada:{label:'Escalada de dificuldade',count:9,rules:'progressive'},
  cronometro:{label:'Contra o relógio',count:10,seconds:8},
  precisao:{label:'Precisão',rules:'accuracy'},
  perfeita:{label:'Sequência perfeita',count:5,rules:'perfect'},
  simulado:{label:'Simulado competitivo',count:20,seconds:60,rules:'accuracy'},
  personalizada:{label:'Desafio personalizado'}
};
