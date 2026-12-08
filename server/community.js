import { randomUUID } from 'node:crypto';
import { dashboard } from './progress.js';
import { boards, regions } from './content.js';
import { notifyActivity, presence, visibilityOptions } from './connections.js';
import { emblems } from './groups.js';

const exclusion = `NOT EXISTS(SELECT 1 FROM social_links b WHERE b.kind='block' AND
  ((b.sender=? AND b.recipient=u.id) OR (b.sender=u.id AND b.recipient=?)))`;
const roster = ['admin','editor','moderator','student'];
const audience = `(p.user_id=? OR p.audience='public' OR p.audience='friends' AND EXISTS (
  SELECT 1 FROM social_links a WHERE a.kind='accepted' AND a.sender=? AND a.recipient=p.user_id))`;

export async function audit(tx,actor,action,target) {
  await tx.run('INSERT INTO audit_log VALUES (?,?,?,?,?)',randomUUID(),actor,action,target,Date.now());
}
export function mountCommunity({route,db,check,field,requireUser,requireAdmin,subjects,limit}) {
  function moderation(user) {
    check(['admin','moderator'].includes(requireUser(user).role),'Acesso restrito à moderação.',403);
  }
  async function available(target,user) {
    return target !== user.id && await db.one(`SELECT u.id FROM users u WHERE u.id=? AND u.demo=? AND u.suspended=0
      AND ${exclusion}`,target,user.demo,user.id,user.id);
  }
  route('GET','/api/social',async ({user,url}) => {
    requireUser(user);
    const q = (url.searchParams.get('q') ?? '').trim().slice(0,40).toLowerCase();
    const offset = Number(url.searchParams.get('offset') || 0);
    check(Number.isSafeInteger(offset) && offset >= 0,'Página inválida.');
    const friendsOnly = url.searchParams.get('filter') === 'friends';
    const search = q.length >= 2 ? await db.all(`SELECT u.id,u.name,u.username,u.avatar FROM users u WHERE
      u.id<>? AND u.demo=? AND u.suspended=0 AND (LOWER(u.name) LIKE ? OR u.username LIKE ? OR u.id=?)
      AND (u.profile_access='public' OR EXISTS(SELECT 1 FROM social_links a WHERE a.kind='accepted' AND a.sender=? AND a.recipient=u.id))
      AND ${exclusion} ORDER BY u.name LIMIT 15`,user.id,user.demo,'%' + q + '%','%' + q + '%',q,user.id,user.id,user.id) : [];
    const relationships = await db.all(`SELECT l.sender,l.recipient,l.kind,u.id,u.name,u.username,u.avatar,u.last_seen,u.presence_access FROM social_links l
      JOIN users u ON u.id=CASE WHEN l.sender=? THEN l.recipient ELSE l.sender END
      WHERE (l.sender=? AND l.kind IN ('friend','follow','accepted','block') OR (l.recipient=? AND l.kind='friend')) AND u.suspended=0
      ORDER BY l.created_at DESC LIMIT 40`,user.id,user.id,user.id);
    const extras = friendsOnly ? " AND (p.user_id=? OR EXISTS(SELECT 1 FROM social_links l WHERE l.kind='accepted' AND l.sender=? AND l.recipient=p.user_id))" : '';
    const posts = await db.all(`SELECT p.*,u.name,u.username,u.avatar,
      (SELECT COUNT(*) FROM social_likes l WHERE l.post_id=p.id) AS likes,
      CASE WHEN EXISTS (SELECT 1 FROM social_likes l WHERE l.post_id=p.id AND l.user_id=?) THEN 1 ELSE 0 END AS liked
      FROM social_posts p JOIN users u ON u.id=p.user_id
      WHERE u.demo=? AND u.suspended=0 AND ${exclusion} AND ${audience}${extras}
      ORDER BY p.created_at DESC,p.id LIMIT 26 OFFSET ?`,user.id,user.demo,user.id,user.id,user.id,user.id,
        ...(friendsOnly ? [user.id,user.id] : []),offset);
    const page = posts.slice(0,25);
    if (page.length) {
      const ids = page.map(post => post.id);
      const slots = ids.map(() => '?').join(',');
      const comments = await db.all(`SELECT * FROM (SELECT c.id,c.post_id,c.user_id,c.content,c.created_at,u.name,
        ROW_NUMBER() OVER(PARTITION BY c.post_id ORDER BY c.created_at DESC,c.id) AS ordinal
        FROM social_comments c JOIN users u ON u.id=c.user_id WHERE c.post_id IN (${slots}) AND u.suspended=0 AND ${exclusion}) x
        WHERE ordinal<=12 ORDER BY created_at DESC`,...ids,user.id,user.id);
      const reactions = await db.all(`SELECT r.post_id,r.emoji,COUNT(*) AS count,
        MAX(CASE WHEN r.user_id=? THEN 1 ELSE 0 END) AS mine
        FROM social_reactions r JOIN users u ON u.id=r.user_id WHERE r.post_id IN (${slots}) AND ${exclusion}
        GROUP BY r.post_id,r.emoji`,user.id,...ids,user.id,user.id);
      for (const post of page) {
        post.comments = comments.filter(row => row.post_id === post.id);
        post.reactions = reactions.filter(row => row.post_id === post.id);
      }
    }
    return {search,relationships:relationships.map(({last_seen,presence_access,...row}) => ({...row,
      presence:presence({id:row.id,last_seen,presence_access},user.id,row.kind === 'accepted')})),
      posts:page,next:posts.length>25 ? offset+25 : null,actor:user.id};
  });
  route('PUT','/api/social/links/:id',async ({user,body,params}) => {
    requireUser(user);
    const target = params.id;
    const kind = body.kind;
    check(['friend','follow','block','accepted','reject'].includes(kind) && typeof body.active === 'boolean','Ação inválida.');
    if (kind === 'friend' && body.active) check(await limit('friend:' + user.id,8,3600000),'Limite de convites atingido. Tente mais tarde.',429);
    if (body.active) {
      check(await available(target,user),'Usuário indisponível.',404);
      if (kind === 'accepted') check(await db.one("SELECT sender FROM social_links WHERE sender=? AND recipient=? AND kind='friend'",target,user.id),'Convite inexistente.',404);
    }
    await db.transaction(async tx => {
      if (body.active && kind === 'block') await tx.run(`DELETE FROM social_links WHERE
        (sender=? AND recipient=?) OR (sender=? AND recipient=?)`,user.id,target,target,user.id);
      if (kind === 'reject') {
        await tx.run("DELETE FROM social_links WHERE sender=? AND recipient=? AND kind='friend'",target,user.id);
        return;
      }
      if (body.active && kind === 'accepted') {
        check(await tx.run("DELETE FROM social_links WHERE sender=? AND recipient=? AND kind='friend'",target,user.id),'Convite inexistente.',404);
        await tx.run("DELETE FROM social_links WHERE sender=? AND recipient=? AND kind='friend'",user.id,target);
        await tx.run("INSERT INTO social_links VALUES (?,?,'accepted',?) ON CONFLICT DO NOTHING",target,user.id,Date.now());
      }
      if (body.active) {
        const changed = await tx.run('INSERT INTO social_links VALUES (?,?,?,?) ON CONFLICT DO NOTHING',user.id,target,kind,Date.now());
        if (changed && ['friend','accepted'].includes(kind)) await notifyActivity(tx,target,user.id,'friend',
          (kind === 'friend' ? 'Solicitação de amizade de ' : 'Amizade aceita por ') + user.name,'feed',
          kind + ':' + user.id + ':' + Math.floor(Date.now()/86400000));
      }
      else if (kind === 'accepted') await tx.run(`DELETE FROM social_links WHERE kind='accepted' AND
        ((sender=? AND recipient=?) OR (sender=? AND recipient=?))`,user.id,target,target,user.id);
      else await tx.run('DELETE FROM social_links WHERE sender=? AND recipient=? AND kind=?',user.id,target,kind);
    });
    return {ok:true};
  });
  route('POST','/api/social/posts',async ({user,body}) => {
    requireUser(user);
    const content = field(body.content,'Publicação',3,800);
    const milestone = field(body.milestone ?? '','Conquista',0,100);
    if (milestone) check((await dashboard(db,user)).achievements.some(item => item.name === milestone),'Esta conquista ainda não está disponível.');
    const id = randomUUID();
    const visibility = body.audience ?? 'public';
    check(visibilityOptions.includes(visibility),'Visibilidade inválida.');
    await db.run('INSERT INTO social_posts (id,user_id,content,milestone,created_at,audience) VALUES (?,?,?,?,?,?)',
      id,user.id,content,milestone,Date.now(),visibility);
    return {id};
  });
  route('POST','/api/social/share',async ({user,body}) => {
    requireUser(user);
    const visibility=body.audience;
    check(visibilityOptions.includes(visibility),'Escolha quem pode ver este resultado.');
    const key=field(body.id,'Atividade',3,64);
    let title;
    let result;
    if (body.type==='battle') {
      const row=await db.one(`SELECT p.place,p.score,b.finish_reason FROM battle_players p JOIN battles b ON b.id=p.battle_id
        WHERE p.user_id=? AND b.id=? AND b.finished_at IS NOT NULL`,user.id,key);
      check(row,'Partida indisponível.',404);
      title='Resultado multiplayer';
      result='Terminei em '+row.place+'º lugar, com '+row.score+' pontos.';
    } else {
      check(body.type==='assessment','Atividade inválida.');
      const row=await db.one('SELECT grade,correct,items,mode FROM assessments WHERE id=? AND user_id=? AND finish_at IS NOT NULL',key,user.id);
      check(row,'Sessão indisponível.',404);
      title=({exam:'Simulado concluído',board:'Treino por banca concluído',survival:'Recorde de Sobrevivência'})[row.mode];
      result='Concluí a sessão com '+row.correct+' de '+JSON.parse(row.items).length+' acertos e '+row.grade+' pontos.';
    }
    const id=randomUUID();
    await db.run('INSERT INTO social_posts (id,user_id,content,milestone,created_at,audience) VALUES (?,?,?,?,?,?)',id,user.id,result,title,Date.now(),visibility);
    return {id};
  });
  async function readable(id,user) {
    const post = await db.one(`SELECT p.* FROM social_posts p JOIN users u ON u.id=p.user_id
      WHERE p.id=? AND u.demo=? AND u.suspended=0 AND ${exclusion} AND ${audience}`,id,user.demo,user.id,user.id,user.id,user.id);
    check(post,'Publicação indisponível.',404);
    return post;
  }
  route('POST','/api/social/posts/:id/comments',async ({user,params,body}) => {
    requireUser(user);
    const post = await readable(params.id,user);
    const id = randomUUID();
    await db.transaction(async tx => {
      await tx.run('INSERT INTO social_comments VALUES (?,?,?,?,?)',id,params.id,user.id,field(body.content,'Comentário',2,500),Date.now());
      await notifyActivity(tx,post.user_id,user.id,'comment',user.name + ' comentou sua publicação.','feed','comment:' + id);
    });
    return {ok:true};
  });
  route('PUT','/api/social/posts/:id/like',async ({user,params,body}) => {
    requireUser(user);
    const post = await readable(params.id,user);
    check(typeof body.liked === 'boolean','Ação inválida.');
    if (body.liked) await db.transaction(async tx => {
      const changed = await tx.run('INSERT INTO social_likes VALUES (?,?) ON CONFLICT DO NOTHING',params.id,user.id);
      if (changed) await notifyActivity(tx,post.user_id,user.id,'reaction',user.name + ' curtiu sua publicação.','feed','like:' + params.id + ':' + user.id);
    });
    else await db.run('DELETE FROM social_likes WHERE post_id=? AND user_id=?',params.id,user.id);
    return {ok:true};
  });
  route('PUT','/api/social/posts/:id/reaction',async ({user,params,body}) => {
    requireUser(user);
    const post = await readable(params.id,user);
    check(body.emoji === '' || ['🎉','💜','👏','🚀','💡'].includes(body.emoji),'Reação inválida.');
    await db.transaction(async tx => {
      if (!body.emoji) await tx.run('DELETE FROM social_reactions WHERE post_id=? AND user_id=?',params.id,user.id);
      else {
        await tx.run('INSERT INTO social_reactions VALUES (?,?,?) ON CONFLICT (post_id,user_id) DO UPDATE SET emoji=excluded.emoji',
          params.id,user.id,body.emoji);
        await notifyActivity(tx,post.user_id,user.id,'reaction',user.name + ' reagiu à sua publicação.','feed','reaction:' + params.id + ':' + user.id);
      }
    });
    return {ok:true};
  });
  route('POST','/api/social/posts/:id/report',async ({user,params,body}) => {
    requireUser(user);
    await readable(params.id,user);
    await db.run(`INSERT INTO social_reports VALUES (?,?,?,?,?) ON CONFLICT (post_id,user_id)
      DO UPDATE SET reason=excluded.reason,created_at=excluded.created_at`,randomUUID(),params.id,user.id,field(body.reason,'Motivo',8,500),Date.now());
    return {ok:true};
  });
  route('DELETE','/api/social/posts/:id',async ({user,params}) => {
    requireUser(user);
    const post = await db.one('SELECT user_id FROM social_posts WHERE id=?',params.id);
    check(post,'Publicação indisponível.',404);
    if (post.user_id !== user.id) moderation(user);
    await db.transaction(async tx => {
      await tx.run('DELETE FROM social_posts WHERE id=?',params.id);
      await audit(tx,user.id,'remove_post',params.id);
    });
    return {ok:true};
  });
  route('GET','/api/social/moderation',async ({user}) => {
    moderation(user);
    return {reports:await db.all(`SELECT r.id,r.reason,r.post_id,p.content,u.username FROM social_reports r
      JOIN social_posts p ON p.id=r.post_id JOIN users u ON u.id=p.user_id ORDER BY r.created_at DESC LIMIT 100`)};
  });
  route('DELETE','/api/social/moderation/:id',async ({user,params}) => {
    moderation(user);
    await db.transaction(async tx => {
      await tx.run('DELETE FROM social_reports WHERE id=?',params.id);
      await audit(tx,user.id,'close_social_report',params.id);
    });
    return {ok:true};
  });
  route('POST','/api/groups',async ({user,body}) => {
    requireUser(user);
    const name = field(body.name,'Nome do grupo',3,70);
    const description = field(body.description,'Descrição',8,350);
    const career = await db.one('SELECT id FROM careers WHERE id=?',body.career || '');
    check(career,'Carreira inválida.');
    const specialty = body.specialty || '';
    const value = field(body.value ?? '','Categoria',0,120);
    const visibility = body.visibility || 'public';
    const emblem = body.emblem || 'book';
    const weekly = Number(body.weeklyGoal ?? 30);
    check(['public','private'].includes(visibility) && emblems.includes(emblem) && Number.isInteger(weekly) && weekly>=5 && weekly<=50000,'Dados do grupo inválidos.');
    const valid = ({
      '':() => !value, region:() => regions.includes(value), subject:() => subjects.includes(value), board:() => boards.includes(value),
      contest:() => db.one('SELECT id FROM contests WHERE id=?',value),
      notice:() => db.one('SELECT id FROM notices WHERE id=? AND user_id=?',value,user.id)
    })[specialty];
    check(Object.hasOwn({'':1,region:1,subject:1,board:1,contest:1,notice:1},specialty) && await valid(),'Categoria do grupo inválida.');
    const id = randomUUID();
    await db.transaction(async tx => {
      await tx.run('INSERT INTO groups (id,name,career,description,specialty,specialty_value,scope,owner,visibility,emblem,weekly_goal) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
        id,name,career.id,description,specialty,value,user.demo,user.id,visibility,emblem,weekly);
      await tx.run("INSERT INTO group_members (group_id,user_id,joined_at,role) VALUES (?,?,?,'owner')",id,user.id,Date.now());
    });
    return {id};
  });
  route('GET','/api/admin/users',async ({user,url}) => {
    requireAdmin(user);
    const q = '%' + (url.searchParams.get('q') ?? '').trim().slice(0,80).toLowerCase() + '%';
    const offset = Number(url.searchParams.get('offset') ?? 0);
    check(Number.isSafeInteger(offset) && offset >= 0,'Página inválida.');
    const users = await db.all(`SELECT id,name,username,email,role,verified,suspended,xp,created_at,policy_version,accepted_at
      FROM users WHERE demo=0 AND role<>'bot' AND (LOWER(name) LIKE ? OR username LIKE ? OR email LIKE ?) ORDER BY created_at DESC LIMIT 41 OFFSET ?`,q,q,q,offset);
    return {users:users.slice(0,40),next:users.length>40 ? offset+40 : null,
      metrics:await db.one(`SELECT COUNT(*) AS total, SUM(CASE WHEN suspended=1 THEN 1 ELSE 0 END) AS suspended,
        SUM(CASE WHEN EXISTS (SELECT 1 FROM sessions s WHERE s.user_id=users.id AND s.expires_at>?) THEN 1 ELSE 0 END) AS active
        FROM users WHERE demo=0 AND role<>'bot'`,Date.now()),
      audit:await db.all('SELECT action,target,created_at FROM audit_log ORDER BY created_at DESC LIMIT 20')};
  });
  route('PATCH','/api/admin/users/:id',async ({user,body,params}) => {
    requireAdmin(user);
    const id = params.id;
    check(id !== user.id,'Você pode editar sua identificação no perfil.');
    const name = field(body.name,'Nome',2,80);
    check(roster.includes(body.role) && typeof body.suspended === 'boolean','Permissão inválida.');
    await db.transaction(async tx => {
      check(await tx.run("UPDATE users SET name=?,role=?,suspended=? WHERE id=? AND demo=0 AND role<>'bot'",
        name,body.role,Number(body.suspended),id),'Usuário não encontrado.',404);
      if (body.suspended) await tx.run('DELETE FROM sessions WHERE user_id=?',id);
      await audit(tx,user.id,'update_user',id);
    });
    return {ok:true};
  });
  route('POST','/api/admin/contests',ctx => editContest(ctx,null));
  route('PUT','/api/admin/contests/:id',ctx => editContest(ctx,ctx.params.id));
  async function editContest({user,body},id) {
    requireAdmin(user);
    const name = field(body.name,'Nome do concurso',3,150);
    const description = field(body.description,'Descrição',5,600);
    check(await db.one('SELECT id FROM careers WHERE id=?',body.career ?? ''),'Carreira inválida.');
    check(Array.isArray(body.positions) && body.positions.length && body.positions.length <= 30,'Informe de um a 30 cargos.');
    const positions = [...new Set(body.positions.map(item => field(item,'Cargo',2,120)))];
    const today = new Date().toISOString().slice(0,10);
    const identifier = id ?? randomUUID();
    await db.transaction(async tx => {
      if (id) check(await tx.run('UPDATE contests SET name=?,description=?,positions=?,updated_at=? WHERE id=? AND career=?',
        name,description,JSON.stringify(positions),today,id,body.career),'Concurso não encontrado ou autorize a carreira original.',404);
      else await tx.run('INSERT INTO contests VALUES (?,?,?,?,?,?)',identifier,body.career,name,description,JSON.stringify(positions),today);
      await audit(tx,user.id,'save_contest',identifier);
    });
    return {id:identifier};
  }
}
