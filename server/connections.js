import { randomUUID } from 'node:crypto';
import { dashboard,player } from './progress.js';

export const notificationKinds = ['friend','match','group','challenge','achievement','comment','reaction','league','season'];
export const visibilityOptions = ['public','friends','private'];
const onlineWindow = 120000;

export async function hasBlock(db,first,second) {
  if (!first || !second || first === second) return false;
  return Boolean(await db.one(`SELECT sender FROM social_links WHERE kind='block' AND
    ((sender=? AND recipient=?) OR (sender=? AND recipient=?))`,first,second,second,first));
}
export async function areFriends(db,first,second) {
  if (!first || !second) return false;
  return Boolean(await db.one("SELECT sender FROM social_links WHERE kind='accepted' AND sender=? AND recipient=?",first,second));
}
export function presence(row,viewer,friend) {
  const allowed = viewer === row.id || row.presence_access === 'public' || row.presence_access === 'friends' && friend;
  return allowed && Number(row.last_seen) ? {online:Date.now()-Number(row.last_seen)<onlineWindow,lastSeen:Number(row.last_seen)} : null;
}
export function privacy(row) {
  return {profile:row.profile_access, presence:row.presence_access, stats:row.stats_access,
    ranking:Boolean(row.ranking_visible),autoShare:Boolean(row.auto_share), notificationOff:JSON.parse(row.notification_off)};
}
export async function notifyActivity(db,user,actor,category,title,path,key) {
  if (user === actor || await hasBlock(db,user,actor)) return false;
  const recipient = await db.one('SELECT notification_off,suspended FROM users WHERE id=?',user);
  if (!recipient || recipient.suspended || JSON.parse(recipient.notification_off).includes(category)) return false;
  return Boolean(await db.run(`INSERT INTO activity_notifications
    (id,user_id,actor_id,category,title,path,event_key,created_at) VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(user_id,event_key) DO NOTHING`,
    randomUUID(),user,actor,category,title,path,key,Date.now()));
}
export async function earnAchievement(db,user,code,label,icon) {
  const created = await db.run('INSERT INTO earned_achievements VALUES (?,?,?,?,?) ON CONFLICT DO NOTHING',user,code,label,icon,Date.now());
  if (!created) return false;
  const row = await db.one('SELECT auto_share FROM users WHERE id=?',user);
  await notifyActivity(db,user,null,'achievement','Nova conquista: ' + label,'perfil','achievement:' + code);
  if (row.auto_share) await db.run(`INSERT INTO social_posts (id,user_id,content,milestone,created_at,audience)
    VALUES (?,?,?,?,?,'friends')`,randomUUID(),user,'Conquista desbloqueada no APROVADOS.',label,Date.now());
  return true;
}
export async function studyMilestones(tx,user,delta) {
  const row=await tx.one('SELECT xp FROM users WHERE id=?',user);
  const before=Math.floor((row.xp-delta)/200);
  const after=Math.floor(row.xp/200);
  if (after>before) await earnAchievement(tx,user,'level-'+(after+1),'Nível '+(after+1),'zap');
  const counts=await tx.one('SELECT COUNT(*) AS total,COUNT(DISTINCT CASE WHEN correct=1 THEN question_id END) AS correct FROM answers WHERE user_id=?',user);
  if (Number(counts.correct)===1) await earnAchievement(tx,user,'first-correct','Primeiro acerto','target');
  if (Number(counts.total)===10) await earnAchievement(tx,user,'ten-answers','Dez questões','book');
}

