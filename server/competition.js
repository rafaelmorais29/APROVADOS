import { dayKey, dayOffset, player } from './progress.js';
import { wallet } from './mascot.js';
import { earnAchievement,studyMilestones } from './connections.js';
import { questProgress } from './missions.js';

const leagues = ['Bronze','Prata','Ouro','Platina','Diamante','Mestre'];
const brazilTime = date => Date.parse(date + 'T00:00:00-03:00');
function monthPeriod(now) {
  const first = dayKey(now).slice(0,7) + '-01';
  const previous = dayOffset(first,-1).slice(0,7) + '-01';
  return [brazilTime(previous),brazilTime(first)];
}
const league = xp => leagues[[0,75,225,450,750,1200].filter(value => xp >= value).length - 1];
function monday(now) {
  const today = dayKey(now);
  const weekday = new Date(brazilTime(today)).getUTCDay();
  return dayOffset(today,-((weekday + 6) % 7));
}

export function mountCompetition({route,db,check,requireUser,seedDemo}) {
  async function challenges(writer,user) {
    const today = dayKey(Date.now());
    const week = monday(Date.now());
    const owned = user.career ? await writer.one('SELECT subjects FROM careers WHERE id=?',user.career) : null;
    const careerSubjects = JSON.parse(owned?.subjects ?? '[]');
    const records = await writer.all(`SELECT a.question_id,q.subject,a.created_at FROM answers a JOIN questions q ON q.id=a.question_id
      WHERE a.user_id=? AND a.correct=1 AND a.created_at>=?`,user.id,brazilTime(week));
    const claims = await writer.all("SELECT code,period FROM challenge_claims WHERE user_id=? AND (period>=? OR period='lifetime')",user.id,week);
    const distinct = predicate => new Set(records.filter(predicate).map(row => row.question_id)).size;
    const list = [
      {code:'daily',title:'Desafio diário',description:'Acerte três questões diferentes hoje.',period:today,
        count:distinct(row => dayKey(Number(row.created_at)) === today),goal:3,xp:20,coins:10},
      {code:'weekly',title:'Desafio semanal',description:'Acerte dez questões diferentes nesta semana.',period:week,
        count:distinct(() => true),goal:10,xp:45,coins:25},
      {code:'portuguese',title:'Foco em Português',description:'Acerte quatro questões diferentes de Português nesta semana.',period:week,
        count:distinct(row => row.subject === 'Língua Portuguesa'),goal:4,xp:30,coins:15}
    ];
    if (careerSubjects.length) list.push({ code:'career',title:'Foco na sua carreira',description:'Acerte seis questões diferentes de disciplinas da sua carreira nesta semana.',period:week,
      count:distinct(row => careerSubjects.includes(row.subject)),goal:6,xp:30,coins:15 });
    const extra=await questProgress(writer,user);
    list.push(...extra.missions);
    for (const path of extra.campaigns) list.push(...path.stages.map((item,index)=>({...item,
      locked:index>0&&!claims.some(row=>row.code===path.stages[index-1].code&&row.period==='lifetime')})));
    return list.map(item => ({...item,claimed:claims.some(row => row.code === item.code && row.period === item.period)}));
  }
  route('GET','/api/challenges',async ({user}) => {
    requireUser(user);
    const [previous,start] = monthPeriod(Date.now());
    const windows = await db.one(`SELECT COALESCE(SUM(CASE WHEN created_at>=? THEN xp ELSE 0 END),0) AS current,
      COALESCE(SUM(CASE WHEN created_at<? THEN xp ELSE 0 END),0) AS previous
      FROM answers WHERE user_id=? AND created_at>=?`,start,start,user.id,previous);
    return {list:await challenges(db,user),coins:await wallet(db,user.id),
      league:{current:league(Number(windows.current)),previous:league(Number(windows.previous)),xp:Number(windows.current)}};
  });
  route('POST','/api/challenges/:id/claim',async ({user,params}) => {
    requireUser(user);
    await db.transaction(async tx => {
      const item = (await challenges(tx,user)).find(row => row.code === params.id);
      check(item && !item.locked && item.count >= item.goal,'Conclua o desafio e as etapas anteriores antes de resgatar.');
      const changed = await tx.run('INSERT INTO challenge_claims VALUES (?,?,?,?,?,?) ON CONFLICT DO NOTHING',user.id,item.code,item.period,item.xp,item.coins,Date.now());
      check(changed,'Recompensa já resgatada.',409);
      await tx.run('UPDATE users SET xp=xp+? WHERE id=?',item.xp,user.id);
      await studyMilestones(tx,user.id,item.xp);
      await earnAchievement(tx,user.id,'challenge-'+item.code,'Meta cumprida · '+item.title,'target');
    });
    return {ok:true};
  });
  route('GET','/api/ranking',async ({user,url}) => {
    const demo = Boolean(seedDemo && (!user || user.demo));
    const filters = ['u.demo = ?','u.suspended = 0','u.ranking_visible = 1'];
    const userValues = [Number(demo)];
    const params = url.searchParams;
    const period = params.get('period') || 'all';
    const metric = params.get('metric') || 'xp';
    check(['all','week','month'].includes(period) && ['xp','accuracy','wins','exam'].includes(metric),'Indicador de ranking inválido.');
    for (const key of ['career','region','contest']) {
      if (!params.get(key)) continue;
      filters.push('u.' + key + ' = ?');
      userValues.push(params.get(key));
    }
    if (params.get('friends') === '1') {
      requireUser(user);
      filters.push("(EXISTS(SELECT 1 FROM social_links l WHERE l.sender=? AND l.recipient=u.id AND l.kind='accepted') OR u.id=?)");
      userValues.push(user.id,user.id);
    }
    const now = Date.now();
    const since = period === 'week' ? brazilTime(monday(now)) : period === 'month' ? monthPeriod(now)[1] : 0;
    const subject = params.get('subject');
    const board = params.get('board');
    check(!(['wins','exam'].includes(metric) && (subject || board)),'Filtros de disciplina e banca estão disponíveis para XP e precisão.');
    if (metric === 'xp' && !since && !subject && !board) {
      const players = await db.all('SELECT u.*, u.xp AS score FROM users u WHERE u.xp>0 AND ' + filters.join(' AND ') +
        ' ORDER BY score DESC,u.id LIMIT 30',...userValues);
      return {players:players.map(row => ({...player(row),score:row.score})),demo,metric};
    }
    const questionFilters = ['a.created_at>=?'];
    const scoredValues = [since];
    if (subject) { questionFilters.push('q.subject=?'); scoredValues.push(subject); }
    if (board) { questionFilters.push('(q.board=? OR q.style_board=?)'); scoredValues.push(board,board); }
    let scoreQuery;
    let argumentsForScore;
    if (metric === 'wins') {
      scoreQuery = `SELECT p.user_id,COUNT(DISTINCT CASE WHEN b.player_a=p.user_id THEN b.player_b ELSE b.player_a END) AS score
        FROM battle_players p JOIN battles b ON b.id=p.battle_id WHERE b.finished_at>=? AND p.place=1 AND p.tied=0 AND p.left_at IS NULL
        AND b.finish_reason<>'abandoned' AND b.mode<>'bot' AND p.score>0 GROUP BY p.user_id`;
      argumentsForScore = [since];
    } else if (metric === 'exam') {
      scoreQuery = "SELECT user_id,MAX(grade) AS score FROM assessments WHERE mode='exam' AND finish_at>=? GROUP BY user_id";
      argumentsForScore = [since];
    } else {
      const base = ' FROM answers a JOIN questions q ON q.id=a.question_id WHERE ' + questionFilters.join(' AND ');
      scoreQuery = metric === 'accuracy' ?
        'SELECT user_id,ROUND(100.0*SUM(correct)/COUNT(*)) AS score FROM (' +
          'SELECT a.user_id,a.correct,ROW_NUMBER() OVER (PARTITION BY a.user_id,a.question_id ORDER BY a.created_at,a.id) AS ordinal' +
          base + ') attempts WHERE ordinal=1 GROUP BY user_id HAVING COUNT(*)>=5' :
        'SELECT a.user_id,SUM(a.xp) AS score' + base + ' GROUP BY a.user_id';
      argumentsForScore = scoredValues;
    }
    const players = await db.all('WITH scored AS (' + scoreQuery + ') SELECT u.*,s.score FROM scored s JOIN users u ON u.id=s.user_id' +
      ' WHERE s.score>0 AND ' + filters.join(' AND ') + ' ORDER BY s.score DESC,u.id LIMIT 30',...argumentsForScore,...userValues);
    return {players:players.map(row => ({...player(row),score:Number(row.score)})),demo,metric};
  });
}
