const stages = [
  ['Ponto de partida','Cadastrar um objetivo e o tempo disponível'],
  ['Reconhecimento','Responder a cinco questões distintas do objetivo'],
  ['Preparação','Completar as primeiras atividades do plano'],
  ['Construção da base','Responder a quinze questões distintas'],
  ['Consolidação','Fazer cinco novas tentativas em questões já estudadas'],
  ['Intensificação','Alcançar 80% em uma disciplina com pelo menos cinco questões'],
  ['Simulados','Alcançar 70% em um simulado compatível'],
  ['Reta final','Resolver 25 questões e obter 80% em simulado'],
  ['Prova','Registrar a realização da prova',true],
  ['Resultado','Registrar a aprovação',true],
  ['Nomeação','Registrar a nomeação',true],
  ['Posse','Registrar a posse',true]
];

export function journeyMilestones(completed=[]) {
  const current=stages.findIndex((_,index)=>!completed[index]);
  return stages.map(([name,criterion,external=false],index)=>({
    name,criterion,external,complete:Boolean(completed[index]),current:index===current
  }));
}

export function journeyPreview() {
  return {title:'Sua jornada até a posse',milestones:journeyMilestones()};
}
