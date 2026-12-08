import { randomBytes,randomUUID } from 'node:crypto';
import { earnAchievement, hasBlock, notifyActivity,studyMilestones } from './connections.js';
import { dayKey,player } from './progress.js';
import { botId,botMove,opponents } from './opponents.js';
import { playable,withKey } from './answer-keys.js';
import { rememberAnswer } from './study-records.js';
import { botFormats } from './bot-formats.js';
import { adventureSpecial,completeAdventureSpecial } from './adventure.js';

export const battleModes = {
  standard:{label:'Duelo clássico',count:5,time:22000},
  lightning:{label:'Desafio relâmpago',count:3,time:12000},
  survival:{label:'Sobrevivência em grupo',count:10,time:20000}
};
const visible = ({solution,explanation,accepted,...question}) => question;
const active = member => !member.left_at && member.eliminated === null;
const pointsFor = (correct,remaining,rules) => correct ? 10+(['accuracy','perfect'].includes(rules)?0:Math.min(4,Math.floor(remaining/5000))) : 0;
const elimination=(mode,config)=>mode==='survival'||['elimination','perfect'].includes(config.rules);
const spinWait = 12000;
const spinTime = 2700;
const revealTime = 4400;

export function activeMatch(writer,user) {
  return writer.one(`SELECT b.id FROM battles b JOIN battle_players p ON p.battle_id=b.id
    WHERE p.user_id=? AND p.left_at IS NULL AND b.finished_at IS NULL AND b.closes_at>? ORDER BY b.created_at DESC LIMIT 1`,
    user,Date.now()-180000);
}
export async function openBattle(tx,first,second,subject,options = {}) {
  const mode = options.mode ?? 'standard';
  const config = mode==='bot' ? options : battleModes[mode];
  const players = options.players ?? [first,second];
  const progressive=options.rules==='progressive';
  const difficultyRank={'Fácil':1,'Média':2,'Difícil':3};
  const order = mode==='survival'?"CASE difficulty WHEN 'Fácil' THEN 1 WHEN 'Média' THEN 2 ELSE 3 END, RANDOM()":'RANDOM()';
  const params=[];
  let filters='';
  for (const [key,value] of [['subject',subject],['topic',options.topic],['contest',options.contest],['position',options.position],['difficulty',options.difficulty]]) {
    if (value) {
      filters+=' AND '+key+'=?';
      params.push(value);
    }
  }
  if (options.board) {
    filters+=' AND (board=? OR style_board=?)';
    params.push(options.board,options.board);
  }
  const base=`SELECT id,subject,topic,difficulty,prompt,alternatives,solution,explanation FROM questions
    WHERE status='published' AND ${playable}${filters}`;
  let items;
  if (progressive) {
    items=[];
    const difficulties=Object.keys(difficultyRank);
    for(const difficulty of difficulties) {
      const portion=Math.floor(config.count/3)+Number(difficultyRank[difficulty]<=config.count%3);
      const group=await tx.all(base+' AND difficulty=? ORDER BY RANDOM() LIMIT ?',...params,difficulty,portion);
      if (group.length!==portion) return null;
      items.push(...group);
    }
  } else items=await tx.all(base+' ORDER BY '+order+' LIMIT ?',...params,config.count);
  if (items.length < config.count) return null;
  const id = randomUUID();
  const snapshots=[];
  for (const item of items) snapshots.push(await withKey(tx,{...item,alternatives:JSON.parse(item.alternatives)}));
  const categories=new Set(snapshots.map(item=>item.subject));
  if (!subject && categories.size<10) {
    const eligible=await tx.all(`SELECT DISTINCT subject FROM questions WHERE status='published' AND ${playable}${filters} ORDER BY subject`,...params);
    for (const item of eligible) {
      categories.add(item.subject);
      if (categories.size>=10) break;
    }
  }
  const settings={...(mode==='bot'?options:{}),categories:[...categories]};
  if (options.require==='mixed' && categories.size<2) return null;
  const spin=categories.size>1;
  const now = Date.now();
  await tx.run(`INSERT INTO battles (id,player_a,player_b,items,subject,round,closes_at,created_at,mode,round_ms,config,bot_seed,arena_phase)
    VALUES (?,?,?,?,?,0,?,?,?,?,?,?,?)`,id,first,second,JSON.stringify(snapshots),
    subject,now+(spin?spinWait:config.time),now,mode,config.time,JSON.stringify(settings),mode==='bot'?randomBytes(20).toString('hex'):null,
    spin?'ready':'answer');
  for (const player of players) {
    await tx.run('INSERT INTO battle_players (battle_id,user_id,seen_at) VALUES (?,?,?)',id,player,now);
    await tx.run('DELETE FROM battle_queue WHERE user_id=?',player);
  }
  return id;
}

