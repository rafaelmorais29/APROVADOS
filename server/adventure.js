import { adventureEvents,adventureKinds,adventureWorlds } from '../public/adventure-worlds.js';
import { boardProfiles,normalize } from './content.js';
import { playable,withKey } from './answer-keys.js';
import { earnAchievement,studyMilestones } from './connections.js';
import { dayKey,dayOffset } from './progress.js';
import { randomUUID } from 'node:crypto';
import { activeMatch,openBattle } from './battles.js';
import { botId } from './opponents.js';
import { createIntensiveSession } from './intensive.js';

const goalWorlds=new Set(['ilhas','fortaleza']);
const fields='id,prompt,alternatives,solution,explanation,difficulty,kind,subject,topic,origin,board,style_board,source';
const topicKey=value=>normalize(value).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const phaseId=(subject,topic='')=>'edital-'+topicKey(subject)+(topic?'-'+topicKey(topic):'');

async function goalContext(db,user,id) {
  if(!user) return null;
  const goal=id
    ? await db.one('SELECT id,title,notice_id,contest,position FROM goals WHERE user_id=? AND id=?',user.id,id)
    : await db.one(`SELECT g.id,g.title,g.notice_id,g.contest,g.position FROM goals g LEFT JOIN primary_goals p ON p.user_id=g.user_id
        WHERE g.user_id=? ORDER BY CASE WHEN p.goal_id=g.id THEN 0 ELSE 1 END,g.created_at DESC LIMIT 1`,user.id);
  if(!goal) return null;
  const [notice,contest]=await Promise.all([
    goal.notice_id?db.one(`SELECT v.syllabus FROM notices n JOIN notice_versions v ON n.id=v.notice_id AND n.current_version=v.version
      WHERE n.user_id=? AND n.id=?`,user.id,goal.notice_id):null,
    goal.contest?db.one('SELECT k.subjects FROM contests c JOIN careers k ON k.id=c.career WHERE c.id=?',goal.contest):null
  ]);
  const syllabus=notice?JSON.parse(notice.syllabus):[];
  const subjects=[...new Set(syllabus.length?syllabus.map(row=>row.subject):contest?JSON.parse(contest.subjects):[])];
  return {...goal,syllabus,subjects};
}

function withGoal(world,goal) {
  if(!goal?.subjects.length||!goalWorlds.has(world.id)) return world.stages;
  if(world.id==='ilhas') {
    const stages=world.stages.slice(0,-1);
    const isLaw=subject=>subject.startsWith('Direito ')||subject==='Legislação específica';
    const lawSubjects=goal.subjects.filter(isLaw);
    if(!lawSubjects.length) return world.stages;
    return [
      ...lawSubjects.map(subject=>stages.find(item=>item.subjects.includes(subject))??
        {id:phaseId(subject),title:subject,subjects:[subject],topics:[],kind:'practice'}),
      {...world.stages.at(-1),subjects:lawSubjects}
    ];
  }
  const general=new Set(['Língua Portuguesa','Matemática','Raciocínio Lógico']);
  const specific=goal.subjects.filter(subject=>!general.has(subject));
  const subjects=specific.length?specific:goal.subjects;
  const topics=goal.syllabus.filter(item=>subjects.includes(item.subject));
  const fromTopics=topics.map(item=>({
    id:phaseId(item.subject,item.topic),title:item.topic,subjects:[item.subject],topics:[item.topic],kind:'practice'
  }));
  const fromSubjects=subjects.map(subject=>({id:phaseId(subject),title:subject,subjects:[subject],topics:[],kind:'practice'}));
  const stages=[...new Map((fromTopics.length?[...fromTopics,...fromSubjects]:fromSubjects).map(item=>[item.id,item])).values()].slice(0,11);
  return [...stages,{...world.stages.at(-1),subjects}];
}

function poolFilter(phase,bank) {
  return bank.filter(row=>(!phase.subjects.length||phase.subjects.includes(row.subject))&&
    (!phase.topics.length||phase.topics.some(topic=>topicKey(topic)===topicKey(row.topic)))&&
    (!phase.board||[row.board,row.style_board].includes(phase.board)&&row.kind===boardProfiles[phase.board]?.type));
}
const duration=phase=>adventureKinds[phase.kind].minutes;
const routeFor=(scope,world)=>'caminho'+(scope?'/'+encodeURIComponent(scope):'')+'?modo=mapa&mundo='+encodeURIComponent(world);