export function mountConnections({route,db,check,requireUser}) {
  route('GET','/api/social/privacy',async ({user}) => privacy(requireUser(user)));
  route('PUT','/api/social/privacy',async ({user,body}) => {
    requireUser(user);
    const off = body.notificationOff ?? JSON.parse(user.notification_off);
    check(['profile','presence','stats'].every(key => visibilityOptions.includes(body[key])) &&
      typeof body.ranking === 'boolean' && typeof body.autoShare === 'boolean','Preferências inválidas.');
    check(Array.isArray(off) && off.length <= notificationKinds.length && off.every(key => notificationKinds.includes(key)),'Categoria inválida.');
    await db.run(`UPDATE users SET profile_access=?,presence_access=?,stats_access=?,ranking_visible=?,auto_share=?,notification_off=? WHERE id=?`,
      body.profile,body.presence,body.stats,Number(body.ranking),Number(body.autoShare),JSON.stringify([...new Set(off)]),user.id);
    return privacy(await db.one('SELECT * FROM users WHERE id=?',user.id));
  });
  route('POST','/api/social/presence',async ({user}) => {
    requireUser(user);
    await db.run('UPDATE users SET last_seen=? WHERE id=? AND last_seen<?',Date.now(),user.id,Date.now()-20000);
    return {ok:true};
  });
  async function profileFor(viewer,key) {
    const row = await db.one('SELECT * FROM users WHERE (id=? OR username=?) AND demo=? AND suspended=0',
      key,key.toLowerCase(),viewer?.demo ?? 0);
    check(row && !await hasBlock(db,viewer?.id,row.id),'Perfil indisponível.',404);
    const self = viewer?.id === row.id;
    const friend = await areFriends(db,viewer?.id,row.id);
    const allowed = access => self || access === 'public' || access === 'friends' && friend;
    check(allowed(row.profile_access),'Perfil indisponível.',404);
    const mascot = await db.one('SELECT equipped FROM mascot_profiles WHERE user_id=?',row.id);
    const summary = {id:row.id,name:row.name,username:row.username,avatar:row.avatar,bio:'',career:'',
      contest:'',subjects:[],mascot:mascot?.equipped ?? 'starter',presence:presence(row,viewer?.id,friend),friend};
    if (allowed(row.stats_access)) {
      Object.assign(summary,{bio:row.bio,career:row.career,contest:row.contest,subjects:JSON.parse(row.subjects)});
      const stats = await dashboard(db,row);
      const results = await db.one(`SELECT COUNT(*) AS matches,SUM(CASE WHEN m.place=1 AND m.tied=0 THEN 1 ELSE 0 END) AS wins
        FROM battle_players m JOIN battles b ON b.id=m.battle_id WHERE m.user_id=? AND b.finished_at IS NOT NULL`,row.id);
      const level = player(row);
      const month = dayPrefix();
      const xp = await db.one('SELECT COALESCE(SUM(xp),0) AS total FROM answers WHERE user_id=? AND created_at>=?',row.id,month);
      const levels = ['Bronze','Prata','Ouro','Platina','Diamante','Mestre'];
      Object.assign(summary,{stats:{level:level.level,xp:level.xp,patent:level.patent,
        league:levels[[0,75,225,450,750,1200].filter(value => Number(xp.total)>=value).length-1],
        accuracy:stats.accuracy,total:stats.total,week:stats.week,achievements:stats.achievements,streak:stats.streak,
        wins:Number(results.wins),matches:Number(results.matches)}});
    }
    return summary;
  }
  route('GET','/api/social/profiles/:id',async ({user,params,url}) => {
    const profile = await profileFor(user,params.id);
    if (!user || !profile.stats || url.searchParams.get('compare') !== '1') return {profile};
    return {profile,comparison:(await profileFor(user,user.id)).stats};
  });
  route('GET','/api/notifications',async ({user,url}) => {
    requireUser(user);
    const offset = Number(url.searchParams.get('offset') || 0);
    check(Number.isSafeInteger(offset) && offset >= 0,'Página inválida.');
    const filters = `n.user_id=? AND (n.actor_id IS NULL OR NOT EXISTS(SELECT 1 FROM social_links l WHERE l.kind='block' AND
      ((l.sender=n.user_id AND l.recipient=n.actor_id) OR (l.sender=n.actor_id AND l.recipient=n.user_id))))`;
    const off = JSON.parse(user.notification_off);
    const visible = off.length ? ' AND n.category NOT IN (' + off.map(() => '?').join(',') + ')' : '';
    const rows = await db.all('SELECT n.id,n.category,n.title,n.path,n.created_at,n.read_at FROM activity_notifications n WHERE ' +
      filters + visible + ' ORDER BY n.created_at DESC,n.id LIMIT 26 OFFSET ?',user.id,...off,offset);
    const unread = await db.one('SELECT COUNT(*) AS count FROM activity_notifications n WHERE ' + filters + visible + ' AND n.read_at IS NULL',
      user.id,...off);
    return {items:rows.slice(0,25),next:rows.length>25 ? offset+25 : null,unread:Number(unread.count),categories:notificationKinds};
  });
  route('PUT','/api/notifications/read',async ({user,body}) => {
    requireUser(user);
    check(body.all === true || typeof body.id === 'string','Notificação inválida.');
    if (body.all === true) await db.run('UPDATE activity_notifications SET read_at=? WHERE user_id=? AND read_at IS NULL',Date.now(),user.id);
    else await db.run('UPDATE activity_notifications SET read_at=? WHERE id=? AND user_id=? AND read_at IS NULL',Date.now(),body.id,user.id);
    return {ok:true};
  });
}
function dayPrefix() {
  const text = new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(Date.now());
  return Date.parse(text.slice(0,7) + '-01T00:00:00-03:00');
}
