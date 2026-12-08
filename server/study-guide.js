const DAY=86400000;
export async function studyEvidence(db,user) {
  if (!user) return {subjects:[],topics:[],meanSeconds:null,total:0,target:null,priority:null};
  const now=Date.now();
  const rows=await db.all(`SELECT a.question_id,a.correct,a.created_at,q.subject,q.topic,q.difficulty FROM answers a
    JOIN questions q ON q.id=a.question_id WHERE a.user_id=? AND a.created_at>=? ORDER BY a.created_at DESC,a.id DESC LIMIT 500`,user.id,now-120*DAY);
  const grouped=new Map(),subjects=new Map();
  function add(map,key,row,age) {
    const group=map.get(key) ?? {subject:row.subject,topic:row.topic,samples:0,weight:0,correct:0,errors:0};
    const weight=({'Fácil':1,'Média':1.25,'Difícil':1.55}[row.difficulty] ?? 1)/(1+age/28);
    group.samples+=1;group.weight+=weight;group.correct+=weight*row.correct;group.errors+=1-row.correct;
    map.set(key,group);
  }
  const seen=new Set();
  for (const row of rows) {
    if (seen.has(row.question_id)) continue;
    seen.add(row.question_id);
    const age=(now-Number(row.created_at))/DAY;
    add(grouped,row.subject+'|'+row.topic,row,age);
    add(subjects,row.subject,{...row,topic:''},age);
  }
  const rate=entries=>[...entries.values()].map(group=>({...group,
    mastery:group.samples>=5 ? Math.round(100*(group.correct+1.5)/(group.weight+3)) : null,
    priority:group.errors ? (group.weight-group.correct)*Math.min(1,group.samples/5) : 0
  })).sort((a,b)=>b.priority-a.priority || b.samples-a.samples);
  const tests=await db.all(`SELECT responses FROM assessments WHERE user_id=? AND finish_at IS NOT NULL ORDER BY finish_at DESC LIMIT 8`,user.id);
  const responseTimes=tests.flatMap(test=>JSON.parse(test.responses)
    .filter(item=>item.selection!==null && item.ms>0).map(item=> Math.min(120000,item.ms)));
  const goal=await db.one(`SELECT g.title,g.hours,g.contest,g.notice_id,g.exam_date FROM goals g JOIN primary_goals p ON p.goal_id=g.id WHERE p.user_id=?`,user.id);
  const topics=rate(grouped);
  const priority=topics.find(row=>row.errors>=2) ?? rate(subjects).find(row=>row.errors>=2) ?? null;
  return {subjects:rate(subjects).slice(0,8),topics:topics.slice(0,10),total:rows.length,
    meanSeconds:responseTimes.length?Math.round(responseTimes.reduce((sum,value)=>sum+value,0)/responseTimes.length/1000):null,
    target:goal?{title:goal.title,minutes:goal.hours,contest:goal.contest,notice:goal.notice_id,examDate:goal.exam_date}:null,priority};
}
export function mountStudyGuide({route,db,check,requireUser}) {
  route('GET','/api/study-guide',async ({user,url})=>{
    const minutes=Number(url.searchParams.get('minutes') ?? 20);
    check([5,10,20,40].includes(minutes),'Escolha 5, 10, 20 ou 40 minutos.');
    const data=await studyEvidence(db,user);
    const p=data.priority;
    const query=p ? new URLSearchParams({subject:p.subject,...(p.topic?{topic:p.topic}:{})}) : null;
    const plan=[
      p ? {label:'Revisar '+(p.topic || p.subject),reason:p.samples+' questões distintas recentes, '+p.errors+' com erro na última resposta. '+
        (p.mastery===null?'Ainda há pouca evidência para estimar domínio.':'A estimativa pesa dificuldade e recência.'),
        route:minutes<=5?'caderno':'treino?'+query}
        : {label:'Mapear um ponto de partida',reason:'Uma sessão curta gera evidências para orientar a próxima revisão.',route:'treino'},
      {label:minutes>=20?'Treinar em modo simulado':'Fazer um treino curto',reason:minutes>=20?'Pratique distribuição de tempo e revise ao final.':'Resolva uma rodada de cinco questões.',
        route:minutes>=20?'simulados':'central-desafios'},
      {label:data.target?'Retomar '+data.target.title:'Treinar contra um adversário',reason:data.target?'Sua jornada e suas metas estão no Caminho até a Posse.':'Escolha um ritmo de resposta e compare seu resultado.',
        route:data.target?'caminho':'treino-ia'}
    ];
    return {...data,minutes,plan};
  });
  route('GET','/api/study-guide/hint/:id',async ({params})=>{
    const question=await db.one("SELECT subject,topic,kind FROM questions WHERE id=? AND status='published'",params.id);
    check(question,'Questão não encontrada.',404);
    const subject=question.subject;
    const strategy=subject.startsWith('Direito')?'Separe o que a questão pede da regra geral e procure condições, prazos e exceções no enunciado.':
      /matemática|estatística|lógico|contabilidade/i.test(subject)?'Anote os dados e a unidade pedida. Faça uma estimativa antes de comparar os valores das alternativas.':
      subject==='Língua Portuguesa'?'Volte ao trecho que sustenta a resposta e separe o sentido literal das inferências.':
      'Identifique a tarefa principal da pergunta. Compare cada alternativa com o conceito, uma de cada vez.';
    return {subject,topic:question.topic,strategy:question.kind==='boolean'?strategy+' Julgue a afirmativa inteira.':strategy};
  });
}
