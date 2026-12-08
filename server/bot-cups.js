import { randomUUID } from 'node:crypto';
import { activeMatch,openBattle } from './battles.js';
import { botId } from './opponents.js';
import { earnAchievement } from './connections.js';
import { playable } from './answer-keys.js';

const opponents=['luma','ravi','atlas'];
export function mountBotCups({route,db,check,requireUser,subjects,limit}) {
  function detail(row) {return {...row,rounds:opponents.length};}
  route('GET','/api/bot-cups',async ({user})=>{
    requireUser(user);
    return {cups:(await db.all('SELECT * FROM bot_cups WHERE user_id=? ORDER BY created_at DESC LIMIT 20',user.id)).map(detail)};
  });
  route('GET','/api/bot-cups/:id',async ({user,params})=>{
    requireUser(user);
    const row=await db.one('SELECT * FROM bot_cups WHERE id=? AND user_id=?',params.id,user.id);
    check(row,'Torneio individual não encontrado.',404);
    const games=await db.all(`SELECT m.stage,b.id,b.finished_at,p.score,p.place,p.tied,u.name AS rival FROM bot_cup_matches m
      JOIN battles b ON b.id=m.battle_id JOIN battle_players p ON p.battle_id=b.id AND p.user_id=?
      JOIN users u ON u.id=b.player_b WHERE m.cup_id=? ORDER BY m.stage`,user.id,row.id);
    return {cup:detail(row),games};
  });
  route('POST','/api/bot-cups',async ({user,body})=>{
    requireUser(user);
    const subject=body.subject||'';
    check(!subject||subjects.includes(subject),'Disciplina inválida.');
    check(await limit('bot-cup:'+user.id,6,3600000),'Limite de novos torneios atingido.',429);
    const pool=await db.one("SELECT COUNT(*) AS n FROM questions WHERE status='published' AND "+playable+(subject?' AND subject=?':''),...(subject?[subject]:[]));
    check(Number(pool.n)>=5,'São necessárias cinco questões para a disciplina do torneio.');
    const id=await db.transaction(async tx=>{
      await tx.run('UPDATE users SET xp=xp WHERE id=?',user.id);
      const ongoing=await tx.one("SELECT id FROM bot_cups WHERE user_id=? AND status='active' ORDER BY created_at DESC LIMIT 1",user.id);
      if(ongoing) return ongoing.id;
      const next=randomUUID();
      await tx.run('INSERT INTO bot_cups (id,user_id,subject,created_at) VALUES (?,?,?,?)',next,user.id,subject,Date.now());
      return next;
    });
    return {id};
  });
  route('POST','/api/bot-cups/:id/advance',async ({user,params,body})=>{
    requireUser(user);
    return db.transaction(async tx=>{
      await tx.run('UPDATE battle_lock SET id=id WHERE id=1');
      await tx.run('UPDATE bot_cups SET stage=stage WHERE id=? AND user_id=?',params.id,user.id);
      const cup=await tx.one('SELECT * FROM bot_cups WHERE id=? AND user_id=?',params.id,user.id);
      check(cup,'Torneio individual não encontrado.',404);
      if(cup.status!=='active'||body.stage!==cup.stage) return {status:cup.status,stage:cup.stage};
      const game=await tx.one(`SELECT b.id,b.finished_at,p.place,p.tied FROM bot_cup_matches m JOIN battles b ON b.id=m.battle_id
        JOIN battle_players p ON p.battle_id=b.id AND p.user_id=? WHERE m.cup_id=? AND m.stage=?`,user.id,cup.id,cup.stage);
      if(game) {
        if(!game.finished_at) return {battle:game.id};
        const won=game.place===1&&!game.tied;
        const stage=won?cup.stage+1:cup.stage;
        const status=won?(stage>=opponents.length?'won':'active'):'lost';
        await tx.run('UPDATE bot_cups SET stage=?,status=? WHERE id=?',stage,status,cup.id);
        if(status==='won') await earnAchievement(tx,user.id,'bot-cup','Campeão do torneio contra IA','trophy');
        return {stage,status};
      }
      check(!await activeMatch(tx,user.id),'Finalize a partida anterior para continuar o torneio.',409);
      const opponent=opponents[cup.stage];
      const battle=await openBattle(tx,user.id,botId(opponent),cup.subject,{mode:'bot',format:'duelo',opponent,count:5,seconds:20,time:20000,cup:cup.id});
      check(battle,'Banco insuficiente para continuar o torneio.');
      await tx.run('INSERT INTO bot_cup_matches VALUES (?,?,?)',cup.id,cup.stage,battle);
      return {battle};
    });
  });
}
