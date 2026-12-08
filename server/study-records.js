import { randomUUID } from 'node:crypto';
import { dayKey,dayOffset } from './progress.js';

const day=86400000;
const limit=25;
const dateStart=value=>Date.parse(value+'T00:00:00-03:00');
const validDate=value=>typeof value==='string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString().slice(0,10)===value;

export async function rememberAnswer(tx,attempt,item,context,activityId=null,duration=null) {
  const details={prompt:item.prompt,alternatives:typeof item.alternatives==='string'?JSON.parse(item.alternatives):item.alternatives,
    solution:item.solution,accepted:item.accepted??[item.solution],explanation:item.explanation,
    keyState:item.keyState??'definitive',provenance:item.provenance??'editorial'};
  await tx.run('INSERT INTO answer_details VALUES (?,?,?,?) ON CONFLICT DO NOTHING',attempt,context,activityId,duration);
  await tx.run('INSERT INTO answer_key_receipts VALUES (?,?) ON CONFLICT DO NOTHING',attempt,JSON.stringify(details));
}
export function readRecord(row) {
  const receipt=row.receipt?JSON.parse(row.receipt):null;
  const choices=receipt?.alternatives ?? JSON.parse(row.alternatives);
  const context=row.context ?? (row.attempt?.startsWith('battle:')?'battle':/:\d+$/.test(row.attempt??'')?'assessment':'training');
  return {id:row.id,attempt:row.attempt,subject:row.subject,topic:row.topic,board:row.board||row.style_board,contest:row.contest,
    origin:row.origin,prompt:receipt?.prompt??row.prompt,choices,correct:row.correct==null?null:Boolean(row.correct),selection:row.selection,
    accepted:row.attempt?receipt?.accepted??[row.solution]:[],explanation:row.attempt?receipt?.explanation??row.explanation:null,
    gradeSource:!row.attempt?null:receipt?'recorded':'current',createdAt:row.created_at,durationMs:row.duration_ms??null,context,
    activityId:row.activity_id??null,favorite:Boolean(row.favorite),note:row.note??''};
}
const recordColumns=`q.id,q.subject,q.topic,q.board,q.style_board,q.contest,q.origin,q.prompt,q.alternatives,q.solution,q.explanation,
  a.id AS attempt,a.selection,a.correct,a.created_at,d.context,d.activity_id,d.duration_ms,k.content AS receipt,
  CASE WHEN f.user_id IS NULL THEN 0 ELSE 1 END AS favorite,n.content AS note`;
const recordExtras=`LEFT JOIN answer_details d ON d.attempt=a.id
  LEFT JOIN answer_key_receipts k ON k.attempt=a.id
  LEFT JOIN favorites f ON f.user_id=? AND f.question_id=q.id
  LEFT JOIN study_notes n ON n.user_id=? AND n.question_id=q.id`;

export async function questionAttempts(db,userId,questionId) {
  const rows=await db.all(`SELECT ${recordColumns} FROM answers a JOIN questions q ON q.id=a.question_id
    ${recordExtras} WHERE a.user_id=? AND a.question_id=? ORDER BY a.created_at DESC,a.id DESC LIMIT 25`,userId,userId,userId,questionId);
  return rows.map(readRecord);
}

