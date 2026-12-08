import { randomBytes,randomUUID } from 'node:crypto';
import { areFriends,earnAchievement,hasBlock,notifyActivity } from './connections.js';
import { dayKey } from './progress.js';
import { playable } from './answer-keys.js';

export const eventMetrics = {
  correct:'Acertos em questões distintas',xp:'XP de estudo',days:'Dias de estudo',exam:'Primeiro simulado concluído',
  accuracy:'Precisão nas primeiras tentativas',improvement:'Evolução em pontos percentuais'
};
const DAY=86400000;
export const leagueFor = xp => ['Bronze','Prata','Ouro','Platina','Diamante','Mestre'][[0,75,225,450,750,1200].filter(n=>xp>=n).length-1];
const workbookRules={correct:'Total de acertos',accuracy:'Precisão com respostas em pelo menos metade da prova',
  speed:'Acertos e, em caso de empate, menor tempo',streak:'Maior sequência de acertos'};

async function workbookScore(tx,event,member,settings) {
  const exam=await tx.one(`SELECT a.finish_at,a.correct,a.responses,a.start_at FROM event_workbook_entries w
    JOIN assessments a ON a.id=w.assessment_id WHERE w.event_id=? AND w.user_id=?`,event.id,member.user_id);
  if (!exam?.finish_at || Number(exam.finish_at)>Number(event.ends_at)) return 0;
  const responses=JSON.parse(exam.responses);
  const hits=Number(exam.correct);
  if(settings.rule==='accuracy') {
    const attempted=responses.filter(row=>row.selection!=null).length;
    return attempted>=Math.ceil(settings.count/2)?Math.round(hits/attempted*100):0;
  }
  if(settings.rule==='speed') return hits?hits*10000000+Math.max(1,10000000-(Number(exam.finish_at)-Number(exam.start_at))):0;
  if(settings.rule==='streak') {
    let longest=0,current=0;
    for(const answer of responses) {current=answer.correct?current+1:0;longest=Math.max(current,longest);}
    return longest;
  }
  return hits;
}

async function qualifyScore(tx,event,member) {
  const start = Math.max(Number(event.starts_at),Number(member.joined_at));
  const end = Math.min(Date.now(),Number(event.ends_at));
  if (event.metric==='exam') {
    const attempts = await tx.all("SELECT finish_at,items FROM assessments WHERE user_id=? AND mode='exam' AND finish_at>=? AND finish_at<=? ORDER BY finish_at LIMIT 100",
      member.user_id,start,end);
    const first = attempts.find(row => JSON.parse(row.items).every(item => (!event.subject || item.subject===event.subject) &&
      (!event.board || item.board===event.board || item.style_board===event.board)));
    return first ? Number(event.ends_at)-Number(first.finish_at)+1 : 0;
  }
  const before = event.metric==='improvement' ? start-14*DAY : start;
  const params = [member.user_id,before,end];
  let filters = '';
  if (event.subject) { filters += ' AND q.subject=?'; params.push(event.subject); }
  if (event.board) { filters += ' AND (q.board=? OR q.style_board=?)'; params.push(event.board,event.board); }
  const rows = await tx.all(`SELECT a.question_id,a.correct,a.xp,a.created_at FROM answers a JOIN questions q ON q.id=a.question_id
    WHERE a.user_id=? AND a.created_at>=? AND a.created_at<=?${filters} ORDER BY a.created_at,a.id`,...params);
  const inside = rows.filter(row => Number(row.created_at)>=start);
  if (event.metric==='days') return new Set(inside.map(row=>dayKey(Number(row.created_at)))).size;
  if (event.metric==='xp') return inside.reduce((sum,row)=>sum+row.xp,0);
  if (event.metric==='correct') return new Set(inside.filter(row=>row.correct).map(row=>row.question_id)).size;
  const precision = records => {
    const unique = [...new Map(records.slice().reverse().map(row=>[row.question_id,row.correct])).values()];
    return unique.length>=5 ? Math.round(100*unique.reduce((sum,n)=>sum+n,0)/unique.length) : null;
  };
  const rate = precision(inside);
  if (event.metric==='accuracy') return rate ?? 0;
  const prior = precision(rows.filter(row=>Number(row.created_at)<start));
  return rate!==null && prior!==null ? rate-prior : 0;
}