async function tally(tx,match,players,attempts,items,reason) {
  const total = id => attempts.filter(row => row.user_id === id).reduce((sum,row) => sum+row.points,0);
  const survival=elimination(match.mode,JSON.parse(match.config));
  const compare = (a,b) => Number(Boolean(a.left_at))-Number(Boolean(b.left_at)) ||
    (survival ? (b.eliminated ?? items.length)-(a.eliminated ?? items.length) : 0) ||
    total(b.user_id)-total(a.user_id);
  const standings = players.slice().sort((a,b) => compare(a,b) || a.user_id.localeCompare(b.user_id));
  const ended = Date.now();
  for (const [index, member] of standings.entries()) {
    const position = standings.findIndex(item => compare(item,member) === 0);
    member.place = position+1;
    member.score = total(member.user_id);
    member.tied = Number(position !== index || Boolean(standings[index+1] && compare(standings[index+1],member) === 0));
    await tx.run('UPDATE battle_players SET place=?,score=?,tied=? WHERE battle_id=? AND user_id=?',
      member.place,member.score,member.tied,match.id,member.user_id);
  }
  for (const response of attempts) {
    if (match.mode==='bot' && response.user_id===match.player_b) continue;
    const item = items[response.round];
    if (await tx.one('SELECT id FROM questions WHERE id=?',item.id)) {
      const attempt='battle:'+match.id+':'+response.round+':'+response.user_id;
      const created=await tx.run('INSERT INTO answers VALUES (?,?,?,?,?,0,?) ON CONFLICT DO NOTHING',
        attempt,response.user_id,item.id,response.selection,response.correct,response.created_at);
      if (created) await rememberAnswer(tx,attempt,item,'battle',match.id,response.elapsed_ms??null);
    }
  }
  const winner = standings[0];
  async function recordUnlocks(award) {
    const old = new Set((await tx.all('SELECT code FROM earned_achievements WHERE user_id=?',winner.user_id)).map(row=>row.code));
    await award();
    const unlocked = (await tx.all('SELECT code,label FROM earned_achievements WHERE user_id=? ORDER BY earned_at,code',winner.user_id))
      .filter(row=>!old.has(row.code));
    if (unlocked.length) {
      winner.unlocks=JSON.stringify(unlocked);
      await tx.run('UPDATE battle_players SET unlocks=? WHERE battle_id=? AND user_id=?',winner.unlocks,match.id,winner.user_id);
    }
  }
  if (match.mode==='bot') {
    const options=JSON.parse(match.config);
    const minimum=Math.ceil(items.length*.6);
    const correct=attempts.filter(response=>response.user_id===match.player_a && response.correct).length;
    await completeAdventureSpecial(tx,'battle',match.id,correct,items.length,!reason&&winner.user_id===match.player_a&&!winner.tied,ended);
    if (reason || winner.user_id!==match.player_a || winner.tied || correct<minimum) return;
    await tx.run('UPDATE users SET xp=xp WHERE id=?',winner.user_id);
    await recordUnlocks(async () => {
      await earnAchievement(tx,winner.user_id,'first-bot','Primeira vitória contra IA','zap');
      if (options.opponent==='ico' || items.length<5) return;
      const period=dayKey(ended);
      const awarded=await tx.run('INSERT INTO battle_rewards VALUES (?,?,?,?,?) ON CONFLICT DO NOTHING',match.id,winner.user_id,period,'bot-training',15);
      if (!awarded) return;
      await tx.run('INSERT INTO challenge_claims VALUES (?,?,?,?,?,?) ON CONFLICT DO NOTHING',winner.user_id,'bot-win-payout',period,15,5,ended);
      await tx.run('UPDATE users SET xp=xp+15 WHERE id=?',winner.user_id);
      await studyMilestones(tx,winner.user_id,15);
    });
    return;
  }
  const minimum = match.mode === 'lightning' ? 1 : 2;
  const contenders = standings.filter(member => attempts.filter(row => row.user_id === member.user_id).length >= minimum);
  if (reason !== 'abandoned' && !winner.tied && !winner.left_at && winner.score>0 && contenders.some(row => row.user_id === winner.user_id) && contenders.length>=2) {
    const rewardDay = dayKey(ended);
    const rivals = standings.filter(item => item.user_id !== winner.user_id).map(item => item.user_id).sort().join(',');
    await tx.run('UPDATE users SET xp=xp WHERE id=?',winner.user_id);
    const daily = await tx.one('SELECT COUNT(*) AS n FROM battle_rewards WHERE user_id=? AND reward_day=?',winner.user_id,rewardDay);
    const awarded = Number(daily.n)<3 && await tx.run('INSERT INTO battle_rewards VALUES (?,?,?,?,?) ON CONFLICT DO NOTHING',match.id,winner.user_id,rewardDay,rivals,30);
    if (awarded) {
      await recordUnlocks(async () => {
        await tx.run('UPDATE users SET xp=xp+30 WHERE id=?',winner.user_id);
        await studyMilestones(tx,winner.user_id,30);
        await earnAchievement(tx,winner.user_id,'first-battle','Primeira vitória multiplayer','trophy');
        if (players.length>2) await earnAchievement(tx,winner.user_id,'group-battle','Vitória em grupo','users');
      });
    }
  }
}

