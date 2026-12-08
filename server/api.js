import { randomUUID } from 'node:crypto';
import { bootstrapAdmin, seed, subjects } from './seed.js';
import { dashboard, player } from './progress.js';
import { createServices, digest, passwordHash, passwordMatches, randomToken } from './security.js';
import { openDb } from './db.js';
import { boardProfiles, boards, contentMetrics, extraTopics, fingerprint, normalize, normalizeAlternative, regions, similarity } from './content.js';
import { mountAssessments } from './assessments.js';
import { mountStudies } from './studies.js';
import { mountAdventure } from './adventure.js';
import { mountBattles } from './battles.js';
import { audit, mountCommunity } from './community.js';
import { mountTutor } from './tutor.js';
import { mountCompetition } from './competition.js';
import { mountArena } from './arena.js';
import { hasBlock,mountConnections,notifyActivity,studyMilestones } from './connections.js';
import { mountRooms } from './rooms.js';
import { mountMascot } from './mascot.js';
import { mountEvents } from './events.js';
import { mountGroups } from './groups.js';
import { seedOpponents } from './opponents.js';
import { mountChallenges } from './missions.js';
import { seedKnowledge } from './knowledge-seed.js';
import { mountStudyGuide } from './study-guide.js';
import { answerKey,mountKeys,playable } from './answer-keys.js';
import { mountStudyRecords,rememberAnswer } from './study-records.js';
import { mountIntensive } from './intensive.js';
import { mountBotCups } from './bot-cups.js';

const day = 86400000;
const loginLife = 14 * day;
const policyVersion = '2026-12-07';
const difficulties = ['Fácil', 'Média', 'Difícil'];
const avatars = ['violet', 'pink', 'blue', 'green', 'amber'];
const experiences = ['Começando agora', 'Já estudo para concursos', 'Faço provas regularmente'];
const questionColumns = 'q.id, q.prompt, q.alternatives, q.subject, q.topic, q.subtopic, q.board, q.contest, q.year, q.difficulty, q.kind, q.source, q.origin, q.reference, q.style_board, q.license, q.reviewed_at, q.source_url, q.organization, q.position, q.key_state, q.reference_date';
const notDemo = " AND u.demo = 0";
class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
function check(condition, message, status = 400) {
  if (!condition) throw new HttpError(status, message);
}
function field(value, label, min, max) {
  check(typeof value === 'string' && value.trim().length >= min && value.trim().length <= max,
    label + ' deve ter entre ' + min + ' e ' + max + ' caracteres.');
  return value.trim();
}
function emailField(value) {
  const email = field(value, 'E-mail', 3, 254).toLowerCase();
  check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), 'Informe um e-mail válido.');
  return email;
}
function passwordField(value, min = 12) {
  check(typeof value === 'string' && value.length >= min && value.length <= 128, 'Informe uma senha com ' + min + ' a 128 caracteres.');
  return value;
}
function newPassword(body) {
  const password = passwordField(body.password);
  check(password === body.confirmPassword, 'As senhas precisam ser iguais.');
  check(/\p{L}/u.test(password) && /[^\p{L}\s]/u.test(password), 'Use letras e pelo menos um número ou símbolo na senha.');
  return password;
}
function usernameField(value) {
  const username = field(value, 'Nome de usuário', 3, 24).toLowerCase();
  check(/^[a-z0-9_-]+$/.test(username), 'Use letras, números, hífen ou sublinhado no usuário.');
  return username;
}
function viewUser(user) {
  const targets = user ? JSON.parse(user.target_contests) : [];
  return user ? {
    ...player(user), email: user.demo ? '' : user.email, bio: user.bio, contest: user.contest,
    contests: targets.length ? targets : [user.contest].filter(Boolean),
    subjects: JSON.parse(user.subjects), experience: user.experience, verified: Boolean(user.verified),
    demo: Boolean(user.demo), role: user.role, onboardingComplete: Boolean(user.onboarding_complete), region:user.region
  } : null;
}
const mapQuestion = row => ({ ...row, alternatives: JSON.parse(row.alternatives), favorite: Boolean(row.favorite) });
const mapCareer = row => ({ ...row, subjects: JSON.parse(row.subjects) });
const mapContest = row => ({ ...row, positions: JSON.parse(row.positions) });

