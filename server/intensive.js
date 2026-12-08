import { randomUUID } from 'node:crypto';
import { earnAchievement } from './connections.js';
import { playable } from './answer-keys.js';
import { adventureSpecial,completeAdventureSpecial } from './adventure.js';

const stages=[
  {title:'Aquecimento',kind:'practice',fraction:.13},
  {title:'Aprendizado',kind:'lesson'},
  {title:'Treinamento',kind:'practice',fraction:.25},
  {title:'Desafio cronometrado',kind:'practice',fraction:.15},
  {title:'Revisão',kind:'lesson'},
  {title:'Avaliação final',kind:'practice',fraction:.27}
];
const levels=['Adaptativo','Fácil','Média','Difícil'];
const objectives=['Construir a base','Melhorar a precisão','Ganhar velocidade','Revisar erros'];
export async function createIntensiveSession(writer,user,config) {
  const id=randomUUID();
  await writer.run('INSERT INTO intensive_sessions (id,user_id,settings,created_at) VALUES (?,?,?,?)',id,user.id,JSON.stringify(config),Date.now());
  return {id};
}

export function mountIntensive({route,db,requireUser,check,field,subjects,boards,startAssessment}) {
  async function get(tx,id,user) {
    const row=await tx.one('SELECT * FROM intensive_sessions WHERE id=? AND user_id=?',id,user.id);
    check(row,'Intensivão não encontrado.',404);
    return row;
  }
  function settings(row) { return JSON.parse(row.settings); }
  function filters(config) {
    const args=[];
    const sql=[playable,"status='published'"];
    for (const key of ['subject','topic','contest']) if (config[key]) {
      sql.push(key+'=?');
      args.push(config[key]);
    }
    if(config.board) {
      sql.push('(board=? OR style_board=?)');
      args.push(config.board,config.board);
    }
    return {where:sql.join(' AND '),args};
  }
  async function progress(tx,id) {
    return tx.all(`SELECT s.stage,a.id,a.finish_at,a.correct,a.grade,a.responses,a.items,a.start_at,a.due_at
      FROM intensive_steps s JOIN assessments a ON a.id=s.assessment_id WHERE s.session_id=? ORDER BY s.stage`,id);
  }
  function results(rows) {
    const complete=rows.filter(row=>row.finish_at);
    const records=complete.flatMap(row=>{
      const responses=JSON.parse(row.responses);
      return JSON.parse(row.items).map((item,index)=>({item,response:responses[index]}));
    });
    return {tested:records.length,seen:records.filter(row=>row.response?.selection!=null).length,correct:records.filter(row=>row.response?.correct).length,
      minutes:Math.round(complete.reduce((sum,row)=>sum+Math.max(0,Math.min(Number(row.finish_at),Number(row.due_at))-Number(row.start_at)),0)/60000),
      records};
  }
  route('GET','/api/intensive',async({user})=>{
    requireUser(user);
    const rows=await db.all('SELECT id,settings,stage,created_at,finished_at FROM intensive_sessions WHERE user_id=? ORDER BY created_at DESC LIMIT 25',user.id);
    return {sessions:rows.map(({settings:config,...row})=>({...row,...JSON.parse(config)})),levels,objectives};
  });
  route('POST','/api/intensive',async({user,body})=>{
    requireUser(user);
    const minutes=Number(body.minutes);
    check(Number.isInteger(minutes)&&minutes>=15&&minutes<=120,'Informe 15 a 120 minutos.');
    const config={minutes,level:body.level??'Adaptativo',objective:body.objective??objectives[0]};
    check(levels.includes(config.level)&&objectives.includes(config.objective),'Perfil de treino inválido.');
    for(const key of ['subject','topic','contest','board']) config[key]=field(body[key]??'',key,0,120);
    check((!config.subject||subjects.includes(config.subject))&&(!config.board||boards.includes(config.board)),'Seleção inválida.');
    const {where,args}=filters(config);
    const count=await db.one('SELECT COUNT(*) AS n FROM questions WHERE '+where,...args);
    check(Number(count.n)>=3,'Há menos de três questões publicadas para esta combinação.');
    return createIntensiveSession(db,user,config);
  });
  route('GET','/api/intensive/:id',async({user,params})=>{
    requireUser(user);
    const row=await get(db,params.id,user);
    const steps=await progress(db,row.id);
    const {records,...stats}=results(steps);
    const knowledge=new Map();
    for (const {item,response} of records) {
      const key=item.subject+' · '+item.topic;
      const prior=knowledge.get(key)??{label:key,subject:item.subject,topic:item.topic,total:0,correct:0};
      prior.total+=1;prior.correct+=Number(Boolean(response?.correct));knowledge.set(key,prior);
    }
    const lessons=new Map();
    for (const {item,response} of records.slice().reverse()) {
      if (lessons.has(item.id)) continue;
      lessons.set(item.id,{id:item.id,subject:item.subject,topic:item.topic,prompt:item.prompt,explanation:item.explanation,correct:Boolean(response?.correct)});
    }
    const insights=[...lessons.values()].sort((a,b)=>Number(a.correct)-Number(b.correct)).slice(0,6);
    return {id:row.id,config:settings(row),current:row.stage,finished:Boolean(row.finished_at),stats,insights,
      adventure:await adventureSpecial(db,'intensive',row.id),
      weak:[...knowledge.values()].sort((a,b)=>a.correct/a.total-b.correct/b.total).slice(0,5),
      stages:stages.map((step,index)=>{const assessment=steps.find(item=>item.stage===index);
        return {...step,assessment:assessment?.id??null,done:index<row.stage,graded:Boolean(assessment?.finish_at),
          correct:assessment?.finish_at?assessment.correct:null};})};
  });
  route('POST','/api/intensive/:id/advance',async({user,params,body})=>{
    requireUser(user);
    return db.transaction(async tx=>{
      await tx.run('UPDATE intensive_sessions SET stage=stage WHERE id=? AND user_id=?',params.id,user.id);
      const row=await get(tx,params.id,user);
      if(row.finished_at || body.stage!==row.stage) return {stage:row.stage,finished:Boolean(row.finished_at)};
      const step=stages[row.stage];
      const config=settings(row);
      const steps=await progress(tx,row.id);
      if (step.kind==='practice') {
        const existing=steps.find(item=>item.stage===row.stage);
        if (existing && !existing.finish_at) return {assessment:existing.id};
        if (!existing) {
          const {where,args}=filters(config);
          const pools=await tx.all('SELECT difficulty,COUNT(*) AS n FROM questions WHERE '+where+' GROUP BY difficulty',...args);
          const stats=results(steps);
          const ratio=stats.tested?stats.correct/stats.tested:0;
          const preferred=config.level!=='Adaptativo'?config.level:row.stage===0||ratio<.55?'Fácil':ratio>=.8&&row.stage>=3?'Difícil':'Média';
          const pool=Number(pools.find(item=>item.difficulty===preferred)?.n??0);
          const total=pools.reduce((sum,item)=>sum+Number(item.n),0);
          const count=Math.min(Math.max(3,Math.round(config.minutes*step.fraction/1.4)),row.stage===0?4:row.stage===5?12:9,pool>=3?pool:total);
          const minutes=Math.max(2,Math.round(config.minutes*step.fraction*(config.objective==='Ganhar velocidade'&&row.stage===3?.8:1)));
          const attempt=await startAssessment({user,writer:tx,activity:'Intensivão · '+step.title,
            body:{...config,count,minutes,mode:'exam',difficulty:pool>=3?preferred:'',strategy:ratio<.7||config.objective==='Revisar erros'?'adaptive':''}});
          await tx.run('INSERT INTO intensive_steps VALUES (?,?,?)',row.id,row.stage,attempt.id);
          return {assessment:attempt.id};
        }
      }
      const next=row.stage+1;
      const finished=next>=stages.length;
      await tx.run('UPDATE intensive_sessions SET stage=?,finished_at=? WHERE id=?',next,finished?Date.now():null,row.id);
      if (finished) {
        const stats=results(steps);
        await completeAdventureSpecial(tx,'intensive',row.id,stats.correct,stats.tested,true,Date.now());
        const final=steps.find(item=>item.stage===stages.length-1);
        if (final && Number(final.correct)/JSON.parse(final.items).length>=.6) {
          await earnAchievement(tx,user.id,'intensive-first','Primeiro Intensivão com aproveitamento','zap');
        }
      }
      return {stage:next,finished};
    });
  });
}
