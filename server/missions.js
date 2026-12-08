import { dayKey,dayOffset } from './progress.js';

const start = date=>Date.parse(date+'T00:00:00-03:00');
const oneDay=86400000;
const unique=(rows,field='question_id')=>new Set(rows.map(row=>row[field])).size;
const paths=[
  ['pf','Polícia Federal','policial',['Raciocínio Lógico','Informática','Língua Portuguesa']],
  ['tribunais','Tribunais','tribunais',['Língua Portuguesa','Direito Constitucional','Arquivologia']],
  ['receita','Receita Federal','fiscal',['Matemática','Estatística','Contabilidade Geral']],
  ['inss','INSS','administrativa',['Administração Pública','Língua Portuguesa','Ética no Serviço Público']],
  ['seguranca','Carreiras policiais','policial',['Raciocínio Lógico','Direito Constitucional','Informática']],
  ['administrativa','Carreira administrativa','administrativa',['Administração Geral','Gestão de Pessoas','Direito Administrativo']]
];
export const presets=[
  {id:'sprint5',title:'Cinco em sequência',category:'Rápido',mode:'exam',count:5,minutes:5},
  {id:'sprint10',title:'Dez contra o relógio',category:'Rápido',mode:'exam',count:10,minutes:5},
  {id:'perfeita',title:'Sequência perfeita',category:'Resistência',mode:'survival',count:5,minutes:8},
  {id:'maratona',title:'Maratona de 30 questões',category:'Resistência',mode:'exam',count:30,minutes:35},
  {id:'escalada',title:'Escalada de dificuldade',category:'Resistência',mode:'survival',count:15,minutes:15},
  {id:'resistencia',title:'Resistência cronometrada',category:'Resistência',mode:'survival',count:15,minutes:6},
  ...[
    ['pt','Maratona de Português','Língua Portuguesa'],['const','Batalha constitucional','Direito Constitucional'],
    ['log','Raciocínio em ação','Raciocínio Lógico'],['adm','Especial Administrativo','Direito Administrativo'],
    ['info','Circuito de Informática','Informática'],
    ['lei','Legislação específica','Legislação específica']
  ].map(([id,title,subject])=>({id,title,subject,category:'Conhecimento',mode:'exam',count:id==='pt'?10:5,minutes:id==='pt'?12:8})),
  {id:'geral',title:'Maratona de conhecimentos gerais',category:'Conhecimento',mode:'exam',count:10,minutes:12,
    subjects:['Administração Pública','Língua Portuguesa','Informática','Raciocínio Lógico']},
  {id:'banca',title:'Desafio Cebraspe',category:'Banca',mode:'board',board:'Cebraspe',count:5,minutes:8,penalty:true}
];
function currentEvent(date) {
  const weekday=new Date(date+'T12:00Z').getUTCDay();
  const from=dayOffset(date,-((weekday+6)%7));
  const themes=[
    ['Semana da Polícia Federal','Raciocínio Lógico'],['Desafio dos Tribunais','Língua Portuguesa'],
    ['Copa do Direito','Direito Constitucional'],['Maratona Fiscal','Matemática'],
    ['Olimpíada do Conhecimento','Estatística'],['Torneio Cebraspe','Direito Administrativo']
  ];
  const [title,subject]=themes[Math.floor(start(from)/(7*oneDay))%themes.length];
  return {title,subject,from,to:dayOffset(from,7)};
}
export async function questProgress(db,user) {
  const today=dayKey(Date.now());
  const weekday=new Date(today+'T12:00Z').getUTCDay();
  const week=dayOffset(today,-((weekday+6)%7));
  const month=today.slice(0,7)+'-01';
  const rows=await db.all(`SELECT a.question_id,a.correct,a.created_at,a.xp,q.subject,q.topic,q.difficulty,q.board,q.style_board
    FROM answers a JOIN questions q ON q.id=a.question_id WHERE a.user_id=? ORDER BY a.created_at DESC,a.id DESC`,user.id);
  const recent=rows.filter(row=>Number(row.created_at)>=start(week));
  const daily=recent.filter(row=>Number(row.created_at)>=start(today));
  const wrong=new Set(),fixed=[];
  for (const row of rows.slice().reverse()) {
    if (!row.correct) wrong.add(row.question_id);
    else if (wrong.has(row.question_id)) {fixed.push(row);wrong.delete(row.question_id);}
  }
  const exams=(await db.all("SELECT finish_at,board,mode,items,responses FROM assessments WHERE user_id=? AND finish_at IS NOT NULL",user.id))
    .filter(row=>JSON.parse(row.responses).filter(answer=>answer.selection!==null).length>=Math.ceil(JSON.parse(row.items).length/2));
  const wins=await db.all(`SELECT b.mode,b.finished_at,b.items,
    (SELECT COUNT(*) FROM battle_rounds r WHERE r.battle_id=b.id AND r.user_id=p.user_id AND r.correct=1) AS correct
    FROM battle_players p JOIN battles b ON b.id=p.battle_id
    WHERE p.user_id=? AND p.place=1 AND p.tied=0 AND p.score>0 AND b.finished_at IS NOT NULL AND b.finish_reason=''`,user.id);
  const pt=[...new Map(rows.filter(row=>row.subject==='Língua Portuguesa').map(row=>[row.question_id,row])).values()].slice(0,25);
  const topics=await db.all('SELECT subject,topic FROM review_marks WHERE user_id=? AND reviewed_at>=?',user.id,start(week));
  const days=new Set(rows.map(row=>dayKey(Number(row.created_at))));
  let streak=0;
  const initial=days.has(today)?0:-1;
  while (days.has(dayOffset(today,initial-streak))) streak+=1;
  let run=0,best=0;
  const seen=new Set();
  for (const row of rows.slice().reverse()) {
    if (!row.correct) {seen.clear();run=0;continue;}
    if (!seen.has(row.question_id)) {seen.add(row.question_id);run+=1;}
    best=Math.max(best,run);
  }
  const m=(code,title,description,count,goal,xp,coins,category,period)=>({code,title,description,count,goal,xp,coins,category,period});
  const missions=[
    m('daily-20','Vinte hoje','Resolva 20 questões diferentes hoje.',unique(daily),20,25,10,'Diária',today),
    m('daily-two','Duas frentes','Acerte questões de duas disciplinas diferentes hoje.',unique(daily.filter(r=>r.correct),'subject'),2,12,6,'Diária',today),
    m('daily-bot','Vitória de treino','Vença uma partida contra IA acertando pelo menos 60% hoje.',
      wins.filter(r=>r.mode==='bot'&&Number(r.finished_at)>=start(today)&&Number(r.correct)>=Math.ceil(JSON.parse(r.items).length*.6)).length,1,14,6,'Diária',today),
    m('weekly-exam','Simulado da semana','Conclua nesta semana um simulado com pelo menos metade das questões respondidas.',
      exams.filter(r=>r.mode==='exam'&&Number(r.finish_at)>=start(week)).length,1,22,10,'Semanal',week),
    m('weekly-review','Volta aos erros','Corrija cinco questões diferentes que você já errou.',unique(fixed.filter(r=>Number(r.created_at)>=start(week))),5,26,12,'Semanal',week),
    m('weekly-mark','Revisão anotada','Marque dois assuntos como revisados nesta semana.',topics.length,2,18,8,'Semanal',week),
    m('monthly-law','Jurista em formação','Acerte 15 questões distintas de Direito no mês.',unique(rows.filter(r=>r.correct&&r.subject.startsWith('Direito')&&Number(r.created_at)>=start(month))),15,40,16,'Mensal',month),
    m('first-10','Primeiros passos','Resolva dez questões diferentes.',unique(rows),10,20,10,'Permanente','lifetime'),
    m('hundred','Máquina de questões','Resolva cem questões diferentes.',unique(rows),100,65,30,'Permanente','lifetime'),
    m('streak-five','Disciplina de ferro','Estude em cinco dias consecutivos.',streak,5,35,18,'Permanente','lifetime'),
    m('grammar','Mestre da gramática','Tenha 85% em Português em pelo menos dez primeiras tentativas.',pt.length>=10?Math.round(100*pt.filter(r=>r.correct).length/pt.length):0,85,38,18,'Permanente','lifetime'),
    m('three-tests','Estrategista','Conclua três simulados com pelo menos metade das questões respondidas.',exams.filter(r=>r.mode==='exam').length,3,32,15,'Permanente','lifetime'),
    m('bank-trio','Poliglota das bancas','Faça treino por três organizadoras diferentes.',unique(exams.filter(r=>r.mode==='board'&&r.board),'board'),3,32,15,'Permanente','lifetime')
  ];
  if (best>=10) missions.push(m('secret-perfect','Imbatível','Acerte dez questões distintas consecutivas.',best,10,30,15,'Secreta','lifetime'));
  const event=currentEvent(today);
  missions.push(m('event-week',event.title,'Acerte cinco questões diferentes de '+event.subject+' no evento.',
    unique(recent.filter(r=>r.subject===event.subject&&r.correct)),5,30,12,'Evento',event.from));
  const campaigns=paths.map(([id,title,career,subjects])=>{
    const relevant=rows.filter(row=>subjects.includes(row.subject));
    const stages=[
      m('path-'+id+'-base','Construir a base','Acerte cinco questões diferentes desta trilha.',unique(relevant.filter(r=>r.correct)),5,20,8,'Campanha','lifetime'),
      m('path-'+id+'-apply','Aplicar o conteúdo','Acerte oito questões médias ou difíceis diferentes.',
        unique(relevant.filter(r=>r.correct&&r.difficulty!=='Fácil')),8,34,14,'Campanha','lifetime'),
      m('path-'+id+'-review','Revisar e consolidar','Corrija três questões diferentes já erradas nesta trilha.',
        unique(fixed.filter(r=>subjects.includes(r.subject))),3,26,11,'Campanha','lifetime')
    ];
    return {id,title,career,subjects,stages};
  });
  return {missions,campaigns,event};
}
export function mountChallenges({route,db,check,requireUser,startAssessment}) {
  async function list(user){
    const rows=await db.all(`SELECT subject,board,style_board,kind,COUNT(*) AS n FROM questions WHERE status='published'
      AND key_state NOT IN ('annulled','preliminary') GROUP BY subject,board,style_board,kind`);
    const total=rows.reduce((sum,row)=>sum+Number(row.n),0);
    const day=dayKey(Date.now());
    const subjects=[...new Set(rows.map(row=>row.subject))].sort().filter(subject=>
      rows.filter(row=>row.subject===subject).reduce((sum,row)=>sum+Number(row.n),0)>=5);
    const surprise=subjects.length?subjects[Math.floor(start(day)/oneDay)%subjects.length]:'';
    const career=user?.career ? await db.one('SELECT subjects FROM careers WHERE id=?',user.career):null;
    const personalized=career ? [{id:'foco-carreira',title:'Desafio da sua carreira',category:'Conhecimento',mode:'exam',count:5,minutes:8,
      subjects:JSON.parse(career.subjects)}] : [];
    return [...presets,...personalized,{id:'surpresa',title:'Surpresa do dia',subject:surprise,category:'Rápido',mode:'exam',count:5,minutes:7}]
      .map(item=>({...item,available:!item.subject&&!item.subjects&&!item.board?total:rows.filter(row=>(!item.subject||row.subject===item.subject)&&
        (!item.subjects||item.subjects.includes(row.subject))&&
        (!item.board||row.kind==='boolean'&&(row.board===item.board||row.style_board===item.board))).reduce((sum,row)=>sum+Number(row.n),0)}));
  }
  route('GET','/api/challenge-play',async({user})=>({presets:await list(user)}));
  route('POST','/api/challenge-play/:id',async({user,params})=>{
    requireUser(user);
    const preset=(await list(user)).find(item=>item.id===params.id);
    check(preset && preset.available>=preset.count,'Ainda não há questões suficientes para esta atividade.');
    return startAssessment({user,body:preset,activity:preset.title});
  });
  route('GET','/api/campaigns',async({user})=>{
    requireUser(user);
    const {campaigns,event}=await questProgress(db,user);
    const claims=await db.all("SELECT code FROM challenge_claims WHERE user_id=? AND period='lifetime'",user.id);
    const leaders=await db.all(`SELECT u.name,COUNT(DISTINCT a.question_id) AS score FROM answers a
      JOIN users u ON u.id=a.user_id JOIN questions q ON q.id=a.question_id WHERE q.subject=? AND a.correct=1
      AND a.created_at >= ? AND a.created_at < ? AND u.demo=? AND u.ranking_visible=1 AND u.suspended=0
      GROUP BY u.id,u.name ORDER BY score DESC,u.name LIMIT 15`,event.subject,start(event.from),start(event.to),user.demo);
    return {campaigns:campaigns.map(path=>({...path,stages:path.stages.map((stage,index)=>({...stage,
      claimed:claims.some(claim=>claim.code===stage.code),locked:index>0&&!claims.some(claim=>claim.code===path.stages[index-1].code)}))})),event,leaders};
  });
}
