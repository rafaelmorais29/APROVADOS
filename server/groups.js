import { randomUUID } from 'node:crypto';
import { areFriends,hasBlock,notifyActivity } from './connections.js';
import { dayKey,dayOffset } from './progress.js';

export const emblems = ['book','cap','shield','target','star','trophy','users'];
export function mountGroups({route,db,check,field,requireUser,limit}) {
  async function group(writer,id,user) {
    const row = await writer.one('SELECT * FROM groups WHERE id=? AND (scope=-1 OR scope=?)',id,user.demo);
    check(row && !await hasBlock(writer,row.owner,user.id),'Grupo indisponível.',404);
    return row;
  }
  const membership = (tx,id,user) => tx.one('SELECT role FROM group_members WHERE group_id=? AND user_id=?',id,user);
  async function moderator(tx,id,user) {
    const row = await group(tx,id,user);
    const member = await membership(tx,id,user.id);
    check(row.owner===user.id || member?.role==='moderator' || ['admin','moderator'].includes(user.role),'Acesso restrito à moderação do grupo.',403);
    return row;
  }
  async function focusState(tx,id,user) {
    const room=await tx.one('SELECT id,title,starts_at,ends_at FROM group_focus_sessions WHERE group_id=? AND ends_at>? ORDER BY ends_at DESC LIMIT 1',id,Date.now());
    if(!room) return null;
    const members=await tx.one(`SELECT COUNT(*) AS n,SUM(CASE WHEN p.user_id=? THEN 1 ELSE 0 END) AS joined FROM group_focus_members p
      JOIN group_members m ON m.user_id=p.user_id AND m.group_id=? JOIN users u ON u.id=p.user_id WHERE p.session_id=? AND u.suspended=0`,user.id,id,room.id);
    return {...room,participants:Number(members.n),joined:Boolean(Number(members.joined)),serverNow:Date.now()};
  }
  route('GET','/api/groups/:id',async ({user,params,url}) => {
    requireUser(user);
    const id=params.id;
    const row=await group(db,id,user);
    const member=await membership(db,id,user.id);
    const request=await db.one('SELECT kind FROM group_requests WHERE group_id=? AND user_id=?',id,user.id);
    const info={id:row.id,name:row.name,description:row.description,emblem:row.emblem,visibility:row.visibility,weeklyGoal:row.weekly_goal};
    if (!member) return {group:info,member:false,request:request?.kind ?? null,messages:[],members:[],ranking:[],events:[]};
    const offset=Number(url.searchParams.get('offset') || 0);
    check(Number.isSafeInteger(offset) && offset>=0,'Página inválida.');
    const noBlock=`NOT EXISTS(SELECT 1 FROM social_links l WHERE l.kind='block' AND
      ((l.sender=? AND l.recipient=u.id) OR (l.recipient=? AND l.sender=u.id)))`;
    const messages=await db.all(`SELECT m.id,m.user_id,m.content,m.created_at,u.name,u.avatar FROM group_messages m JOIN users u ON u.id=m.user_id
      WHERE m.group_id=? AND u.suspended=0 AND ${noBlock} ORDER BY m.created_at DESC,m.id LIMIT 26 OFFSET ?`,id,user.id,user.id,offset);
    const members=await db.all(`SELECT u.id,u.name,u.username,u.avatar,m.role FROM group_members m JOIN users u ON u.id=m.user_id
      WHERE m.group_id=? AND u.suspended=0 AND ${noBlock} ORDER BY u.name LIMIT 100`,id,user.id,user.id);
    const today=dayKey(Date.now());
    const dateStart=Date.parse(dayOffset(today,-((new Date(today+'T12:00:00Z').getUTCDay()+6)%7))+'T00:00:00-03:00');
    const score=await db.all(`SELECT u.id,u.name,COUNT(DISTINCT a.question_id) AS score FROM answers a
      JOIN users u ON u.id=a.user_id JOIN group_members m ON m.user_id=u.id
      WHERE m.group_id=? AND a.created_at>=? AND a.created_at>=m.joined_at AND a.correct=1 AND u.suspended=0 AND
      u.ranking_visible=1 AND ${noBlock} GROUP BY u.id,u.name ORDER BY score DESC,u.name LIMIT 100`,id,dateStart,user.id,user.id);
    const staff=row.owner===user.id || member.role==='moderator' || ['admin','moderator'].includes(user.role);
    return {group:info,actor:user.id,member:true,owner:row.owner===user.id,staff,request:null,messages:messages.slice(0,25),next:messages.length>25?offset+25:null,
      members,ranking:score,progress:score.reduce((sum,item)=>sum+Number(item.score),0),focus:await focusState(db,id,user),
      pending:staff ? await db.all(`SELECT r.user_id,u.name FROM group_requests r JOIN users u ON u.id=r.user_id
        WHERE r.group_id=? AND r.kind='request' ORDER BY r.requested_at LIMIT 30`,id) : [],
      reports:staff ? await db.all(`SELECT r.message_id,r.reason,m.content FROM group_reports r JOIN group_messages m ON m.id=r.message_id
        WHERE m.group_id=? ORDER BY r.created_at DESC LIMIT 30`,id) : [],
      friends:staff ? await db.all(`SELECT u.id,u.name FROM social_links l JOIN users u ON u.id=l.recipient WHERE l.sender=? AND l.kind='accepted'
        AND u.suspended=0 AND NOT EXISTS (SELECT 1 FROM group_members m WHERE m.group_id=? AND m.user_id=u.id) ORDER BY u.name LIMIT 40`,user.id,id) : [],
      events:await db.all(`SELECT e.id,e.title FROM study_events e JOIN event_members m ON m.event_id=e.id WHERE e.group_id=? AND m.user_id=?
        ORDER BY e.starts_at DESC LIMIT 15`,id,user.id)};
  });
  route('PATCH','/api/groups/:id/goal',async ({user,params,body})=>{
    requireUser(user);
    const row=await moderator(db,params.id,user);
    const goal=Number(body.weeklyGoal);
    check(Number.isInteger(goal)&&goal>=5&&goal<=50000,'Informe uma meta entre 5 e 50.000 acertos.');
    await db.run('UPDATE groups SET weekly_goal=? WHERE id=?',goal,row.id);
    return {weeklyGoal:goal};
  });
  route('GET','/api/groups/:id/focus',async ({user,params})=>{
    requireUser(user);
    await group(db,params.id,user);
    check(await membership(db,params.id,user.id),'Grupo indisponível.',404);
    return {focus:await focusState(db,params.id,user)};
  });
  route('POST','/api/groups/:id/focus',async ({user,params,body})=>{
    requireUser(user);
    const row=await moderator(db,params.id,user);
    const title=field(body.title,'Objetivo da sessão',3,100);
    const minutes=Number(body.minutes);
    check(Number.isInteger(minutes)&&minutes>=10&&minutes<=120,'Escolha de 10 a 120 minutos.');
    return db.transaction(async tx=>{
      await tx.run('UPDATE groups SET weekly_goal=weekly_goal WHERE id=?',row.id);
      check(!await focusState(tx,row.id,user),'Já há uma sessão em andamento.',409);
      const id=randomUUID(),now=Date.now();
      await tx.run('INSERT INTO group_focus_sessions VALUES (?,?,?,?,?)',id,row.id,title,now,now+minutes*60000);
      await tx.run('INSERT INTO group_focus_members VALUES (?,?,?)',id,user.id,now);
      return {id};
    });
  });
  route('POST','/api/groups/:id/focus/:session/join',async ({user,params})=>{
    requireUser(user);
    await group(db,params.id,user);
    check(await membership(db,params.id,user.id),'Grupo indisponível.',404);
    const row=await db.one('SELECT id FROM group_focus_sessions WHERE id=? AND group_id=? AND ends_at>?',params.session,params.id,Date.now());
    check(row,'Sessão de foco encerrada ou indisponível.',404);
    await db.run('INSERT INTO group_focus_members VALUES (?,?,?) ON CONFLICT DO NOTHING',row.id,user.id,Date.now());
    return {ok:true};
  });
  route('POST','/api/groups/:id/messages',async ({user,params,body}) => {
    requireUser(user);
    await group(db,params.id,user);
    check(await membership(db,params.id,user.id),'Entre no grupo para publicar.',403);
    check(await limit('group-msg:'+user.id,20,60000),'Aguarde antes de enviar outra mensagem.',429);
    const content=field(body.content,'Mensagem',2,700);
    await db.run('INSERT INTO group_messages VALUES (?,?,?,?,?)',randomUUID(),params.id,user.id,content,Date.now());
    return {ok:true};
  });
  route('POST','/api/groups/:id/invite',async ({user,params,body}) => {
    requireUser(user);
    const row=await moderator(db,params.id,user);
    check(await areFriends(db,user.id,body.target) && !await hasBlock(db,user.id,body.target),'Escolha um amigo.',403);
    check(await limit('group-invite:'+user.id,12,3600000),'Limite de convites atingido.',429);
    await db.transaction(async tx => {
      await tx.run(`INSERT INTO group_requests VALUES (?,?,?,'invite') ON CONFLICT(group_id,user_id) DO UPDATE SET kind='invite'`,row.id,body.target,Date.now());
      await notifyActivity(tx,body.target,user.id,'group','Convite para o grupo ' + row.name + '.','grupo/' + row.id,'group-invite:' + row.id);
    });
    return {ok:true};
  });
  route('PUT','/api/groups/:id/members/:target',async ({user,params,body}) => {
    requireUser(user);
    const row=await moderator(db,params.id,user);
    const target=params.target;
    check(target!==row.owner,'O proprietário do grupo não pode ser alterado.');
    check(['approve','decline','remove','moderator','member'].includes(body.action),'Ação inválida.');
    if (['moderator','member'].includes(body.action)) check(row.owner===user.id,'Somente o proprietário altera permissões.',403);
    await db.transaction(async tx => {
      const applicant = body.action==='approve' ? await tx.one("SELECT user_id FROM group_requests WHERE group_id=? AND user_id=? AND kind='request'",row.id,target) : null;
      if (body.action==='approve') {
        check(applicant && !await hasBlock(tx,user.id,target),'Solicitação indisponível.',404);
        await tx.run("INSERT INTO group_members (group_id,user_id,joined_at,role) VALUES (?,?,?,'member') ON CONFLICT DO NOTHING",row.id,target,Date.now());
        await notifyActivity(tx,target,user.id,'group','Sua entrada em ' + row.name + ' foi aprovada.','grupo/' + row.id,'group-join:' + row.id);
      }
      if (['approve','decline'].includes(body.action)) await tx.run('DELETE FROM group_requests WHERE group_id=? AND user_id=?',row.id,target);
      if (body.action==='remove') await tx.run('DELETE FROM group_members WHERE group_id=? AND user_id=?',row.id,target);
      if (['moderator','member'].includes(body.action)) await tx.run('UPDATE group_members SET role=? WHERE group_id=? AND user_id=?',body.action,row.id,target);
    });
    return {ok:true};
  });
  route('POST','/api/groups/:id/messages/:message/report',async ({user,params,body}) => {
    requireUser(user);
    await group(db,params.id,user);
    check(await membership(db,params.id,user.id),'Acesso restrito ao grupo.',403);
    const row=await db.one('SELECT user_id FROM group_messages WHERE id=? AND group_id=?',params.message,params.id);
    check(row && !await hasBlock(db,user.id,row.user_id),'Mensagem indisponível.',404);
    await db.run('INSERT INTO group_reports VALUES (?,?,?,?) ON CONFLICT(message_id,user_id) DO UPDATE SET reason=excluded.reason',
      params.message,user.id,field(body.reason,'Motivo',8,500),Date.now());
    return {ok:true};
  });
  route('DELETE','/api/groups/:id/messages/:message',async ({user,params}) => {
    requireUser(user);
    await moderator(db,params.id,user);
    await db.run('DELETE FROM group_messages WHERE id=? AND group_id=?',params.message,params.id);
    return {ok:true};
  });
}