export async function createApi(config) {
  const db = await openDb(config);
  const services = await createServices(config);
  await seed(db,config.seedDemo,config.seedAuthorial);
  await seedOpponents(db);
  await seedKnowledge(db,config.seedAuthorial);
  await bootstrapAdmin(db, config.env);
  await db.run('DELETE FROM sessions WHERE expires_at <= ?', Date.now());
  await db.run('DELETE FROM email_tokens WHERE expires_at <= ?', Date.now());
  const routes = [];

  function route(method, path, handler) { routes.push({ method, path, handler }); }
  function requireUser(user) { check(user, 'Entre na sua conta para continuar.', 401); return user; }
  function requireAdmin(user) { check(requireUser(user).role === 'admin', 'Acesso restrito à administração.', 403); }
  function requireEditor(user) { check(['admin','editor'].includes(requireUser(user).role),'Acesso restrito à equipe de conteúdo.',403); }
  const startAssessment=mountAssessments({route,db,check,requireUser,subjects,difficulties});
  mountAdventure({route,db,check,requireUser,startAssessment});
  mountChallenges({route,db,check,requireUser,startAssessment});
  mountStudies({route,db,config,check,field,requireUser,requireAdmin,subjects});
  mountBattles({route,db,check,requireUser,subjects,difficulties,boards,limit:services.limit,notify:ids => config.socket.notify(ids)});
  mountCommunity({route,db,check,field,requireUser,requireAdmin,subjects,limit:services.limit});
  mountConnections({route,db,check,requireUser});
  mountMascot({route,db,check,requireUser});
  mountEvents({route,db,check,field,requireUser,subjects,boards,limit:services.limit,env:config.env,startAssessment});
  mountGroups({route,db,check,field,requireUser,limit:services.limit});
  mountKeys({route,db,check,field,requireUser,requireEditor,audit});
  mountStudyGuide({route,db,check,requireUser});
  mountStudyRecords({route,db,check,field,requireUser});
  mountIntensive({route,db,check,field,requireUser,subjects,boards,startAssessment});
  mountBotCups({route,db,check,requireUser,subjects,limit:services.limit});
  mountTutor({route,db,config,check,field,requireUser,requireEditor,subjects,difficulties});
  mountCompetition({route,db,check,requireUser,seedDemo:config.seedDemo});
  mountArena({route,db,check,field,requireUser,subjects,notify:ids => config.socket.notify(ids),limit:services.limit});
  mountRooms({route,db,check,field,requireUser,subjects,notify:ids => config.socket.notify(ids),limit:services.limit});
  function cookie(token, age) {
    return 'aprovados_session=' + token + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + age + (config.secure ? '; Secure' : '');
  }
  async function userFor(token) {
    return token ? db.one(`SELECT u.* FROM users u JOIN sessions s ON s.user_id = u.id
      WHERE s.token = ? AND s.expires_at > ? AND u.suspended=0`, digest(token), Date.now()) : undefined;
  }
  async function signIn(ctx, user) {
    const token = randomToken();
    await db.transaction(async tx => {
      if (ctx.token) await tx.run('DELETE FROM sessions WHERE token = ?', digest(ctx.token));
      await tx.run('UPDATE users SET verified = verified WHERE id = ?', user.id);
      const current = await tx.one('SELECT password FROM users WHERE id = ? AND suspended=0', user.id);
      check(current?.password === user.password, 'Sessão alterada. Entre novamente.', 401);
      await tx.run(`INSERT INTO sessions VALUES (?,?,?) ON CONFLICT (user_id) DO UPDATE
        SET token = excluded.token, expires_at = excluded.expires_at`, digest(token), user.id, Date.now() + loginLife);
    });
    ctx.res.setHeader('Set-Cookie', cookie(token, loginLife / 1000));
    return { user: viewUser(user) };
  }
  async function sendLink(user, kind) {
    const token = randomToken();
    const verify = kind === 'verify';
    await db.run('INSERT INTO email_tokens VALUES (?,?,?,?)', digest(token), user.id, kind, Date.now() + (verify ? day : 3600000));
    const link = config.origin + '/#/' + (verify ? 'confirmar-email' : 'nova-senha') + '?token=' + token;
    await services.mail(user.email, verify ? 'Confirme seu e-mail no APROVADOS' : 'Recupere sua senha do APROVADOS',
      (verify ? 'Confirme seu endereço de e-mail neste link:' : 'Defina uma nova senha neste link:') + '\n\n' + link);
  }

  route('GET', '/api/health', async () => ({ ok: true }));
  route('GET', '/api/session', async ({ user }) => ({
    user:viewUser(user), demoEnabled:config.seedDemo,
    settings:user ? await db.one('SELECT theme,journey FROM user_settings WHERE user_id=?',user.id) ?? null : null
  }));
  route('POST', '/api/auth/username', async ({ body }) => ({
    available: !await db.one('SELECT id FROM users WHERE username = ?', usernameField(body.username))
  }));
  route('POST', '/api/auth/register', async ctx => {
    const { body } = ctx;
    const name = field(body.name, 'Nome', 2, 80);
    const username = usernameField(body.username);
    const email = emailField(body.email);
    const password = newPassword(body);
    check(body.accepted === true && body.policyVersion === policyVersion, 'Leia e aceite os termos de uso e a política de privacidade vigentes.');
    check(!await db.one('SELECT id FROM users WHERE username = ?', username), 'Este nome de usuário já está em uso.', 409);
    check(!await db.one('SELECT id FROM users WHERE email = ?', email), 'Este e-mail já está cadastrado. Você pode entrar ou recuperar a senha.', 409);
    const id = randomUUID();
    const now = Date.now();
    const inserted = await db.run(`INSERT INTO users (id,name,username,email,password,created_at,policy_version,accepted_at,onboarding_complete)
      VALUES (?,?,?,?,?,?,?,?,0) ON CONFLICT DO NOTHING`, id, name, username, email, await passwordHash(password), now, policyVersion, now);
    check(inserted, 'O e-mail ou nome de usuário já está em uso.', 409);
    const user = await db.one('SELECT * FROM users WHERE id = ?', id);
    let mailSent = true;
    try { await sendLink(user, 'verify'); }
    catch { mailSent = false; }
    return { ...(await signIn(ctx, user)), mailSent };
  });
  route('POST', '/api/auth/login', async ctx => {
    const identifier = field(ctx.body.identifier ?? ctx.body.email, 'E-mail ou nome de usuário', 1, 254).toLowerCase();
    const password = passwordField(ctx.body.password, 1);
    const user = await db.one("SELECT * FROM users WHERE (email = ? OR username = ?) AND demo = 0 AND role<>'bot'", identifier, identifier);
    check(await passwordMatches(password, user?.password), 'E-mail, nome de usuário ou senha inválidos.', 401);
    check(!user.suspended,'Esta conta está suspensa.',403);
    return signIn(ctx, user);
  });
  route('POST', '/api/auth/demo', async ctx => {
    check(config.seedDemo, 'Demonstração indisponível.', 404);
    if (ctx.user) return { user: viewUser(ctx.user) };
    const id = randomUUID();
    const username = 'visitante-' + id.slice(0, 13);
    await db.run(`INSERT INTO users (id,name,username,email,password,career,demo,verified,created_at)
      VALUES (?,?,?,?,?,'tribunais',1,1,?)`, id, 'Visitante', username, username + '@example.invalid', '!', Date.now());
    return signIn(ctx, await db.one('SELECT * FROM users WHERE id = ?', id));
  });
  route('POST', '/api/auth/logout', async ctx => {
    if (ctx.token) await db.run('DELETE FROM sessions WHERE token = ?', digest(ctx.token));
    ctx.res.setHeader('Set-Cookie', cookie('', 0));
    return { ok: true };
  });
  route('POST', '/api/auth/resend', async ({ user }) => {
    requireUser(user);
    if (!user.verified) await sendLink(user, 'verify');
    return { ok: true };
  });
  route('POST', '/api/auth/forgot', async ({ body }) => {
    const user = await db.one('SELECT * FROM users WHERE email = ? AND demo = 0', emailField(body.email));
    if (user) {
      try { await sendLink(user, 'reset'); }
      catch { console.error('Falha ao encaminhar recuperação de senha ao serviço de e-mail.'); }
    }
    return { ok: true };
  });
  async function useEmailToken(body, kind) {
    const token = digest(field(body.token, 'Código', 43, 43));
    const nextPassword = kind === 'reset' ? await passwordHash(newPassword(body)) : null;
    await db.transaction(async tx => {
      const link = await tx.one('SELECT user_id FROM email_tokens WHERE token = ? AND kind = ? AND expires_at > ?', token, kind, Date.now());
      check(link, 'Link inválido ou expirado.', 400);
      await tx.run('UPDATE users SET verified = verified WHERE id = ?', link.user_id);
      check(await tx.run('DELETE FROM email_tokens WHERE token = ?', token), 'Link já utilizado.');
      if (nextPassword) {
        await tx.run('UPDATE users SET password = ? WHERE id = ?', nextPassword, link.user_id);
        await tx.run('DELETE FROM sessions WHERE user_id = ?', link.user_id);
      } else {
        await tx.run('UPDATE users SET verified = 1 WHERE id = ?', link.user_id);
      }
      await tx.run('DELETE FROM email_tokens WHERE user_id = ? AND kind = ?', link.user_id, kind);
    });
    return { ok: true };
  }
  route('POST', '/api/auth/verify', ({ body }) => useEmailToken(body, 'verify'));
  route('POST', '/api/auth/reset', ({ body }) => useEmailToken(body, 'reset'));

  route('PATCH', '/api/profile', async ({ user, body }) => {
    requireUser(user);
    const name = field(body.name, 'Nome', 2, 80);
    const bio = field(body.bio ?? '', 'Biografia', 0, 350);
    const career = field(body.career ?? '', 'Carreira', 0, 40);
    const targets = body.contests ?? [body.contest].filter(Boolean);
    const avatar = body.avatar ?? user.avatar;
    const experience = body.experience ?? '';
    const selected = body.subjects ?? [];
    const region = body.region ?? user.region;
    check(region === '' || regions.includes(region),'Estado inválido.');
    check(avatars.includes(avatar), 'Escolha um avatar válido.');
    check(experience === '' || experiences.includes(experience), 'Experiência inválida.');
    check(Array.isArray(selected) && selected.length <= subjects.length && selected.every(item => subjects.includes(item)),
      'Selecione disciplinas válidas.');
    check(!career || await db.one('SELECT id FROM careers WHERE id = ?', career), 'Carreira inválida.');
    check(Array.isArray(targets) && targets.length <= 20 &&
      targets.every(id => typeof id === 'string' && id.length > 0 && id.length <= 60), 'Selecione concursos válidos.');
    const contests = [...new Set(targets)];
    if (contests.length) {
      const match = await db.all('SELECT id FROM contests WHERE career = ? AND id IN (' +
        contests.map(() => '?').join(',') + ')', career, ...contests);
      check(match.length === contests.length, 'Selecione concursos da carreira escolhida.');
    }
    await db.run('UPDATE users SET name=?,bio=?,career=?,contest=?,target_contests=?,subjects=?,experience=?,avatar=?,region=?,onboarding_complete=1 WHERE id=?',
      name,bio,career,contests[0] ?? '',JSON.stringify(contests),JSON.stringify([...new Set(selected)]),experience,avatar,region,user.id);
    return { user: viewUser(await db.one('SELECT * FROM users WHERE id = ?', user.id)) };
  });
  route('DELETE', '/api/profile', async ({ user, body, res }) => {
    requireUser(user);
    if (!user.demo) check(await passwordMatches(passwordField(body.password, 1), user.password), 'Senha inválida.', 403);
    await db.run('DELETE FROM users WHERE id = ?', user.id);
    res.setHeader('Set-Cookie', cookie('', 0));
    return { ok: true };
  });

  route('GET', '/api/catalog', async () => ({
    careers: (await db.all('SELECT * FROM careers ORDER BY name')).map(mapCareer),
    contests: (await db.all('SELECT * FROM contests ORDER BY name')).map(mapContest),
    subjects, experiences, avatars, difficulties,
    boardDirectory: boards, taxonomy: extraTopics, boardProfiles, regions,
    topics: await db.all("SELECT DISTINCT subject, topic FROM questions WHERE status = 'published' ORDER BY topic"),
    positions: (await db.all("SELECT DISTINCT position FROM questions WHERE status='published' AND position<>'' ORDER BY position")).map(row=>row.position),
    organizations: (await db.all("SELECT DISTINCT organization FROM questions WHERE status='published' AND organization<>'' ORDER BY organization")).map(row=>row.organization),
    boards: (await db.all("SELECT DISTINCT board FROM questions WHERE status = 'published' AND board <> '' ORDER BY board")).map(item => item.board),
    years: (await db.all("SELECT DISTINCT year FROM questions WHERE status = 'published' AND year IS NOT NULL ORDER BY year DESC")).map(item => item.year)
  }));
  route('GET', '/api/content/references', async () => ({
    sources: await db.all('SELECT * FROM content_references ORDER BY board,label')
  }));
  route('GET', '/api/careers/:id', async ({ params, user }) => {
    const career = await db.one('SELECT * FROM careers WHERE id = ?', params.id);
    check(career, 'Carreira não encontrada.', 404);
    const related = await db.one("SELECT COUNT(*) AS total FROM questions WHERE status = 'published' AND subject IN (" +
      JSON.parse(career.subjects).map(() => '?').join(',') + ')', ...JSON.parse(career.subjects));
    const leaderboard = await db.all('SELECT u.* FROM users u WHERE u.career = ? AND u.xp > 0 AND u.ranking_visible=1 AND u.suspended=0' +
      (config.seedDemo && (user?.demo || !user) ? ' AND u.demo = 1' : notDemo) + ' ORDER BY u.xp DESC, u.id LIMIT 5', career.id);
    return { career: mapCareer(career), contests: (await db.all('SELECT * FROM contests WHERE career = ? ORDER BY name', career.id)).map(mapContest),
      count: Number(related.total), ranking: leaderboard.map(player) };
  });
  route('GET', '/api/questions', async ({ url, user }) => {
    const values = [];
    const conditions = ["q.status = 'published'"];
    if (!url.searchParams.get('key_state')) conditions.push("q.key_state NOT IN ('annulled','preliminary')");
    for (const key of ['id','subject','topic','subtopic','contest','board','year','difficulty','organization','position','key_state']) {
      const input = url.searchParams.get(key);
      if (!input) continue;
      if (key === 'year') check(/^\d{4}$/.test(input), 'Ano inválido.');
      conditions.push('q.' + key + ' = ?');
      values.push(key === 'year' ? Number(input) : input);
    }
    if (url.searchParams.get('career')) {
      const career = await db.one('SELECT subjects FROM careers WHERE id = ?', url.searchParams.get('career'));
      check(career, 'Carreira inválida.');
      const list = JSON.parse(career.subjects);
      conditions.push('q.subject IN (' + list.map(() => '?').join(',') + ')');
      values.push(...list);
    }
    const mode = url.searchParams.get('mode');
    if (mode==='resolved') {
      requireUser(user);
      conditions.push('EXISTS(SELECT 1 FROM answers a WHERE a.user_id=? AND a.question_id=q.id)');
      values.push(user.id);
    }
    if (mode === 'favorites' || mode === 'errors') {
      requireUser(user);
      if (mode === 'favorites') conditions.push('f.user_id IS NOT NULL');
      else {
        conditions.push('0 = (SELECT a.correct FROM answers a WHERE a.user_id = ? AND a.question_id = q.id ORDER BY a.created_at DESC, a.id DESC LIMIT 1)');
        values.push(user.id);
      }
    }
    const offset = Number(url.searchParams.get('offset') ?? 0);
    check(Number.isSafeInteger(offset) && offset >= 0, 'Página inválida.');
    const actor = user?.id ?? '';
    const rows = await db.all(`SELECT ${questionColumns}, CASE WHEN f.user_id IS NULL THEN 0 ELSE 1 END AS favorite,
      COALESCE(n.content,'') AS note, CASE WHEN EXISTS (SELECT 1 FROM answers a WHERE a.user_id=? AND a.question_id=q.id) THEN 1 ELSE 0 END AS answered
      FROM questions q LEFT JOIN favorites f ON f.question_id=q.id AND f.user_id=?
      LEFT JOIN study_notes n ON n.question_id=q.id AND n.user_id=?
      WHERE ${conditions.join(' AND ')} ORDER BY q.subject, q.id LIMIT 26 OFFSET ?`, actor,actor,actor,...values,offset);
    return { questions: rows.slice(0, 25).map(mapQuestion), next: rows.length > 25 ? offset + 25 : null };
  });
  async function activeQuestion(id) {
    const question = await db.one("SELECT * FROM questions WHERE id = ? AND status = 'published'", id);
    check(question, 'Questão não encontrada.', 404);
    return question;
  }
  route('POST', '/api/questions/:id/answer', async ({ user, params, body }) => {
    requireUser(user);
    const selection = body.selection;
    check(typeof body.attempt === 'string' && /^[a-f0-9-]{36}$/i.test(body.attempt), 'Identificador de tentativa inválido.');
    const attempt = user.id + ':' + body.attempt;
    const result = await db.transaction(async tx => {
      await tx.run('UPDATE users SET xp = xp WHERE id = ?', user.id);
      const existing = await tx.one('SELECT selection, question_id, correct, xp FROM answers WHERE id = ?', attempt);
      if (existing) {
        check(existing.question_id === params.id && existing.selection === selection, 'Esta tentativa já foi registrada.', 409);
        const receipt=await tx.one('SELECT content FROM answer_key_receipts WHERE attempt=?',attempt);
        const current=receipt ? null : await tx.one('SELECT solution,explanation FROM questions WHERE id=?',params.id);
        return {...existing,...(receipt?JSON.parse(receipt.content):{solution:current.solution,accepted:[current.solution],explanation:current.explanation})};
      }
      await tx.run('UPDATE questions SET key_state=key_state WHERE id=?',params.id);
      const question=await tx.one("SELECT * FROM questions WHERE id=? AND status='published'",params.id);
      check(question,'Questão não encontrada.',404);
      check(!['annulled','preliminary'].includes(question.key_state),'Esta questão está disponível apenas para consulta.');
      check(Number.isInteger(selection) && selection>=0 && selection<JSON.parse(question.alternatives).length,'Alternativa inválida.');
      const key=await answerKey(tx,question.id);
      const accepted=key?.accepted ?? [question.solution];
      const correct=Number(accepted.includes(selection));
      const answer={solution:accepted[0],accepted,explanation:key?.explanation ?? question.explanation,
        keyState:question.key_state,provenance:key?.provenance ?? 'editorial'};
      const prior = correct && await tx.one('SELECT id FROM answers WHERE user_id = ? AND question_id = ? AND xp > 0 LIMIT 1', user.id, question.id);
      const xp = correct && !prior ? 15 : 0;
      await tx.run('INSERT INTO answers VALUES (?,?,?,?,?,?,?)', attempt,user.id,question.id,selection,correct,xp,Date.now());
      await rememberAnswer(tx,attempt,{...question,...answer},'training');
      if (xp) await tx.run('UPDATE users SET xp = xp + ? WHERE id = ?', xp, user.id);
      await studyMilestones(tx,user.id,xp);
      return { correct, xp,...answer };
    });
    return { correct: Boolean(result.correct), xp: result.xp, solution:result.solution,accepted:result.accepted,explanation:result.explanation,
      keyState:result.keyState,provenance:result.provenance,
      user: viewUser(await db.one('SELECT * FROM users WHERE id = ?', user.id)) };
  });
  route('PUT', '/api/questions/:id/favorite', async ({ user, params, body }) => {
    requireUser(user);
    await activeQuestion(params.id);
    check(typeof body.favorite === 'boolean', 'Informe se deseja favoritar.');
    if (body.favorite) await db.run('INSERT INTO favorites VALUES (?,?) ON CONFLICT DO NOTHING', user.id,params.id);
    else await db.run('DELETE FROM favorites WHERE user_id = ? AND question_id = ?', user.id,params.id);
    return { favorite: body.favorite };
  });
  route('POST', '/api/questions/:id/report', async ({ user, params, body }) => {
    requireUser(user);
    await activeQuestion(params.id);
    const reason = field(body.reason, 'Motivo', 8, 500);
    await db.run('INSERT INTO reports VALUES (?,?,?,?,?) ON CONFLICT (user_id,question_id) DO UPDATE SET reason = excluded.reason',
      randomUUID(),user.id,params.id,reason,Date.now());
    return { ok: true };
  });
  route('GET', '/api/dashboard', ({ user }) => dashboard(db, user));
  route('GET', '/api/groups', async ({ user }) => ({ groups: await db.all(`SELECT g.*,
    (SELECT COUNT(*) FROM group_members m WHERE m.group_id = g.id) AS members,
    CASE WHEN EXISTS (SELECT 1 FROM group_members m WHERE m.group_id = g.id AND m.user_id = ?) THEN 1 ELSE 0 END AS joined
    FROM groups g WHERE (g.scope=-1 OR g.scope=?) AND (g.visibility='public' OR
      EXISTS(SELECT 1 FROM group_members m WHERE m.group_id=g.id AND m.user_id=?)) ORDER BY g.name LIMIT 120`,
      user?.id ?? '',user?.demo ?? (config.seedDemo ? 1 : 0),user?.id ?? '') }));
  route('PUT', '/api/groups/:id', async ({ user, params, body }) => {
    requireUser(user);
    const group = await db.one('SELECT * FROM groups WHERE id=? AND (scope=-1 OR scope=?)',params.id,user.demo);
    check(group && !await hasBlock(db,user.id,group.owner),'Grupo não encontrado.',404);
    check(typeof body.joined === 'boolean', 'Informe se deseja participar.');
    if (body.joined) {
      const enrolled = await db.one('SELECT user_id FROM group_members WHERE group_id=? AND user_id=?',params.id,user.id);
      if (enrolled) return {joined:true};
      const invite = await db.one('SELECT kind FROM group_requests WHERE group_id=? AND user_id=?',params.id,user.id);
      if (group.visibility==='private' && invite?.kind!=='invite') {
        await db.transaction(async tx => {
          await tx.run("INSERT INTO group_requests VALUES (?,?,?,'request') ON CONFLICT DO NOTHING",params.id,user.id,Date.now());
          if (group.owner) await notifyActivity(tx,group.owner,user.id,'group',user.name + ' solicitou entrada no grupo.','grupo/' + params.id,
            'group-request:' + params.id + ':' + user.id);
        });
        return {joined:false,pending:true};
      }
      await db.transaction(async tx => {
        await tx.run('INSERT INTO group_members (group_id,user_id,joined_at) VALUES (?,?,?) ON CONFLICT DO NOTHING',params.id,user.id,Date.now());
        await tx.run('DELETE FROM group_requests WHERE group_id=? AND user_id=?',params.id,user.id);
      });
    } else {
      check(group.owner!==user.id,'O proprietário permanece vinculado ao grupo.');
      await db.run('DELETE FROM group_members WHERE group_id=? AND user_id=?',params.id,user.id);
      await db.run('DELETE FROM group_requests WHERE group_id=? AND user_id=?',params.id,user.id);
    }
    return { joined: body.joined };
  });

  route('GET', '/api/admin', async ({ user, url }) => {
    requireEditor(user);
    const offset = Number(url.searchParams.get('offset') || 0);
    check(Number.isSafeInteger(offset) && offset >= 0,'Página inválida.');
    const questionId = url.searchParams.get('q');
    const rows = await db.all('SELECT q.* FROM questions q ORDER BY q.status,q.id LIMIT 51 OFFSET ?',offset);
    const selected = questionId ? await db.one('SELECT q.* FROM questions q WHERE q.id=?',questionId) : null;
    return {
      metrics: await contentMetrics(db),
      activity: await db.one(`SELECT
        (SELECT COUNT(*) FROM battles WHERE finished_at IS NOT NULL) AS battles,
        (SELECT COUNT(*) FROM assessments WHERE mode='exam' AND finish_at IS NOT NULL) AS exams,
        (SELECT COUNT(*) FROM questions WHERE status='published' AND reference<>'' AND (reviewed_at IS NULL OR reviewed_at<?)) AS normative_review
      `,Date.now() - 180 * day),
      questions: rows.slice(0,50).map(mapQuestion),
      selected: selected ? mapQuestion(selected) : null, next: rows.length > 50 ? offset + 50 : null, offset,
      reports: await db.all('SELECT r.*, q.prompt FROM reports r JOIN questions q ON q.id = r.question_id ORDER BY r.created_at DESC LIMIT 250')
    };
  });
  route('GET', '/api/admin/content', async ({ user }) => {
    requireEditor(user);
    return contentMetrics(db);
  });
  route('GET', '/api/admin/content/export', async ({ user, url }) => {
    requireEditor(user);
    const offset = Number(url.searchParams.get('offset') ?? 0);
    check(Number.isSafeInteger(offset) && offset >= 0,'Página inválida.');
    const rows = await db.all('SELECT q.* FROM questions q ORDER BY id LIMIT 101 OFFSET ?',offset);
    return {questions:rows.slice(0,100).map(mapQuestion),next:rows.length>100 ? offset+100 : null};
  });
  route('PUT', '/api/admin/questions/:id', async ({ user, params, body }) => {
    requireEditor(user);
    const id = params.id === 'new' ? randomUUID() : params.id;
    check(id !== params.id || await db.one('SELECT id FROM questions WHERE id = ?', id), 'Questão não encontrada.', 404);
    await db.transaction(async tx => {
      await saveQuestion(tx,id,body);
      await audit(tx,user.id,'save_question',id);
    });
    return { id };
  });
  route('POST', '/api/admin/questions/import', async ({ user, body }) => {
    requireEditor(user);
    check(Array.isArray(body.questions) && body.questions.length > 0 && body.questions.length <= 25,
      'Importe de uma a 25 questões por lote.');
    const ids = await db.transaction(async tx => {
      const inserted = [];
      for (const [index, question] of body.questions.entries()) {
        check(question && typeof question === 'object' && !Array.isArray(question), 'Questão ' + (index + 1) + ' inválida.');
        const id = randomUUID();
        try { await saveQuestion(tx, id, { ...question, status: 'draft' }); }
        catch (error) {
          if (!error.status) throw error;
          throw new HttpError(error.status, 'Questão ' + (index + 1) + '. ' + error.message);
        }
        inserted.push(id);
        await audit(tx,user.id,'import_question',id);
      }
      return inserted;
    });
    return { ids };
  });
  async function saveQuestion(writer, id, body) {
    const prompt = field(body.prompt, 'Enunciado', 10, 5000);
    const explanation = field(body.explanation, 'Comentário', 10, 5000);
    const organization=field(body.organization ?? '','Órgão',0,120);
    const position=field(body.position ?? '','Cargo',0,120);
    const topic = field(body.topic, 'Assunto', 2, 100);
    const source = field(body.source, 'Fonte', 2, 500);
    const license = field(body.license ?? '', 'Licença ou autorização', 0, 500);
    const sourceUrl = field(body.sourceUrl ?? body.source_url ?? '', 'Link da fonte', 0, 600);
    check(!sourceUrl || URL.canParse(sourceUrl) && new URL(sourceUrl).protocol === 'https:', 'Informe um link HTTPS para a fonte.');
    const styleBoard = field(body.styleBoard ?? body.style_board ?? '', 'Banca de referência', 0, 100);
    check(!styleBoard || Object.hasOwn(boardProfiles,styleBoard), 'Perfil de banca inválido.');
    check(subjects.includes(body.subject), 'Disciplina inválida.');
    check(difficulties.includes(body.difficulty), 'Dificuldade inválida.');
    check(['authorial','official','ai'].includes(body.origin), 'Origem inválida.');
    check(['draft','published','archived'].includes(body.status), 'Status inválido.');
    if (body.status === 'published' && body.origin === 'official') {
      check(license.length >= 8 && sourceUrl, 'Registre a autorização de uso e o link público do material oficial.');
    }
    if (body.status === 'published' && body.origin === 'ai') check(body.validated === true,'Confirme a revisão humana do enunciado, alternativas e gabarito.');
    check(['multiple','boolean'].includes(body.kind), 'Tipo inválido.');
    const alternatives = body.kind === 'boolean' ? ['Certo', 'Errado'] : body.alternatives;
    check(Array.isArray(alternatives) && alternatives.length >= 2 && alternatives.length <= 6, 'Informe 2 a 6 alternativas.');
    const clean = alternatives.map(item => field(item, 'Alternativa', 1, 1000));
    check(new Set(clean.map(normalizeAlternative)).size === clean.length, 'As alternativas devem ser distintas.');
    check(Number.isInteger(body.solution) && body.solution >= 0 && body.solution < clean.length, 'Gabarito inválido.');
    if (await answerKey(writer,id)) {
      const existing=await writer.one('SELECT alternatives,solution,explanation FROM questions WHERE id=?',id);
      check(existing.solution===body.solution && existing.explanation===explanation && existing.alternatives===JSON.stringify(clean),
        'Use a revisão de gabarito para alterar resposta ou explicação. Crie outra questão se precisar substituir alternativas.',409);
    }
    const contest = body.contest || null;
    check(!contest || await writer.one('SELECT id FROM contests WHERE id = ?', contest), 'Concurso inválido.');
    const year = body.year || null;
    check(!year || Number.isInteger(year) && year >= 1900 && year <= 2200, 'Ano inválido.');
    const key = fingerprint(prompt);
    check(!await writer.one('SELECT id FROM questions WHERE fingerprint = ? AND id <> ?',key,id), 'Já existe uma questão com este enunciado.', 409);
    if (normalize(prompt).split(' ').length >= 8) {
      const related = await writer.all('SELECT prompt FROM questions WHERE subject = ? AND topic = ? AND id <> ? LIMIT 500',body.subject,topic,id);
      check(!related.some(item => similarity(item.prompt,prompt) >= 0.92), 'Uma questão do mesmo assunto tem enunciado muito semelhante.', 409);
    }
    await writer.run(`INSERT INTO questions (id,prompt,alternatives,solution,explanation,subject,topic,subtopic,board,contest,
      year,difficulty,kind,source,origin,reference,status,fingerprint,license,source_url,reviewed_at,style_board,organization,position)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT (id) DO UPDATE SET prompt=excluded.prompt, alternatives=excluded.alternatives,
      solution=excluded.solution, explanation=excluded.explanation, subject=excluded.subject, topic=excluded.topic,
      subtopic=excluded.subtopic, board=excluded.board, contest=excluded.contest, year=excluded.year,
      difficulty=excluded.difficulty, kind=excluded.kind, source=excluded.source, origin=excluded.origin,
      reference=excluded.reference, status=excluded.status, fingerprint=excluded.fingerprint, license=excluded.license,
      source_url=excluded.source_url, reviewed_at=excluded.reviewed_at, style_board=excluded.style_board,
      organization=excluded.organization,position=excluded.position`,
      id,prompt,JSON.stringify(clean),body.solution,explanation,body.subject,topic,field(body.subtopic ?? '', 'Subassunto', 0, 100),
      field(body.board ?? '', 'Banca', 0, 100),contest,year,body.difficulty,body.kind,source,body.origin,
      field(body.reference ?? '', 'Referência', 0, 500),body.status,key,license,sourceUrl,body.status === 'published' ? Date.now() : null,styleBoard,organization,position)
      .catch(error => {
        if (error.code === '23505' || error.errcode === 2067) throw new HttpError(409,'Já existe uma questão com este enunciado.');
        throw error;
      });
  }
  route('DELETE', '/api/admin/reports/:id', async ({ user, params }) => {
    requireEditor(user);
    await db.run('DELETE FROM reports WHERE id = ?', params.id);
    return { ok: true };
  });

  async function handle(req, res, url) {
    const json = (status, value) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(value));
    };
    try {
      const target = url.pathname.split('/');
      for (const entry of routes) {
        if (entry.method !== req.method) continue;
        const parts = entry.path.split('/');
        if (parts.length !== target.length || !parts.every((part, i) => part.startsWith(':') || part === target[i])) continue;
        const params = Object.fromEntries(parts.flatMap((part, i) => part.startsWith(':') ? [[part.slice(1), target[i]]] : []));
        const mutation = req.method !== 'GET';
        if (mutation) {
          check(!req.headers.origin || config.allowedOrigins.has(req.headers.origin), 'Origem não autorizada.', 403);
          check(req.headers['sec-fetch-site'] !== 'cross-site', 'Origem não autorizada.', 403);
          const ip = req.socket.remoteAddress ?? 'unknown';
          const auth = url.pathname.startsWith('/api/auth/');
          const document = ['/api/studies/notices/preview','/api/admin/content/preview-pdf'].includes(url.pathname);
          const tutor = url.pathname.startsWith('/api/tutor/');
          const resource = auth || document || tutor ? url.pathname : 'write';
          check(await services.limit(ip + ':' + resource, tutor ? 6 : document ? 8 : auth ? 12 : 180, 60000), 'Muitas solicitações. Tente novamente em instantes.', 429);
        }
        const token = /(?:^|;\s*)aprovados_session=([\w-]{43})(?:;|$)/.exec(req.headers.cookie ?? '')?.[1];
        let body = {};
        if (mutation) {
          const document = ['/api/studies/notices/preview','/api/admin/content/preview-pdf'].includes(url.pathname);
          const maximum = document ? 7_100_000 : 65536;
          check(req.headers['content-type']?.split(';')[0] === 'application/json', 'Envie dados em JSON.', 415);
          let size = 0;
          const chunks = [];
          for await (const chunk of req) {
            size += chunk.length;
            if (size <= maximum) chunks.push(chunk);
          }
          check(size <= maximum, 'Conteúdo muito grande.', 413);
          try { body = JSON.parse(Buffer.concat(chunks).toString()); }
          catch { throw new HttpError(400, 'JSON inválido.'); }
          check(body && typeof body === 'object' && !Array.isArray(body), 'Envie um objeto JSON.');
        }
        return json(200, await entry.handler({ req, res, url, token, params, body, user: await userFor(token) }));
      }
      return json(404, { error: 'Rota não encontrada.' });
    } catch (error) {
      if (!error.status) console.error(req.method, url.pathname, error.code ?? error.name);
      return json(error.status || 500, { error: error.status ? error.message : 'Ocorreu um erro no servidor.' });
    }
  }
  return { handle, userFor, async close() { await services.close(); await db.close(); } };
}