export async function adventureRun(writer,id) {
  const row=await writer.one('SELECT goal_id,world,stage,stars,best_rate FROM adventure_runs WHERE assessment_id=?',id);
  if(!row) return null;
  const world=adventureWorlds.find(item=>item.id===row.world);
  return {world:world?.name,stage:row.stage,stars:row.stars,rate:row.best_rate,route:routeFor(row.goal_id,row.world)};
}

function resultView(row) {
  return {stars:row.stars,rate:row.best_rate,route:routeFor(row.goal_id,row.world)};
}
export async function adventureSpecial(tx,type,id) {
  const column=type==='battle'?'battle_id':'intensive_id';
  const row=await tx.one('SELECT * FROM adventure_special_runs WHERE '+column+'=?',id);
  return row?resultView(row):null;
}
async function gradeRun(tx,table,key,id,run,hits,total,eligible,now) {
  const user=run.user_id;
  const rate=total?Math.round(100*hits/total):0;
  const stars=eligible&&total&&rate>=run.pass_rate?(hits===total?3:rate>=80?2:1):0;
  await tx.run('UPDATE '+table+' SET stars=?,best_rate=? WHERE '+key+'=? AND best_rate IS NULL',stars,rate,id);
  if(!stars) return;
  const earned=await tx.run('INSERT INTO adventure_rewards VALUES (?,?,?,?,?,?) ON CONFLICT DO NOTHING',
    user,run.world,run.stage,run.xp,run.coins,now);
  if(earned) {
    await tx.run('UPDATE users SET xp=xp+? WHERE id=?',run.xp,user);
    await studyMilestones(tx,user,run.xp);
    if(run.stage==='chefe') {
      const world=adventureWorlds.find(item=>item.id===run.world);
      await earnAchievement(tx,user,'adventure-'+run.world,'Guardião vencido · '+world.short,'trophy');
    }
  }
}
export async function completeAdventure(tx,row,items,responses,now) {
  const run=await tx.one('SELECT * FROM adventure_runs WHERE assessment_id=?',row.id);
  if(run) await gradeRun(tx,'adventure_runs','assessment_id',row.id,run,responses.filter(item=>item.correct).length,items.length,Number(row.due_at)>=now,now);
}
export async function completeAdventureSpecial(tx,type,id,hits,total,eligible,now) {
  const key=type==='battle'?'battle_id':'intensive_id';
  const run=await tx.one('SELECT * FROM adventure_special_runs WHERE '+key+'=?',id);
  if(run) await gradeRun(tx,'adventure_special_runs',key,id,run,hits,total,eligible,now);
}
export function mountAdventure({route,db,check,requireUser,startAssessment}) {
  async function inspect(writer,user,id,now=Date.now()) {
    const scope=await goalContext(writer,user,id);
    const [bank,history,found]=await Promise.all([
      writer.all(`SELECT subject,topic,kind,board,style_board,difficulty,COUNT(*) AS amount FROM questions
        WHERE status='published' AND ${playable} GROUP BY subject,topic,kind,board,style_board,difficulty`),
      user?writer.all(`SELECT r.scope,r.world,r.stage,MAX(r.stars) AS stars,MAX(r.best_rate) AS best,
        MAX(r.active) AS active FROM (
          SELECT v.scope,v.world,v.stage,v.stars,v.best_rate,CASE WHEN a.finish_at IS NULL AND a.due_at>? THEN a.id END AS active
          FROM adventure_runs v JOIN assessments a ON a.id=v.assessment_id WHERE v.user_id=? AND v.scope IN ('',?)
          UNION ALL SELECT s.scope,s.world,s.stage,s.stars,s.best_rate,
            CASE WHEN b.finished_at IS NULL AND b.closes_at>? THEN b.id WHEN i.finished_at IS NULL THEN i.id END AS active
          FROM adventure_special_runs s LEFT JOIN battles b ON b.id=s.battle_id LEFT JOIN intensive_sessions i ON i.id=s.intensive_id
          WHERE s.user_id=? AND s.scope IN ('',?)
        ) r GROUP BY r.scope,r.world,r.stage`,now,user.id,scope?.id??'',now-180000,user.id,scope?.id??''):[],
      user?writer.all('SELECT world FROM adventure_discoveries WHERE user_id=?',user.id):[]
    ]);
    const records=new Map(history.map(row=>[[row.scope,row.world,row.stage].join('/'),row]));
    const discovered=new Set(found.map(row=>row.world));
    const today=dayKey(now);
    const event=adventureEvents.find(([start])=>start<=today&&dayOffset(start,7)>today);
    const worlds=[];
    let stars=0;
    for(const world of adventureWorlds) {
      const scopeId=goalWorlds.has(world.id)?scope?.id??'':'';
      const secret=world.secret;
      const prior=worlds.at(-1);
      const isDiscovered=!secret||discovered.has(world.id);
      const unlocked=secret?isDiscovered:!prior||prior.cleared;
      const definitions=withGoal(world,scope);
      const eventPhase=event?.[2]===world.id?{id:'evento-'+event[0],title:event[1],kind:'speed',
        subjects:definitions.at(-1).subjects,topics:[],extra:true}:null;
      const stages=(eventPhase?[...definitions,eventPhase]:definitions).map(definition=>{
        let phase=definition;
        const rules=adventureKinds[phase.kind];
        let matches=poolFilter(phase,bank);
        if(!matches.length&&phase.kind==='boss'&&!secret) {
          phase={...phase,subjects:[],fallback:true};
          matches=bank;
        }
        const available=matches.reduce((sum,item)=>sum+Number(item.amount),0);
        const count=rules.special&&available<3?0:Math.min(rules.count,available);
        const record=records.get([scopeId,world.id,phase.id].join('/'));
        const difficulty=['Fácil','Média','Difícil'].filter(level=>matches.some(match=>match.difficulty===level)).join(' / ')||'—';
        return {...phase,...rules,count,difficulty,stars:record?.stars??0,best:record?.best??null,active:record?.active??null};
      });
      let previous=null;
      for(const phase of stages) {
        phase.requirement=!unlocked?(secret?'Descubra a passagem no mapa.':'Vença o guardião de '+prior.name+'.'):
          previous&&!previous.stars&&!phase.extra?'Conclua '+previous.title+'.':'';
        phase.status=phase.stars===3?'perfect':phase.stars?'done':phase.active?'active':
          !phase.count?'unavailable':phase.requirement?'locked':'ready';
        if(phase.count&&!phase.extra) previous=phase;
        if(!secret) stars+=phase.stars;
      }
      const cleared=Boolean(unlocked&&stages.find(phase=>phase.kind==='boss').stars);
      worlds.push({...world,stages,unlocked,cleared,discovered:isDiscovered,scope:scopeId});
    }
    const current=worlds.find(world=>world.unlocked&&!world.secret&&!world.cleared)??worlds.find(world=>world.id==='castelo');
    const next=current.stages.find(phase=>phase.status==='active'||phase.status==='ready');
    const totalStars=history.reduce((sum,row)=>sum+Number(row.stars),0);
    return {worlds,stars,totalStars,current:current.id,next:next?.id??null,
      event:event?{title:event[1],world:event[2],ends:dayOffset(event[0],7)}:null,
      goal:scope?{id:scope.id,title:scope.title,position:scope.position}:null};
  }
  route('GET','/api/adventure',({user,url})=>inspect(db,user,url.searchParams.get('goal')));
  route('POST','/api/adventure/:world/discover',async ({user,params,body})=>{
    requireUser(user);
    return db.transaction(async tx=>{
      const map=await inspect(tx,user,body.goal);
      const world=map.worlds.find(item=>item.id===params.world&&item.secret);
      check(world,'Passagem desconhecida.',404);
      check(map.worlds.find(item=>item.id===world.secret.from).unlocked&&map.stars>=world.secret.stars,
        'Explore a região e reúna as estrelas indicadas para abrir a passagem.',403);
      await tx.run('INSERT INTO adventure_discoveries VALUES (?,?,?) ON CONFLICT DO NOTHING',user.id,world.id,Date.now());
      return {world:world.id};
    });
  });
  route('POST','/api/adventure/:world/start',async ({user,params,body})=>{
    requireUser(user);
    return db.transaction(async tx=>{
      await tx.run('UPDATE battle_lock SET id=id WHERE id=1');
      await tx.run('UPDATE users SET xp=xp WHERE id=?',user.id);
      const now=Date.now();
      const map=await inspect(tx,user,body.goal,now);
      const world=map.worlds.find(item=>item.id===params.world);
      const phase=world?.stages.find(item=>item.id===body.stage);
      check(phase,'Fase desconhecida.',404);
      check(world.unlocked&&!phase.requirement,'Esta fase está bloqueada.',403);
      const nextRoute=phase.special==='battle'?'duelo':phase.special==='intensive'?'intensivao':'sessao';
      if(phase.active) return {id:phase.active,route:nextRoute};
      check(phase.count,'Esta fase ainda não tem questões publicadas.',409);
      if(phase.special) {
        let battle=null,intensive=null;
        if(phase.special==='battle') {
          check(!await activeMatch(tx,user.id),'Encerre a partida em andamento antes de enfrentar o rival.',409);
          battle=await openBattle(tx,user.id,botId('luma'),phase.subjects[0]??'',
            {mode:'bot',format:'duelo',opponent:'luma',count:phase.count,seconds:22,time:22000});
          check(battle,'Há poucas questões disponíveis para o duelo.',409);
        } else {
          intensive=(await createIntensiveSession(tx,user,{minutes:20,level:'Adaptativo',objective:'Revisar erros'})).id;
        }
        await tx.run(`INSERT INTO adventure_special_runs
          (id,user_id,scope,goal_id,world,stage,pass_rate,xp,coins,battle_id,intensive_id) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
          randomUUID(),user.id,world.scope,map.goal?.id??'',world.id,phase.id,phase.pass,phase.xp,phase.coins,battle,intensive);
        return {id:battle??intensive,route:nextRoute};
      }
      const conditions=["status='published'",playable];
      const queryParams=[];
      if(phase.subjects.length) {
        conditions.push('subject IN ('+phase.subjects.map(()=>'?').join(',')+')');
        queryParams.push(...phase.subjects);
      }
      if(phase.board) {
        conditions.push('(board=? OR style_board=?) AND kind=?');
        queryParams.push(phase.board,phase.board,boardProfiles[phase.board].type);
      }
      if(phase.topics.length) {
        const bank=await tx.all('SELECT DISTINCT topic FROM questions WHERE '+conditions.join(' AND '),...queryParams);
        const topics=bank.filter(row=>phase.topics.some(topic=>topicKey(topic)===topicKey(row.topic))).map(row=>row.topic);
        check(topics.length,'Esta fase ainda não tem questões publicadas.',409);
        conditions.push('topic IN ('+topics.map(()=>'?').join(',')+')');
        queryParams.push(...topics);
      }
      const prioritize=phase.kind==='review'?
        'CASE WHEN EXISTS (SELECT 1 FROM answers WHERE user_id=? AND question_id=questions.id AND correct=0) THEN 0 ELSE 1 END,':'';
      const rows=await tx.all('SELECT '+fields+' FROM questions WHERE '+conditions.join(' AND ')+' ORDER BY '+prioritize+' RANDOM() LIMIT ?',
        ...queryParams,...(prioritize?[user.id]:[]),phase.count);
      check(rows.length,'Esta fase ainda não tem questões publicadas.',409);
      const items=[];
      for(const row of rows) items.push(await withKey(tx,{...row,alternatives:JSON.parse(row.alternatives)}));
      const setup={mode:phase.mode??'exam',count:items.length,minutes:duration(phase),navigator:phase.navigator===true,
        board:phase.board,subjects:phase.subjects};
      const result=await startAssessment({user,body:setup,writer:tx,snapshot:items,activity:world.name+' · '+phase.title});
      await tx.run(`INSERT INTO adventure_runs (assessment_id,user_id,scope,goal_id,world,stage,pass_rate,xp,coins,created_at)
        VALUES (?,?,?,?,?,?,?,?,?,?)`,result.id,user.id,world.scope,map.goal?.id??'',world.id,phase.id,phase.pass,phase.xp,phase.coins,now);
      return {...result,route:nextRoute};
    });
  });
}