export function mountStudyRecords({route,db,check,field,requireUser}) {
  route('PUT','/api/settings',async ({user,body})=>{
    requireUser(user);
    check(['system','light','dark'].includes(body.theme)&&['map','summary'].includes(body.journey),'Preferências inválidas.');
    await db.run(`INSERT INTO user_settings VALUES (?,?,?) ON CONFLICT(user_id) DO UPDATE SET theme=excluded.theme,journey=excluded.journey`,
      user.id,body.theme,body.journey);
    return {theme:body.theme,journey:body.journey};
  });
  route('PATCH','/api/settings',async ({user,body})=>{
    requireUser(user);
    check(['map','summary'].includes(body.journey),'Visualização da jornada inválida.');
    const theme=['system','light','dark'].includes(body.theme)?body.theme:'system';
    await db.run(`INSERT INTO user_settings VALUES (?,?,?) ON CONFLICT(user_id) DO UPDATE SET journey=excluded.journey`,
      user.id,theme,body.journey);
    return {journey:body.journey};
  });
  route('GET','/api/study-insights',async ({user,url})=>{
    requireUser(user);
    const days=Number(url.searchParams.get('days')??30);
    check([7,30,90].includes(days),'Escolha 7, 30 ou 90 dias.');
    const today=dayKey(Date.now());
    const since=dayOffset(today,1-days);
    const rows=await db.all(`SELECT a.correct,a.created_at,a.question_id,q.subject,q.topic,q.board,q.style_board,d.duration_ms
      FROM answers a JOIN questions q ON q.id=a.question_id LEFT JOIN answer_details d ON d.attempt=a.id
      WHERE a.user_id=? AND a.created_at>=? ORDER BY a.created_at DESC,a.id DESC LIMIT 10001`,user.id,dateStart(since));
    const entries=rows.slice(0,10000);
    const series=new Map(),subjects=new Map(),topics=new Map(),boards=new Map(),latest=new Map();
    const grouped=(map,key,row,extra={})=>{
      const item=map.get(key)??{label:key,total:0,correct:0,...extra};
      item.total++;item.correct+=Number(row.correct);map.set(key,item);
    };
    for(const row of entries) {
      const date=dayKey(Number(row.created_at));
      const block=Math.floor((dateStart(date)-dateStart(since))/day/(days===7?1:7));
      grouped(series,dayOffset(since,block*(days===7?1:7)),row);
      if(!latest.has(row.question_id)) latest.set(row.question_id,row);
    }
    for (const row of latest.values()) {
      grouped(subjects,row.subject,row);
      grouped(topics,row.subject+' · '+row.topic,row,{subject:row.subject,topic:row.topic});
      if(row.board||row.style_board) grouped(boards,row.board||row.style_board,row);
    }
    const summarize=map=>[...map.values()].map(row=>({...row,accuracy:Math.round(100*row.correct/row.total)}))
      .sort((a,b)=>b.total-a.total||a.label.localeCompare(b.label,'pt-BR'));
    const timed=entries.filter(row=>row.duration_ms!=null);
    const elapsed=timed.reduce((sum,row)=>sum+Number(row.duration_ms),0);
    const exams=await db.all("SELECT correct,items FROM assessments WHERE user_id=? AND mode='exam' AND finish_at>=? ORDER BY finish_at DESC LIMIT 100",user.id,dateStart(since));
    const examAccuracy=exams.length?Math.round(100*exams.reduce((sum,row)=>sum+Number(row.correct)/JSON.parse(row.items).length,0)/exams.length):null;
    const reviewed=await db.one('SELECT COUNT(*) AS n FROM review_marks WHERE user_id=? AND reviewed_at>=?',user.id,dateStart(since));
    return {days,limited:rows.length>10000,series:summarize(series).sort((a,b)=>a.label.localeCompare(b.label)),subjects:summarize(subjects),
      topics:summarize(topics).slice(0,30),boards:summarize(boards),minutes:Math.round(elapsed/60000),
      meanSeconds:timed.length?Math.round(elapsed/timed.length/1000):null,totalTimed:timed.length,examAccuracy,exams:exams.length,reviews:Number(reviewed.n)};
  });
  route('GET','/api/history/questions',async ({user,url})=>{
    requireUser(user);
    const filter=url.searchParams;
    const mode=filter.get('mode')??'all';
    const offset=Number(filter.get('offset')??0);
    check(['all','right','wrong','unanswered','favorites'].includes(mode)&&Number.isSafeInteger(offset)&&offset>=0,'Filtro inválido.');
    const conditions=[mode==='unanswered'?"a.id IS NULL AND q.status='published'":"a.id IS NOT NULL"];
    const args=[user.id,user.id,user.id];
    if (mode==='right'||mode==='wrong') {
      conditions.push('a.correct=?');
      args.push(Number(mode==='right'));
    }
    if (mode==='favorites') conditions.push('f.user_id IS NOT NULL');
    for (const fieldName of ['subject','topic','board','contest']) {
      const value=filter.get(fieldName);
      if (!value) continue;
      if (fieldName==='board') {
        conditions.push('(q.board=? OR q.style_board=?)');
        args.push(value,value);
      } else {
        conditions.push('q.'+fieldName+'=?');
        args.push(value);
      }
    }
    for (const bound of ['from','to']) {
      const value=filter.get(bound);
      if (!value) continue;
      check(validDate(value),'Data inválida.');
      if (mode==='unanswered') continue;
      conditions.push(bound==='from'?'a.created_at>=?':'a.created_at<?');
      args.push(dateStart(value)+(bound==='to'?day:0));
    }
    const order=mode==='unanswered'?'q.subject,q.id':'a.created_at DESC,a.id DESC';
    const rows=await db.all(`SELECT ${recordColumns} FROM questions q
      LEFT JOIN answers a ON a.user_id=? AND a.question_id=q.id ${recordExtras}
      WHERE ${conditions.join(' AND ')} ORDER BY ${order} LIMIT 26 OFFSET ?`,...args,offset);
    return {items:rows.slice(0,limit).map(readRecord),next:rows.length>limit?offset+limit:null};
  });
  route('GET','/api/history/activities',async ({user,url})=>{
    requireUser(user);
    const offset=Number(url.searchParams.get('offset')??0);
    check(Number.isSafeInteger(offset)&&offset>=0,'Página inválida.');
    const [battles,assessments,intensives,review,missions]=await Promise.all([
      db.all(`SELECT b.id,b.mode,b.subject,b.created_at,b.finished_at,b.finish_reason,b.config,p.left_at,p.score,p.place,p.tied,
        COALESCE(r.xp,0) AS xp,(SELECT COUNT(*) FROM battle_players m WHERE m.battle_id=b.id) AS players,
        (SELECT u.name FROM battle_players m JOIN users u ON u.id=m.user_id WHERE m.battle_id=b.id AND m.user_id<>p.user_id
          ORDER BY m.place,u.name LIMIT 1) AS rival FROM battles b JOIN battle_players p ON p.battle_id=b.id
        LEFT JOIN battle_rewards r ON r.battle_id=b.id AND r.user_id=p.user_id
        WHERE p.user_id=? ORDER BY b.created_at DESC,b.id DESC LIMIT 26 OFFSET ?`,user.id,offset),
      db.all(`SELECT id,mode,board,activity_title,start_at,finish_at,due_at,grade,correct FROM assessments WHERE user_id=?
        ORDER BY start_at DESC,id DESC LIMIT 26 OFFSET ?`,user.id,offset),
      db.all(`SELECT id,settings,stage,created_at,finished_at FROM intensive_sessions WHERE user_id=?
        ORDER BY created_at DESC,id DESC LIMIT 26 OFFSET ?`,user.id,offset),
      db.all(`SELECT subject,topic,reviewed_at FROM review_marks WHERE user_id=? ORDER BY reviewed_at DESC LIMIT 26 OFFSET ?`,user.id,offset),
      db.all(`SELECT code,period,xp,coins,claimed_at AS created_at FROM challenge_claims WHERE user_id=? ORDER BY claimed_at DESC LIMIT 26 OFFSET ?`,user.id,offset)
    ]);
    const now=Date.now();
    return {battles:battles.slice(0,limit).map(({config,...row})=>({...row,format:JSON.parse(config).format,
      status:row.left_at?'Abandonada':!row.finished_at?'Em andamento':row.finish_reason==='abandoned'?'Encerrada':
        row.place===1?row.tied?'Empate':'Vitória':'Derrota'})),
      assessments:assessments.slice(0,limit).map(row=>({...row,status:row.finish_at?'Concluído':row.due_at<=now?'Expirado':'Em andamento'})),
      intensives:intensives.slice(0,limit).map(({settings,...row})=>({...row,...JSON.parse(settings)})),
      review:review.slice(0,limit),missions:missions.slice(0,limit),next:[battles,assessments,intensives,review,missions].some(rows=>rows.length>limit)?offset+limit:null};
  });
  route('GET','/api/calendar',async ({user})=>{
    requireUser(user);
    const today=dayKey(Date.now());
    const [entries,exams]=await Promise.all([
      db.all('SELECT id,title,kind,date,state FROM calendar_entries WHERE user_id=? ORDER BY date,id LIMIT 150',user.id),
      db.all("SELECT id,title,exam_date AS date,exam_taken FROM goals WHERE user_id=? AND exam_date<>'' AND exam_date IS NOT NULL ORDER BY exam_date LIMIT 30",user.id)
    ]);
    return {today,entries:[...entries,...exams.map(row=>({...row,kind:'Prova',state:row.exam_taken?'realizada':'informada',goal:true}))]
      .sort((a,b)=>a.date.localeCompare(b.date)),weekEnd:dayOffset(today,7)};
  });
  route('POST','/api/calendar',async ({user,body})=>{
    requireUser(user);
    check(validDate(body.date),'Informe uma data válida.');
    check(['Prova','Inscrição','Revisão','Meta','Simulado','Sessão','Prazo'].includes(body.kind),'Tipo de compromisso inválido.');
    check(['confirmada','estimada'].includes(body.state),'Situação da data inválida.');
    const title=field(body.title,'Compromisso',3,120);
    const id=randomUUID();
    await db.transaction(async tx=>{
      await tx.run('UPDATE users SET xp=xp WHERE id=?',user.id);
      const total=await tx.one('SELECT COUNT(*) AS n FROM calendar_entries WHERE user_id=?',user.id);
      check(Number(total.n)<150,'Seu calendário atingiu 150 compromissos.');
      await tx.run('INSERT INTO calendar_entries VALUES (?,?,?,?,?,?)',id,user.id,title,body.kind,body.date,body.state);
    });
    return {id};
  });
  route('DELETE','/api/calendar/:id',async ({user,params})=>{
    requireUser(user);
    check(await db.run('DELETE FROM calendar_entries WHERE id=? AND user_id=?',params.id,user.id),'Compromisso não encontrado.',404);
    return {ok:true};
  });
}