export function mountEvents({route,db,check,field,requireUser,subjects,boards,limit,env,startAssessment}) {
  route('GET','/api/events',async ({user}) => {
    requireUser(user);
    return {metrics:eventMetrics,workbookRules,events:await db.all(`SELECT e.id,e.owner,e.title,e.metric,e.ends_at,e.settled_at,m.state,m.place,m.score
      FROM study_events e JOIN event_members m ON m.event_id=e.id WHERE m.user_id=? ORDER BY e.starts_at DESC LIMIT 30`,user.id),
      friends:await db.all(`SELECT u.id,u.name,u.username FROM social_links l JOIN users u ON u.id=l.recipient
      WHERE l.sender=? AND l.kind='accepted' AND u.suspended=0 ORDER BY u.name LIMIT 60`,user.id),
      groups:await db.all(`SELECT g.id,g.name FROM groups g JOIN group_members m ON m.group_id=g.id WHERE m.user_id=? ORDER BY g.name LIMIT 40`,user.id)};
  });
  route('POST','/api/events',async ({user,body}) => {
    requireUser(user);
    const title = field(body.title,'Desafio',3,100);
    const metric = body.metric;
    const subject = body.subject || '';
    const board = body.board || '';
    const deadline = Date.parse(body.endsAt);
    const start = Date.now();
    check(Object.hasOwn(eventMetrics,metric) && (!subject || subjects.includes(subject)) && (!board || boards.includes(board)) &&
      deadline>=start+60000 && deadline<=start+31*DAY,'Escolha uma regra válida e um prazo de até 31 dias.');
    const custom=body.format==='workbook';
    check(Array.isArray(body.players)&&body.players.length>=(custom&&body.share===true?0:1)&&body.players.length<=12,'Convide participantes ou habilite um código.');
    if (body.group) check(await db.one('SELECT user_id FROM group_members WHERE group_id=? AND user_id=?',body.group,user.id),'Grupo indisponível.',404);
    const players = [...new Set(body.players)];
    for (const id of players) {
      const target = typeof id==='string' && await db.one('SELECT id FROM users WHERE id=? AND demo=? AND suspended=0',id,user.demo);
      const sharedGroup = body.group && target && await db.one('SELECT user_id FROM group_members WHERE group_id=? AND user_id=?',body.group,id);
      check(target && id!==user.id && !await hasBlock(db,user.id,id) && (sharedGroup || await areFriends(db,user.id,id)),'Participante indisponível.',403);
    }
    check(await limit('event:' + user.id,8,3600000),'Limite de desafios atingido.',429);
    const id = randomUUID();
    let workbook;
    if(custom) {
      workbook={description:field(body.description??'','Descrição',0,550),topic:field(body.topic??'','Assunto',0,120),
        contest:field(body.contest??'','Concurso',0,120),difficulty:body.difficulty||'',count:Number(body.count),minutes:Number(body.minutes),
        capacity:Number(body.capacity),rule:body.rule,medal:body.medal===true};
      check(Object.hasOwn(workbookRules,workbook.rule)&&['','Fácil','Média','Difícil'].includes(workbook.difficulty)&&
        Number.isInteger(workbook.count)&&workbook.count>=3&&workbook.count<=30&&Number.isInteger(workbook.minutes)&&workbook.minutes>=1&&workbook.minutes<=120&&
        Number.isInteger(workbook.capacity)&&workbook.capacity>=2&&workbook.capacity<=13&&players.length<workbook.capacity,'Confira as regras, a quantidade de questões e as vagas.');
      const filters=["status='published'",playable];
      const args=[];
      for(const [key,value] of Object.entries({subject,topic:workbook.topic,contest:workbook.contest,difficulty:workbook.difficulty})) {
        if(value) {filters.push(key+'=?');args.push(value);}
      }
      if(board) {filters.push('(board=? OR style_board=?)');args.push(board,board);}
      const pool=await db.one('SELECT COUNT(*) AS n FROM questions WHERE '+filters.join(' AND '),...args);
      check(Number(pool.n)>=workbook.count,'O banco tem poucas questões para este caderno.');
    }
    await db.transaction(async tx => {
      await tx.run('INSERT INTO study_events VALUES (?,?,?,?,?,?,?,?,?,NULL)',id,user.id,title,metric,subject,board,body.group||null,start,deadline);
      if(workbook) await tx.run('INSERT INTO event_workspaces (event_id,code,settings) VALUES (?,?,?)',id,
        body.share===true?randomBytes(5).toString('hex').toUpperCase():null,JSON.stringify(workbook));
      await tx.run("INSERT INTO event_members (event_id,user_id,state,joined_at) VALUES (?,?,'joined',?)",id,user.id,start);
      for (const target of players) {
        await tx.run("INSERT INTO event_members (event_id,user_id,state) VALUES (?,?,'pending')",id,target);
        await notifyActivity(tx,target,user.id,'challenge',user.name + ' enviou um desafio.','desafio/' + id,'study-event:' + id);
      }
    });
    return {id};
  });
  route('POST','/api/events/join',async ({user,body})=>{
    requireUser(user);
    check(await limit('event-join:'+user.id,24,3600000),'Limite de tentativas de entrada atingido.',429);
    const code=field(body.code,'Código',10,10).toUpperCase();
    return db.transaction(async tx=>{
      await tx.run('UPDATE study_events SET ends_at=ends_at WHERE id=(SELECT event_id FROM event_workspaces WHERE code=?)',code);
      const event=await tx.one(`SELECT e.*,w.settings,u.demo FROM event_workspaces w JOIN study_events e ON e.id=w.event_id
        JOIN users u ON u.id=e.owner WHERE w.code=? AND u.suspended=0`,code);
      check(event&&event.demo===user.demo&&Date.now()<Number(event.ends_at)&&!await hasBlock(tx,user.id,event.owner),'Código indisponível.',404);
      if(event.group_id) check(await tx.one('SELECT user_id FROM group_members WHERE group_id=? AND user_id=?',event.group_id,user.id),'Código indisponível.',404);
      const own=await tx.one('SELECT state FROM event_members WHERE event_id=? AND user_id=?',event.id,user.id);
      if(own?.state==='joined') return {id:event.id};
      const occupied=await tx.one("SELECT COUNT(*) AS n FROM event_members WHERE event_id=? AND state<>'declined'",event.id);
      check(own?.state==='pending'||Number(occupied.n)<JSON.parse(event.settings).capacity,'O desafio está lotado.',409);
      await tx.run("INSERT INTO event_members (event_id,user_id,state,joined_at) VALUES (?,?,'joined',?) ON CONFLICT(event_id,user_id) DO UPDATE SET state='joined',joined_at=excluded.joined_at",
        event.id,user.id,Date.now());
      return {id:event.id};
    });
  });
  route('POST','/api/events/:id/play',async ({user,params})=>{
    requireUser(user);
    return db.transaction(async tx=>{
      await tx.run('UPDATE study_events SET ends_at=ends_at WHERE id=?',params.id);
      const row=await tx.one(`SELECT e.*,w.settings,w.snapshot FROM study_events e JOIN event_workspaces w ON w.event_id=e.id
        JOIN event_members m ON m.event_id=e.id WHERE e.id=? AND m.user_id=? AND m.state='joined'`,params.id,user.id);
      check(row&&!await hasBlock(tx,user.id,row.owner),'Desafio indisponível.',404);
      const prior=await tx.one('SELECT assessment_id FROM event_workbook_entries WHERE event_id=? AND user_id=?',row.id,user.id);
      if(prior) return {id:prior.assessment_id};
      check(Number(row.ends_at)-Date.now()>=1000,'O prazo de abertura terminou.');
      const config=JSON.parse(row.settings);
      const result=await startAssessment({user,writer:tx,activity:row.title,snapshot:row.snapshot?JSON.parse(row.snapshot):null,
        body:{...config,mode:'exam',navigator:true,subject:row.subject,board:row.board}});
      const assessment=await tx.one('SELECT due_at,items FROM assessments WHERE id=?',result.id);
      if(!row.snapshot) await tx.run('UPDATE event_workspaces SET snapshot=? WHERE event_id=?',assessment.items,row.id);
      if(Number(assessment.due_at)>Number(row.ends_at)) await tx.run('UPDATE assessments SET due_at=? WHERE id=?',row.ends_at,result.id);
      await tx.run('INSERT INTO event_workbook_entries (event_id,user_id,assessment_id) VALUES (?,?,?)',row.id,user.id,result.id);
      return result;
    });
  });
  route('PUT','/api/events/:id',async ({user,params,body}) => {
    requireUser(user);
    check(typeof body.accept==='boolean','Escolha uma ação.');
    const event = await db.one('SELECT owner,ends_at FROM study_events WHERE id=?',params.id);
    check(event && Date.now()<Number(event.ends_at) && !await hasBlock(db,user.id,event.owner),'Convite indisponível.',404);
    check(await db.run("UPDATE event_members SET state=?,joined_at=? WHERE event_id=? AND user_id=? AND state='pending'",
      body.accept?'joined':'declined',body.accept?Date.now():null,params.id,user.id),'Convite indisponível.',404);
    return {ok:true};
  });
  route('GET','/api/events/:id',async ({user,params}) => {
    requireUser(user);
    return db.transaction(async tx => {
      const own = await tx.one('SELECT state FROM event_members WHERE event_id=? AND user_id=?',params.id,user.id);
      const event = await tx.one('SELECT * FROM study_events WHERE id=?',params.id);
      check(own && event && !await hasBlock(tx,user.id,event.owner),'Desafio indisponível.',404);
      const workbook=await tx.one('SELECT settings,code FROM event_workspaces WHERE event_id=?',event.id);
      const custom=workbook?{...JSON.parse(workbook.settings),code:event.owner===user.id?workbook.code:null}:null;
      if (own.state!=='joined') return {event,state:own.state,standings:[],custom};
      const expired = Date.now()>=Number(event.ends_at);
      if (expired) await tx.run('UPDATE study_events SET ends_at=ends_at WHERE id=?',event.id);
      const locked = await tx.one('SELECT settled_at FROM study_events WHERE id=?',event.id);
      const participants = await tx.all(`SELECT m.user_id,m.joined_at,m.score,m.place,u.name FROM event_members m
        JOIN users u ON u.id=m.user_id WHERE m.event_id=? AND m.state='joined' AND u.suspended=0`,event.id);
      if (!locked.settled_at) {
        for (const member of participants) member.score=custom?await workbookScore(tx,event,member,custom):await qualifyScore(tx,event,member);
        participants.sort((a,b)=>Number(b.score)-Number(a.score) || a.user_id.localeCompare(b.user_id));
        participants.forEach(member=> { member.place=participants.findIndex(row=>row.score===member.score)+1; });
        if (expired) {
          await tx.run('UPDATE study_events SET settled_at=? WHERE id=?',Date.now(),event.id);
          for (const member of participants) {
            await tx.run('UPDATE event_members SET score=?,place=? WHERE event_id=? AND user_id=?',
              member.score,member.place,event.id,member.user_id);
            await notifyActivity(tx,member.user_id,null,'challenge','Resultado do seu desafio disponível.','desafio/' + event.id,'finished-event:' + event.id);
          }
          if(custom?.medal&&participants.length>1&&Number(participants[0].score)>0&&participants[0].score!==participants[1].score) {
            await earnAchievement(tx,participants[0].user_id,'custom-champion','Campeão de desafio personalizado','trophy');
          }
        }
      } else participants.sort((a,b)=>a.place-b.place);
      const visible = [];
      for (const member of participants) if (!await hasBlock(tx,user.id,member.user_id)) visible.push({
        name:member.name,place:member.place,self:member.user_id===user.id,
        score:custom?.rule==='speed'?(Number(member.score)>0?Math.floor(Number(member.score)/10000000)+' acertos · '+
          Math.round((10000000-(Number(member.score)%10000000))/1000)+' s':'—'):
          !custom&&event.metric==='exam' ? member.score ? 'Concluído' : 'Em aberto' : Number(member.score)
      });
      const workbookEntry=custom?await tx.one('SELECT assessment_id FROM event_workbook_entries WHERE event_id=? AND user_id=?',event.id,user.id):null;
      return {event,state:own.state,standings:visible,closed:expired,custom,assessment:workbookEntry?.assessment_id??null};
    });
  });

  const length = Number(env.SEASON_DAYS||0);
  if (!Number.isInteger(length) || length!==0 && (length<7 || length>90)) throw new Error('SEASON_DAYS deve ser 0 (mês) ou 7 a 90.');
  function windowAt(time) {
    const day = dayKey(time);
    const anchor = Date.parse('2026-01-01T00:00:00-03:00');
    if (length) {
      const starts = anchor+Math.floor((time-anchor)/(length*DAY))*length*DAY;
      return [starts,starts+length*DAY];
    }
    const [year,month] = day.split('-').map(Number);
    return [Date.UTC(year,month-1,1,3),Date.UTC(year,month,1,3)];
  }
  const ranking = (tx,scope,from,to) => tx.all(`SELECT u.id,u.name,u.username,SUM(a.xp) AS score
    FROM answers a JOIN users u ON u.id=a.user_id WHERE u.demo=? AND u.suspended=0 AND u.ranking_visible=1
    AND a.created_at>=? AND a.created_at<? AND a.xp>0
    GROUP BY u.id,u.name,u.username HAVING COUNT(DISTINCT a.question_id)>=3 ORDER BY score DESC,u.id LIMIT 100`,scope,from,to);
  route('GET','/api/seasons',async ({user}) => {
    requireUser(user);
    const [from,to] = windowAt(Date.now());
    const id = dayKey(from) + ':' + user.demo;
    return db.transaction(async tx => {
      for (const time of [from-1,from]) {
        const [start,end] = windowAt(time);
        await tx.run('INSERT INTO competitive_seasons VALUES (?,?,?,?,NULL) ON CONFLICT DO NOTHING',dayKey(start)+':'+user.demo,start,end,user.demo);
      }
      const past = await tx.all('SELECT id,starts_at,ends_at FROM competitive_seasons WHERE scope=? AND ends_at<=? AND closed_at IS NULL',
        user.demo,Date.now());
      for (const season of past) {
        if (!await tx.run('UPDATE competitive_seasons SET closed_at=? WHERE id=? AND closed_at IS NULL',Date.now(),season.id)) continue;
        const rows = await ranking(tx,user.demo,Number(season.starts_at),Number(season.ends_at));
        for (const row of rows) {
          const score = Number(row.score);
          const place = rows.findIndex(item=>Number(item.score)===score)+1;
          const coins = place===1 ? 45 : place<=3 ? 25 : 5;
          const league = leagueFor(score);
          const previous = await tx.one('SELECT league FROM season_awards WHERE user_id=? ORDER BY season DESC LIMIT 1',row.id);
          await tx.run('INSERT INTO season_awards VALUES (?,?,?,?,?,?,?)',season.id,row.id,place,score,league,coins,Date.now());
          await notifyActivity(tx,row.id,null,'season','Resultado da temporada: liga ' + league + '.','temporadas','season:' + season.id);
          if (previous && previous.league!==league) await notifyActivity(tx,row.id,null,'league','Você passou para a liga '+league+'.','temporadas','league:'+season.id);
          if (place===1) await earnAchievement(tx,row.id,'season-winner','Campeão de temporada','trophy');
        }
      }
      const current = await ranking(tx,user.demo,from,to);
      return {season:{id,from,to},leaders:current.map(row=>({name:row.name,username:row.username,score:Number(row.score),league:leagueFor(Number(row.score))})),
        past:await tx.all(`SELECT s.starts_at,s.ends_at,a.place,a.score,a.league,a.coins FROM season_awards a
          JOIN competitive_seasons s ON s.id=a.season WHERE a.user_id=? ORDER BY s.ends_at DESC LIMIT 20`,user.id)};
    });
  });
}
