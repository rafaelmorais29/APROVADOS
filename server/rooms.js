import { randomBytes,randomUUID } from 'node:crypto';
import { activeMatch,battleModes,openBattle } from './battles.js';
import { areFriends,hasBlock,notifyActivity } from './connections.js';

export function mountRooms({route,db,check,field,requireUser,subjects,notify,limit}) {
  async function room(code,user,actor = db) {
    const found = await actor.one('SELECT * FROM multiplayer_rooms WHERE code=? AND scope=?',code.toLowerCase(),user.demo);
    check(found && found.host && !await hasBlock(actor,user.id,found.host),'Sala indisponível.',404);
    return found;
  }
  const enrolled = (writer,id,user) => writer.one('SELECT user_id FROM room_members WHERE room_id=? AND user_id=?',id,user);
  route('GET','/api/rooms',async ({user}) => {
    requireUser(user);
    return { modes:battleModes,rooms:await db.all(`SELECT r.name,r.code,r.mode,r.battle_id,r.created_at,
      (SELECT COUNT(*) FROM room_members m WHERE m.room_id=r.id) AS members
      FROM multiplayer_rooms r JOIN room_members n ON n.room_id=r.id WHERE n.user_id=? ORDER BY r.created_at DESC LIMIT 20`,user.id)};
  });
  route('POST','/api/rooms',async ({user,body}) => {
    requireUser(user);
    check(await limit('room:' + user.id,10,3600000),'Limite de salas atingido.',429);
    const name = field(body.name,'Sala',3,80);
    const mode = body.mode ?? 'standard';
    const capacity = Number(body.capacity);
    const subject = body.subject || '';
    check(Object.hasOwn(battleModes,mode) && Number.isInteger(capacity) && capacity>=2 && capacity<=6 &&
      (!subject || subjects.includes(subject)),'Modo, disciplina ou capacidade inválidos.');
    const code = randomBytes(5).toString('hex');
    const id = randomUUID();
    await db.transaction(async tx => {
      await tx.run('INSERT INTO multiplayer_rooms VALUES (?,?,?,?,?,?,?,?,NULL,?)',id,code,user.id,user.demo,name,mode,subject,capacity,Date.now());
      await tx.run('INSERT INTO room_members VALUES (?,?,?)',id,user.id,Date.now());
    });
    return {code};
  });
  route('GET','/api/rooms/:code',async ({user,params}) => {
    requireUser(user);
    const row = await room(params.code,user);
    const member = Boolean(await enrolled(db,row.id,user.id));
    const host = row.host === user.id;
    const members = member ? await db.all(`SELECT u.id,u.name,u.avatar FROM room_members m JOIN users u ON u.id=m.user_id
      WHERE m.room_id=? ORDER BY m.joined_at,u.id`,row.id) : [];
    const friends = host && !row.battle_id ? await db.all(`SELECT u.id,u.name,u.username FROM social_links l JOIN users u ON u.id=l.recipient
      WHERE l.sender=? AND l.kind='accepted' AND u.suspended=0 ORDER BY u.name LIMIT 50`,user.id) : [];
    return { room:{code:row.code,name:row.name,mode:row.mode,subject:row.subject,capacity:row.capacity,battle:member ? row.battle_id : null,
      started:Boolean(row.battle_id)},member,host,members,friends };
  });
  route('POST','/api/rooms/:code/join',async ({user,params}) => {
    requireUser(user);
    await db.transaction(async tx => {
      const row = await room(params.code,user,tx);
      await tx.run('UPDATE multiplayer_rooms SET capacity=capacity WHERE id=?',row.id);
      if (await enrolled(tx,row.id,user.id)) return;
      const current = await tx.one('SELECT battle_id,capacity FROM multiplayer_rooms WHERE id=?',row.id);
      const members = await tx.all('SELECT user_id FROM room_members WHERE room_id=?',row.id);
      check(!current.battle_id && members.length<current.capacity,'A sala está cheia ou a partida já começou.');
      for (const item of members) check(!await hasBlock(tx,user.id,item.user_id),'Sala indisponível.',404);
      await tx.run('INSERT INTO room_members VALUES (?,?,?)',row.id,user.id,Date.now());
    });
    return {ok:true};
  });
  route('POST','/api/rooms/:code/invite',async ({user,params,body}) => {
    requireUser(user);
    const row = await room(params.code,user);
    check(row.host===user.id && !row.battle_id,'Somente o anfitrião pode convidar nesta sala.',403);
    const recipient = field(body.target,'Amigo',3,64);
    check(await areFriends(db,user.id,recipient),'Escolha alguém da sua lista de amigos.',403);
    check(await limit('room-invite:' + user.id,20,3600000),'Limite de convites atingido.',429);
    await notifyActivity(db,recipient,user.id,'match',user.name + ' convidou você para uma sala.','sala/' + row.code,'room:' + row.id);
    return {ok:true};
  });
  route('POST','/api/rooms/:code/start',async ({user,params}) => {
    requireUser(user);
    const result = await db.transaction(async tx => {
      await tx.run('UPDATE battle_lock SET id=id WHERE id=1');
      const row = await room(params.code,user,tx);
      check(row.host===user.id,'Somente o anfitrião pode iniciar.',403);
      await tx.run('UPDATE multiplayer_rooms SET capacity=capacity WHERE id=?',row.id);
      const current = await tx.one('SELECT battle_id FROM multiplayer_rooms WHERE id=?',row.id);
      if (current.battle_id) return {id:current.battle_id,ids:[]};
      const players = (await tx.all(`SELECT m.user_id FROM room_members m JOIN users u ON u.id=m.user_id WHERE m.room_id=? AND u.suspended=0
        ORDER BY m.joined_at,m.user_id`,row.id)).map(item => item.user_id);
      check(players.length>=2,'Aguarde pelo menos dois participantes.');
      for (const [index,id] of players.entries()) {
        check(!await activeMatch(tx,id),'Alguém da sala está em outra partida.');
        for (const other of players.slice(index+1)) check(!await hasBlock(tx,id,other),'Há jogadores incompatíveis na sala.');
      }
      const id = await openBattle(tx,players[0],players[1],row.subject,{players,mode:row.mode});
      check(id,'O banco ainda não tem questões suficientes para este filtro.');
      await tx.run('UPDATE multiplayer_rooms SET battle_id=? WHERE id=?',id,row.id);
      for (const recipient of players.filter(player => player!==user.id)) {
        await notifyActivity(tx,recipient,user.id,'match','A partida da sua sala começou.','duelo/' + id,'battle-start:' + id);
      }
      return {id,ids:players};
    });
    notify(result.ids);
    return {id:result.id};
  });
  route('DELETE','/api/rooms/:code',async ({user,params}) => {
    requireUser(user);
    await db.transaction(async tx => {
      const row = await room(params.code,user,tx);
      await tx.run('UPDATE multiplayer_rooms SET capacity=capacity WHERE id=?',row.id);
      const current = await tx.one('SELECT battle_id FROM multiplayer_rooms WHERE id=?',row.id);
      check(!current.battle_id,'Sua partida já começou.');
      await tx.run('DELETE FROM room_members WHERE room_id=? AND user_id=?',row.id,user.id);
      if (row.host===user.id) {
        const successor = await tx.one('SELECT user_id FROM room_members WHERE room_id=? ORDER BY joined_at,user_id LIMIT 1',row.id);
        if (successor) await tx.run('UPDATE multiplayer_rooms SET host=? WHERE id=?',successor.user_id,row.id);
        else await tx.run('DELETE FROM multiplayer_rooms WHERE id=?',row.id);
      }
    });
    return {ok:true};
  });
}
