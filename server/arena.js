import { randomBytes, randomUUID } from 'node:crypto';
import { activeMatch,openBattle } from './battles.js';
import { notifyActivity } from './connections.js';

export function mountArena({route,db,check,field,requireUser,subjects,notify,limit}) {
  async function active(tx,first,second) {
    return await activeMatch(tx,first) || await activeMatch(tx,second);
  }
  async function available(tournament,user,required = false) {
    const member = await db.one('SELECT user_id FROM tournament_members WHERE tournament_id=? AND user_id=?',tournament.id,user.id);
    check(tournament.scope === user.demo && (member || !required && !tournament.code),'Torneio não encontrado.',404);
    return Boolean(member);
  }
  async function event(id) {
    const tournament = await db.one('SELECT * FROM tournaments WHERE id=?',id);
    check(tournament,'Torneio não encontrado.',404);
    return tournament;
  }
  route('GET','/api/arena',async ({user}) => {
    requireUser(user);
    const tournaments = await db.all(`SELECT t.id,t.name,t.subject,t.phase,t.capacity,
      (SELECT COUNT(*) FROM tournament_members m WHERE m.tournament_id=t.id) AS members
      FROM tournaments t WHERE t.scope=? AND (t.code IS NULL OR EXISTS (SELECT 1 FROM tournament_members m WHERE m.tournament_id=t.id AND m.user_id=?))
      ORDER BY t.created_at DESC LIMIT 30`,user.demo,user.id);
    const invites = await db.all(`SELECT c.id,c.recipient,c.sender,c.subject,c.phase,c.battle_id,u.name
      FROM friendly_challenges c JOIN users u ON u.id=CASE WHEN c.sender=? THEN c.recipient ELSE c.sender END
      WHERE (c.sender=? OR c.recipient=?) AND c.created_at>=? ORDER BY c.created_at DESC LIMIT 20`,user.id,user.id,user.id,Date.now()-86400000);
    return {tournaments,invites,actor:user.id};
  });
  route('POST','/api/arena',async ({user,body}) => {
    requireUser(user);
    const name = field(body.name,'Nome do torneio',3,90);
    const subject = body.subject || '';
    check(!subject || subjects.includes(subject),'Disciplina inválida.');
    if (subject) {
      const count = await db.one("SELECT COUNT(*) AS n FROM questions WHERE status='published' AND subject=?",subject);
      check(Number(count.n)>=5,'Selecione uma disciplina com pelo menos cinco questões.');
    }
    const career = body.career || '';
    check(!career || await db.one('SELECT id FROM careers WHERE id=?',career),'Carreira inválida.');
    check(!career || user.career === career,'O organizador deve ter selecionado a carreira do torneio no perfil.');
    const count = Number(body.capacity);
    check([2,4,8].includes(count),'Escolha duas, quatro ou oito vagas.');
    const code = body.private === true ? randomBytes(5).toString('hex') : null;
    const id = randomUUID();
    await db.transaction(async tx => {
      await tx.run("INSERT INTO tournaments VALUES (?,?,?,?,?,?,?,?,'open',0,?)",id,user.id,name,subject,career,user.demo,code,count,Date.now());
      await tx.run('INSERT INTO tournament_members VALUES (?,?,?)',id,user.id,Date.now());
    });
    return {id};
  });
  async function join(user,tournament) {
    check(tournament.scope === user.demo,'Torneio não encontrado.',404);
    check(!tournament.career || tournament.career === user.career,'Este torneio é reservado à carreira escolhida.');
    await db.transaction(async tx => {
      await tx.run('UPDATE tournaments SET round=round WHERE id=?',tournament.id);
      const current = await tx.one('SELECT phase,capacity FROM tournaments WHERE id=?',tournament.id);
      if (await tx.one('SELECT user_id FROM tournament_members WHERE tournament_id=? AND user_id=?',tournament.id,user.id)) return;
      const total = await tx.one('SELECT COUNT(*) AS n FROM tournament_members WHERE tournament_id=?',tournament.id);
      check(current.phase === 'open' && Number(total.n) < current.capacity,'As inscrições estão encerradas.');
      await tx.run('INSERT INTO tournament_members VALUES (?,?,?)',tournament.id,user.id,Date.now());
    });
    return {id:tournament.id};
  }
  route('POST','/api/arena/join-code',async ({user,body}) => {
    requireUser(user);
    const code = field(body.code,'Código',10,10).toLowerCase();
    const tournament = await db.one('SELECT * FROM tournaments WHERE code=?',code);
    check(tournament,'Código inválido.',404);
    return join(user,tournament);
  });
  route('POST','/api/arena/:id/join',async ({user,params}) => {
    requireUser(user);
    const tournament = await event(params.id);
    await available(tournament,user);
    return join(user,tournament);
  });
  async function makeRound(tx,id,round,members) {
    for (let slot = 0; slot < members.length / 2; slot += 1) {
      await tx.run('INSERT INTO tournament_fixtures (tournament_id,round,slot,a,b) VALUES (?,?,?,?,?)',
        id,round,slot,members[slot*2],members[slot*2+1]);
    }
  }
  route('POST','/api/arena/:id/start',async ({user,params}) => {
    requireUser(user);
    const tournament = await event(params.id);
    check(tournament.host === user.id,'Somente o organizador pode iniciar o torneio.',403);
    await db.transaction(async tx => {
      check(await tx.run("UPDATE tournaments SET phase='running',round=1 WHERE id=? AND phase='open'",tournament.id),'O torneio já foi iniciado.');
      const members = await tx.all('SELECT user_id FROM tournament_members WHERE tournament_id=? ORDER BY joined_at,user_id',tournament.id);
      check(members.length === tournament.capacity,'Aguarde preencher todas as vagas.');
      await makeRound(tx,tournament.id,1,members.map(item => item.user_id));
    });
    return {ok:true};
  });
  async function synchronize(tournament) {
    if (tournament.phase !== 'running') return;
    await db.transaction(async tx => {
      await tx.run('UPDATE tournaments SET round=round WHERE id=?',tournament.id);
      const current = await tx.one('SELECT phase,round FROM tournaments WHERE id=?',tournament.id);
      if (current.phase !== 'running') return;
      const fixtures = await tx.all(`SELECT f.*, b.finished_at FROM tournament_fixtures f LEFT JOIN battles b ON b.id=f.battle_id
        WHERE f.tournament_id=? AND f.round=? ORDER BY f.slot`,tournament.id,current.round);
      for (const fixture of fixtures) {
        if (fixture.resolved) continue;
        if (fixture.a && fixture.b && !fixture.finished_at) continue;
        const winner = fixture.finished_at ?
          await tx.one('SELECT user_id FROM battle_players WHERE battle_id=? AND place=1 AND tied=0 AND left_at IS NULL',fixture.battle_id) : null;
        if (fixture.a && fixture.b && !winner) {
          await tx.run('UPDATE tournament_fixtures SET battle_id=NULL WHERE tournament_id=? AND round=? AND slot=?',
            tournament.id,current.round,fixture.slot);
          continue;
        }
        fixture.winner = !fixture.a || !fixture.b ? fixture.a ?? fixture.b : winner.user_id;
        fixture.resolved = 1;
        await tx.run('UPDATE tournament_fixtures SET winner=?,resolved=1 WHERE tournament_id=? AND round=? AND slot=?',
          fixture.winner,tournament.id,current.round,fixture.slot);
      }
      if (!fixtures.length || fixtures.some(item => !item.resolved)) return;
      if (fixtures.length === 1) await tx.run("UPDATE tournaments SET phase='complete' WHERE id=?",tournament.id);
      else {
        await makeRound(tx,tournament.id,current.round+1,fixtures.map(item => item.winner));
        await tx.run('UPDATE tournaments SET round=round+1 WHERE id=?',tournament.id);
      }
    });
  }
  route('GET','/api/arena/:id',async ({user,params}) => {
    requireUser(user);
    const tournament = await event(params.id);
    const member = await available(tournament,user);
    await synchronize(tournament);
    const updated = await event(params.id);
    const fixtures = await db.all(`SELECT f.*, a.name AS name_a,b.name AS name_b,w.name AS winner_name FROM tournament_fixtures f
      LEFT JOIN users a ON a.id=f.a LEFT JOIN users b ON b.id=f.b LEFT JOIN users w ON w.id=f.winner
      WHERE f.tournament_id=? ORDER BY f.round,f.slot`,tournament.id);
    const participants = await db.all(`SELECT u.name FROM tournament_members m JOIN users u ON u.id=m.user_id
      WHERE m.tournament_id=? ORDER BY m.joined_at`,tournament.id);
    return {event:{...updated,code:member ? updated.code : null},fixtures,participants,member,actor:user.id};
  });
  route('POST','/api/arena/:id/play',async ({user,params}) => {
    requireUser(user);
    const tournament = await event(params.id);
    await available(tournament,user,true);
    await synchronize(tournament);
    const result = await db.transaction(async tx => {
      await tx.run('UPDATE battle_lock SET id=id WHERE id=1');
      await tx.run('UPDATE tournaments SET round=round WHERE id=?',tournament.id);
      const running = await tx.one("SELECT round FROM tournaments WHERE id=? AND phase='running'",tournament.id);
      check(running,'O torneio não tem rodada em andamento.');
      const fixture = await tx.one(`SELECT * FROM tournament_fixtures WHERE tournament_id=? AND round=? AND resolved=0 AND (a=? OR b=?)`,
        tournament.id,running.round,user.id,user.id);
      check(fixture,'Você não tem partida nesta rodada.',404);
      if (fixture.battle_id) return {id:fixture.battle_id,ids:[]};
      check(!await active(tx,fixture.a,fixture.b),'Um dos jogadores já está em outra partida.');
      const id = await openBattle(tx,fixture.a,fixture.b,tournament.subject);
      check(id,'O banco deste torneio precisa de cinco questões publicadas.');
      await tx.run('UPDATE tournament_fixtures SET battle_id=? WHERE tournament_id=? AND round=? AND slot=?',id,tournament.id,running.round,fixture.slot);
      return {id,ids:[fixture.a,fixture.b]};
    });
    if (result.ids.length) notify(result.ids);
    return {id:result.id};
  });

  route('POST','/api/arena/challenges',async ({user,body}) => {
    requireUser(user);
    const target = field(body.target,'Amigo',3,60);
    check(await limit('duel-invite:' + user.id,12,3600000),'Limite de convites atingido.',429);
    const subject = body.subject || '';
    check(!subject || subjects.includes(subject),'Disciplina inválida.');
    check(await db.one("SELECT sender FROM social_links WHERE sender=? AND recipient=? AND kind='accepted'",user.id,target),'Adicione o jogador como amigo antes de desafiá-lo.',403);
    const id = randomUUID();
    await db.transaction(async tx => {
      await tx.run('UPDATE users SET xp=xp WHERE id=?',user.id);
      check(!await tx.one("SELECT id FROM friendly_challenges WHERE sender=? AND recipient=? AND phase='open' AND created_at>=?",
        user.id,target,Date.now()-86400000),'Já há um convite aberto para este amigo.',409);
      await tx.run("INSERT INTO friendly_challenges VALUES (?,?,?,?,'open',?,NULL)",id,user.id,target,subject,Date.now());
      await notifyActivity(tx,target,user.id,'match',user.name + ' convidou você para um duelo.','arena','duel:' + id);
    });
    return {id};
  });
  route('POST','/api/arena/challenges/:id',async ({user,params,body}) => {
    requireUser(user);
    const result = await db.transaction(async tx => {
      await tx.run('UPDATE battle_lock SET id=id WHERE id=1');
      const invite = await tx.one("SELECT * FROM friendly_challenges WHERE id=? AND recipient=? AND phase='open' AND created_at>=?",
        params.id,user.id,Date.now()-86400000);
      check(invite,'Convite não encontrado.',404);
      if (body.accept !== true) {
        await tx.run("UPDATE friendly_challenges SET phase='declined' WHERE id=?",invite.id);
        return {id:null};
      }
      check(await tx.one("SELECT sender FROM social_links WHERE sender=? AND recipient=? AND kind='accepted'",user.id,invite.sender),'Convite indisponível.',403);
      check(!await active(tx,invite.sender,user.id),'Um dos jogadores já está em outra partida.');
      const id = await openBattle(tx,invite.sender,user.id,invite.subject);
      check(id,'O filtro precisa de cinco questões publicadas.');
      await tx.run("UPDATE friendly_challenges SET phase='accepted',battle_id=? WHERE id=?",id,invite.id);
      await notifyActivity(tx,invite.sender,user.id,'match',user.name + ' aceitou o duelo.','duelo/' + id,'accepted-duel:' + id);
      return {id,sender:invite.sender};
    });
    if (result.id) notify([result.sender,user.id]);
    return {id:result.id};
  });
}