export function mountBattles({route,db,check,requireUser,subjects,difficulties,boards,notify,limit}) {
  async function queue(user,subject,join,mode) {
    return db.transaction(async tx => {
      await tx.run('UPDATE battle_lock SET id=id WHERE id=1');
      const now = Date.now();
      await tx.run('DELETE FROM battle_queue WHERE seen_at<?',now-45000);
      const current = await activeMatch(tx,user.id);
      if (current) return {id:current.id};
      const previous = await tx.one('SELECT subject,requested_at,mode FROM battle_queue WHERE user_id=?',user.id);
      if (!join && !previous) return {waiting:false};
      const selected = join ? subject : previous.subject;
      const chosen = join ? mode : previous.mode;
      if (join) {
        const content = await tx.one("SELECT COUNT(*) AS n FROM questions WHERE status='published' AND "+playable+
          (selected?" AND subject=?":''),...(selected?[selected]:[]));
        check(Number(content.n)>=battleModes[chosen].count,'O banco ainda tem poucas questões para este filtro.');
      }
      const requested = previous?.subject === selected && previous?.mode === chosen ? Number(previous.requested_at) : now;
      await tx.run(`INSERT INTO battle_queue (user_id,requested_at,seen_at,subject,mode) VALUES (?,?,?,?,?)
        ON CONFLICT(user_id) DO UPDATE SET subject=excluded.subject,requested_at=excluded.requested_at,seen_at=excluded.seen_at,mode=excluded.mode`,
        user.id,requested,now,selected,chosen);
      const candidates = await tx.all(`SELECT u.id,b.subject FROM battle_queue b JOIN users u ON u.id=b.user_id
        WHERE u.id<>? AND u.demo=? AND u.suspended=0 AND b.mode=? AND (b.subject=? OR b.subject='' OR ?='') AND
        (ABS(u.xp-?)<=600 OR b.requested_at<? OR ?<?) ORDER BY ABS(u.xp-?),b.requested_at LIMIT 12`,
        user.id,user.demo,chosen,selected,selected,user.xp,now-20000,requested,now-20000,user.xp);
      async function accuracy(id) {
        const row = await tx.one(`SELECT COUNT(*) AS n,AVG(1.0*correct) AS accuracy FROM
          (SELECT correct FROM answers WHERE user_id=? ORDER BY created_at DESC,id LIMIT 20) recent`,id);
        return Number(row.n)>=5 ? Number(row.accuracy) : null;
      }
      const own = await accuracy(user.id);
      for (const opponent of candidates) {
        if (await hasBlock(tx,user.id,opponent.id) || await activeMatch(tx,opponent.id)) continue;
        const other = await accuracy(opponent.id);
        if (own !== null && other !== null && Math.abs(own-other)>.30 && now-requested<20000) continue;
        const id = await openBattle(tx,user.id,opponent.id,selected || opponent.subject,{mode:chosen});
        if (id) return {id,opponent:opponent.id};
      }
      return {waiting:true,mode:chosen};
    });
  }
  async function notifyMatch(user,result) {
    if (result.opponent) {
      notify([user.id,result.opponent]);
      return {id:result.id};
    }
    return result;
  }
  route('GET','/api/battles',async ({user}) => {
    requireUser(user);
    const stale=await db.all(`SELECT b.id FROM battles b JOIN battle_players p ON p.battle_id=b.id WHERE p.user_id=?
      AND b.finished_at IS NULL AND b.closes_at<? ORDER BY b.closes_at LIMIT 20`,user.id,Date.now()-180000);
    for (const row of stale) await battle({params:{id:row.id},user},null);
    const status = await notifyMatch(user,await queue(user,'',false));
    const history = await db.all(`SELECT b.id,b.subject,b.mode,b.created_at,b.finished_at,p.score AS own_score,p.place,p.tied,
      (SELECT COUNT(*) FROM battle_players n WHERE n.battle_id=b.id) AS player_count,
      (SELECT MAX(n.score) FROM battle_players n WHERE n.battle_id=b.id AND n.user_id<>p.user_id) AS rival_score,
      (SELECT u.name FROM battle_players n JOIN users u ON u.id=n.user_id WHERE n.battle_id=b.id AND n.user_id<>p.user_id
        ORDER BY n.score DESC,n.user_id LIMIT 1) AS rival
      FROM battles b JOIN battle_players p ON p.battle_id=b.id WHERE p.user_id=? AND b.finished_at IS NOT NULL
      ORDER BY b.created_at DESC LIMIT 25`,user.id);
    return {...status,history};
  });
  route('POST','/api/battles/queue',async ({user,body}) => {
    requireUser(user);
    const subject = body.subject || '';
    const mode = body.mode || 'standard';
    check((!subject || subjects.includes(subject)) && Object.hasOwn(battleModes,mode),'Modo ou disciplina inválidos.');
    return notifyMatch(user,await queue(user,subject,true,mode));
  });
  route('DELETE','/api/battles/queue',async ({user}) => {
    requireUser(user);
    await db.run('DELETE FROM battle_queue WHERE user_id=?',user.id);
    return {ok:true};
  });
  route('GET','/api/bot-games',async ({user})=>{
    const history=user?await db.all(`SELECT b.id,b.config,b.subject,b.created_at,b.finished_at,p.score,p.place,p.tied,u.name opponent,
      (SELECT score FROM battle_players m WHERE m.battle_id=b.id AND m.user_id=b.player_b) AS rival
      FROM battles b JOIN battle_players p ON p.battle_id=b.id JOIN users u ON u.id=b.player_b
      WHERE b.mode='bot' AND p.user_id=? ORDER BY b.created_at DESC LIMIT 25`,user.id):[];
    return {opponents:opponents.map(({id,name,level,style,avatar})=>({id,name,level,style,avatar})),
      formats:Object.entries(botFormats).map(([id,format])=>({id,...format})),history:history.map(row=>({...row,config:JSON.parse(row.config)}))};
  });
  route('POST','/api/bot-games',async ({user,body})=>{
    requireUser(user);
    check(await limit('bot-start:'+user.id,20,3600000),'Limite de partidas atingido. Tente mais tarde.',429);
    let setup=body;
    if (body.rematch) {
      const last=await db.one("SELECT config FROM battles WHERE id=? AND player_a=? AND mode='bot' AND finished_at IS NOT NULL",body.rematch,user.id);
      check(last,'Partida indisponível para revanche.',404);
      setup=JSON.parse(last.config);
    }
    if (body.random===true) {
      const recent=await db.one(`SELECT SUM(correct) AS hits,COUNT(*) AS n FROM
        (SELECT correct FROM answers WHERE user_id=? ORDER BY created_at DESC,id LIMIT 20) sample`,user.id);
      const rate=Number(recent.n)>=5 ? Number(recent.hits)/Number(recent.n) : .45;
      setup={opponent:opponents[rate>.83?4:rate>.69?3:rate>.52?2:1].id,format:'roleta',count:5,seconds:18};
    }
    const agent=opponents.find(row=>row.id===setup.opponent);
    const format=setup.format??'duelo';
    check(Object.hasOwn(botFormats,format),'Formato inválido.');
    const model=botFormats[format];
    const count=Number(model.count??setup.count??5);
    const seconds=Number(model.seconds??setup.seconds??20);
    const {subject='',topic='',contest='',position='',difficulty='',board=''}=setup;
    check(agent && Number.isInteger(count)&&count>=3&&count<=30 && Number.isInteger(seconds)&&seconds>=8&&seconds<=60,
      'Escolha adversário, 3 a 30 questões e 8 a 60 segundos por questão.');
    check((!subject||subjects.includes(subject))&&(!difficulty||difficulties.includes(difficulty))&&(!board||boards.includes(board))&&
      [topic,contest,position].every(value=>typeof value==='string'&&value.length<=120),'Filtros inválidos.');
    check(!model.require || (model.require==='mixed'?!subject&& !topic:Boolean(setup[model.require])),
      model.require==='mixed'?'Use o banco de disciplinas para girar entre categorias.':'Preencha o filtro obrigatório deste formato.');
    check(model.rules!=='progressive'||!difficulty,'A escalada usa os três níveis.');
    const config={mode:'bot',format,opponent:agent.id,count,seconds,time:seconds*1000,subject,topic,contest,position,difficulty,board,
      rules:model.rules,require:model.require};
    return db.transaction(async tx=>{
      await tx.run('UPDATE battle_lock SET id=id WHERE id=1');
      const active=await activeMatch(tx,user.id);
      if (active) return {id:active.id,resumed:true};
      const id=await openBattle(tx,user.id,botId(agent.id),subject,config);
      check(id,'Há poucas questões para esta seleção. Reduza a quantidade ou amplie os filtros.');
      return {id};
    });
  });
  async function battle({params,user,body},action) {
    requireUser(user);
    const result = await db.transaction(async tx => {
      await tx.run('UPDATE battles SET round=round WHERE id=? AND EXISTS(SELECT 1 FROM battle_players p WHERE p.battle_id=battles.id AND p.user_id=?)',params.id,user.id);
      const membership = await tx.one('SELECT * FROM battle_players WHERE battle_id=? AND user_id=?',params.id,user.id);
      check(membership,'Partida não encontrada.',404);
      const match = await tx.one('SELECT * FROM battles WHERE id=?',params.id);
      const bot=match.mode==='bot' ? opponents.find(item=>botId(item.id)===match.player_b) : null;
      const roundTime=match.round_ms ?? battleModes[match.mode]?.time ?? 20000;
      const players = await tx.all(`SELECT p.*,u.name,u.avatar,u.xp FROM battle_players p JOIN users u ON u.id=p.user_id WHERE p.battle_id=? ORDER BY p.user_id`,match.id);
      const me = players.find(item => item.user_id === user.id);
      const items = JSON.parse(match.items);
      if (action==='spin' || action==='answer') {
        check(Number.isInteger(body.round) && body.round>=0 && body.round<items.length,'Rodada inválida.');
      }
      const attempts = await tx.all('SELECT * FROM battle_rounds WHERE battle_id=? ORDER BY created_at,user_id',params.id);
      const now = Date.now();
      let round = match.round;
      let deadline = Number(match.closes_at);
      let phase = match.arena_phase;
      const config=JSON.parse(match.config);
      const rules=config.rules;
      const survival=elimination(match.mode,config);
      const categories=(config.categories ?? [...new Set(items.map(item=>item.subject))]).sort((a,b)=>a.localeCompare(b,'pt-BR'));
      const wheel = Boolean(phase && categories.length>1);
      let finished = Boolean(match.finished_at);
      let reason = match.finish_reason;
      let changed = false;
      const humans=players.filter(player=>!bot || player.user_id!==match.player_b);
      const grace=Math.max(55000,roundTime+5000);
      const abandoned = !finished && phase!=='reveal' && humans.filter(active).every(player=>now-Number(player.seen_at)>grace);
      if (!finished && !me.left_at && !abandoned) {
        if (action === 'leave') {
          me.left_at = now;
          await tx.run('UPDATE battle_players SET left_at=? WHERE battle_id=? AND user_id=?',now,match.id,user.id);
          changed = true;
        } else if (now-Number(me.seen_at)>3000) {
          me.seen_at = now;
          await tx.run('UPDATE battle_players SET seen_at=? WHERE battle_id=? AND user_id=?',now,match.id,user.id);
        }
      }
      if (!finished) {
        for (const player of humans) if (active(player) && now-Number(player.seen_at)>grace) {
          player.left_at = now;
          await tx.run('UPDATE battle_players SET left_at=? WHERE battle_id=? AND user_id=?',now,match.id,player.user_id);
          changed = true;
        }
      }
      let current = attempts.filter(item => item.round === round);
      async function playBot() {
        if (!bot || finished || (phase && phase!=='answer') || current.some(row=>row.user_id===match.player_b)) return;
        const item=items[round];
        const move=botMove(bot,item,match.bot_seed,round,roundTime);
        const time=deadline-roundTime+move.elapsed;
        if (now<time) return;
        const correct=Number((item.accepted ?? [item.solution]).includes(move.selection));
        const points=pointsFor(correct,deadline-time,rules);
        const response={round,user_id:match.player_b,selection:move.selection,correct,points,created_at:time,elapsed_ms:move.elapsed};
        await tx.run('INSERT INTO battle_rounds VALUES (?,?,?,?,?,?,?,?)',match.id,round,response.user_id,response.selection,correct,points,time,response.elapsed_ms);
        current.push(response);
        attempts.push(response);
        changed=true;
      }
      if (!finished && (phase!=='reveal'||action==='leave') && players.filter(active).length<=1) {
        reason = players.filter(active).length ? 'forfeit' : 'abandoned';
        finished = true;
      }
      function spin(at) {
        phase='spinning';
        deadline=at+spinTime;
        changed=true;
      }
      if (!finished && action==='spin' && phase==='ready' && now<deadline) {
        check(active(me) && body.round===round,'Sorteio indisponível.',409);
        spin(now);
      }
      let canAnswer=action==='answer';
      while (!finished) {
        if (phase==='ready' || phase==='spinning') {
          if (now<deadline) break;
          if (phase==='ready') spin(deadline);
          else {
            phase='answer';
            deadline+=roundTime;
            changed=true;
          }
          continue;
        }
        if (phase==='reveal') {
          if (now<deadline) break;
          nextRound(deadline);
          continue;
        }
        if (action!=='leave' && !abandoned) await playBot();
        if (canAnswer && now<deadline && body.round===round) {
          check(active(me),'Você já saiu ou foi eliminado.',409);
          const selection = body.selection;
          check(Number.isInteger(selection) && selection>=0 && selection<items[round].alternatives.length,'Alternativa inválida.');
          check(!current.some(row => row.user_id === user.id),'Você já respondeu nesta rodada.',409);
          const correct = Number((items[round].accepted ?? [items[round].solution]).includes(selection));
          const points = pointsFor(correct,deadline-now,rules);
          const response = {round,user_id:user.id,selection,correct,points,created_at:now,elapsed_ms:Math.max(0,now-(deadline-roundTime))};
          await tx.run('INSERT INTO battle_rounds VALUES (?,?,?,?,?,?,?,?)',match.id,round,user.id,selection,correct,points,now,response.elapsed_ms);
          current.push(response);
          attempts.push(response);
          canAnswer=false;
          changed=true;
        }
        if (now<deadline && !players.filter(active).every(member=>current.some(item=>item.user_id===member.user_id))) break;
        if (survival) {
          for (const player of players.filter(active)) {
            if (current.some(item => item.user_id===player.user_id && item.correct)) continue;
            player.eliminated = round;
            await tx.run('UPDATE battle_players SET eliminated=? WHERE battle_id=? AND user_id=?',round,match.id,player.user_id);
          }
        }
        if (phase) {
          phase='reveal';
          deadline=Math.min(now,deadline)+revealTime;
          changed=true;
        } else nextRound(Math.min(now,deadline));
      }
      function nextRound(at) {
        round += 1;
        finished = round>=items.length || survival && players.filter(active).length<=1;
        if (phase) phase=wheel?'ready':'answer';
        deadline = at+(phase==='ready'?spinWait:roundTime);
        current = attempts.filter(item => item.round === round);
        changed = true;
      }
      if (changed || finished && !match.finished_at) {
        await tx.run('UPDATE battles SET round=?,closes_at=?,finished_at=?,finish_reason=?,arena_phase=? WHERE id=?',
          round,deadline,finished ? now : null,reason,phase,match.id);
      }
      if (finished && !match.finished_at) await tally(tx,match,players,attempts,items,reason);
      const closed=finished ? Math.min(items.length,round+(reason && (phase==='answer'||phase==='reveal'||!phase) ? 1 : 0)) : round+Number(phase==='reveal');
      function stats(id) {
        const rows=new Map(attempts.filter(row=>row.user_id===id).map(row=>[row.round,row]));
        let score=0,hits=0,streak=0,bestStreak=0,elapsed=0,timed=0;
        for (let index=0;index<closed;index++) {
          const correct=Boolean(rows.get(index)?.correct);
          score+=rows.get(index)?.points ?? 0;
          const ms=rows.get(index)?.elapsed_ms;
          if (ms!=null) {elapsed+=Number(ms);timed+=1;}
          hits+=Number(correct);
          streak=correct?streak+1:0;
          bestStreak=Math.max(bestStreak,streak);
        }
        return {score,hits,streak,bestStreak,meanMs:timed?Math.round(elapsed/timed):null};
      }
      const ranking = players.map(row => ({id:row.user_id,name:row.name,avatar:row.avatar,...stats(row.user_id),place:row.place,
        level:row.user_id===match.player_b && bot ? bot.level : player(row).level,
        answered:current.some(response=>response.user_id===row.user_id),
        roundCorrect:phase==='reveal'&&!finished ? current.some(response=>response.user_id===row.user_id&&response.correct) : undefined,
        left:Boolean(row.left_at),eliminated:row.eliminated !== null,self:row.user_id===user.id})).sort((a,b) =>
        finished ? (a.place ?? 99)-(b.place ?? 99) || b.score-a.score : b.score-a.score);
      const own=ranking.find(row=>row.self);
      const rival = ranking.find(row => !row.self);
      const previous = attempts.filter(row=>row.round===round-1).sort((a,b)=>Number(a.created_at)-Number(b.created_at))[0];
      const reward = finished ? await tx.one('SELECT xp FROM battle_rewards WHERE battle_id=? AND user_id=?',match.id,user.id) : null;
      function correction(item,index) {
        const response=attempts.find(row=>row.round===index&&row.user_id===user.id);
        const other=attempts.find(row=>row.round===index&&row.user_id===rival?.id);
        return {...visible(item),accepted:item.accepted ?? [item.solution],explanation:item.explanation,own:response?.selection ?? null,
          rival:other?.selection ?? null,correct:Boolean(response?.correct),rivalCorrect:Boolean(other?.correct),points:response?.points ?? 0};
      }
      const visibleQuestion=phase==='answer'||phase==='reveal'||!phase;
      const personalBest=finished && !reason && !!own.score ? await tx.one(`SELECT MAX(p.score) AS score FROM battle_players p
        JOIN battles b ON b.id=p.battle_id WHERE p.user_id=? AND b.id<>? AND b.created_at<? AND b.finished_at IS NOT NULL
        AND b.finish_reason IS NULL AND b.mode=? AND b.subject=? AND b.round=? AND b.round_ms=?`,
        user.id,match.id,match.created_at,match.mode,match.subject,round,roundTime) : null;
      const friend=finished && !bot && players.length===2 && rival ? await tx.one(
        "SELECT sender FROM social_links WHERE sender=? AND recipient=? AND kind='accepted'",user.id,rival.id) : null;
      return {id:match.id,round,total:items.length,deadline,serverNow:now,finished,mode:match.mode,reason,roundTime,closed,
        adventure:bot?await adventureSpecial(tx,'battle',match.id):null,
        format:botFormats[config.format]?.label??null,
        cup:config.cup??null,
        phase:finished?'finished':phase??'answer',
        phaseTime:phase==='spinning'?spinTime:phase==='ready'?spinWait:phase==='reveal'?revealTime:roundTime,
        categories:wheel?categories:[],category:finished||phase==='ready'?null:items[round].subject,
        feedback:!finished && phase==='reveal'?correction(items[round],round):null,
        personalBest:personalBest?.score!=null && own.score>Number(personalBest.score),rematchTarget:friend?rival.id:null,subject:match.subject,
        bot:bot ? {id:bot.id,name:bot.name,level:bot.level,answered:current.some(row=>row.user_id===match.player_b)} : null,
        review:finished ? items.slice(0,closed).map(correction) : null,
        score:own.score,rivalScore:rival?.score ?? 0,rivalName:rival?.name ?? 'Jogador',ranking,reward:reward?.xp ?? 0,
        coins:bot && reward?.xp ? 5 : 0,unlocks:finished?JSON.parse(me.unlocks ?? '[]'):[],
        waiting:!active(me) || own.answered,left:Boolean(me.left_at),eliminated:me.eliminated !== null,
        selection:current.find(row=>row.user_id===user.id)?.selection ?? null,
        question:!finished && visibleQuestion ? visible(items[round]) : null,
        outcome:finished ? reason==='abandoned' ? 'Partida encerrada' : me.place===1 && !me.tied ? 'Vitória' : me.tied && me.place===1 ? 'Empate' : 'Derrota' : null,
        previous:round ? {correct:attempts.some(row => row.user_id===user.id && row.round===round-1 && row.correct),
          first:players.find(item => item.user_id===previous?.user_id)?.name ?? null,
          answer:items[round-1].alternatives[items[round-1].solution],explanation:items[round-1].explanation} : null,
        recipients:changed || finished && !match.finished_at ? players.map(row => row.user_id) : []};
    });
    const {recipients,...view} = result;
    if (recipients.length) notify(recipients);
    return view;
  }
  route('GET','/api/battles/:id',ctx => battle(ctx,null));
  route('POST','/api/battles/:id/spin',ctx => battle(ctx,'spin'));
  route('POST','/api/battles/:id/answer',ctx => battle(ctx,'answer'));
  route('POST','/api/battles/:id/leave',ctx => battle(ctx,'leave'));
}
