import { randomUUID } from 'node:crypto';
import { extraTopics, fingerprint, normalize } from './content.js';
import { extractQuestions, extractSyllabus, pdfText } from './documents.js';
import { dayKey,dayOffset } from './progress.js';
import { questionAttempts } from './study-records.js';
import { journeyMilestones,journeyPreview } from '../public/journey-stages.js';

const hour = 3600000;
const day = 24 * hour;

function syllabusLines(text, subjects, field, check) {
  const lines = field(text,'Conteúdo programático',5,32000).split(/\r?\n/).filter(line => line.trim());
  check(lines.length <= 160,'O edital pode ter até 160 linhas de conteúdo.');
  const items = [];
  const used = new Set();
  for (const line of lines) {
    const [subject,topic,subtopic = '',...extra] = line.split('|').map(value => value.trim());
    check(subjects.includes(subject) && topic?.length >= 2 && topic.length <= 140 && subtopic.length <= 140 && !extra.length,
      'Use uma disciplina do catálogo seguida de assunto e, opcionalmente, subassunto.');
    const key = fingerprint([subject,topic,subtopic].join(' '));
    if (used.has(key)) continue;
    used.add(key);
    items.push({ subject,topic,subtopic });
  }
  return items;
}

export function mountStudies({route,db,config,check,field,requireUser,requireAdmin,subjects}) {
  function date(value) {
    if (!value) return '';
    check(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) &&
      new Date(value).toISOString().slice(0,10) === value,'Data inválida.');
    return value;
  }
  async function contestFor(id) {
    if (!id) return null;
    const row = await db.one('SELECT * FROM contests WHERE id = ?',id);
    check(row,'Concurso não encontrado.',404);
    return row;
  }
  async function ownerNotice(id,user) {
    const row = await db.one('SELECT * FROM notices WHERE id = ? AND user_id = ?',id,user.id);
    check(row,'Edital não encontrado.',404);
    return row;
  }
  async function readUploaded(body) {
    const b64 = body.pdf;
    check(typeof b64 === 'string' && b64.length <= 7_000_000 && /^[A-Za-z0-9+/]+={0,2}$/.test(b64),'Envie um PDF de até 5 MB.');
    const bytes = Buffer.from(b64,'base64');
    check(bytes.length <= 5_242_880 && bytes.subarray(0,5).toString() === '%PDF-','Arquivo PDF inválido.');
    let text;
    try { text = await pdfText(bytes,config.env); }
    catch (error) {
      check(error.code !== 'ENOENT','Extração indisponível. Configure Poppler ou cole o conteúdo programático.',503);
      check(false,'Falha na leitura do PDF. Use um arquivo com texto selecionável, sem senha.',422);
    }
    check(text.trim().length > 15,'O PDF parece digitalizado sem camada de texto. Cole o conteúdo programático.',422);
    return {text:text.slice(0,160000), hash:fingerprint(bytes.toString('base64'))};
  }
  route('POST','/api/studies/notices/preview',async ({user,body}) => {
    requireUser(user);
    const extracted = body.pdf ? await readUploaded(body) : {text:field(body.text,'Texto do edital',5,60000),hash:''};
    const items = extractSyllabus(extracted.text,subjects);
    const lines=extracted.text.split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
    const find=(pattern,max)=>{
      for(const line of lines) {
        const match=line.match(pattern);
        if(match?.[1]?.trim()) return match[1].trim().slice(0,max);
      }
      return '';
    };
    const rawDate=find(/^(?:data da prova|data de aplica[cç][aã]o)\s*[:–-]\s*(\d{2}\/\d{2}\/\d{4})\b/i,10);
    const iso=rawDate?rawDate.split('/').reverse().join('-'):'';
    const metadata={
      examDate:iso&&!Number.isNaN(Date.parse(iso))&&new Date(iso).toISOString().slice(0,10)===iso?iso:'',
      organization:find(/^(?:[oó]rg[aã]o|institui[cç][aã]o)\s*[:–-]\s*(.+)/i,150),
      position:find(/^cargo\s*[:–-]\s*(.+)/i,120),
      board:find(/^(?:banca(?: examinadora)?|organizadora)\s*[:–-]\s*(.+)/i,100),
      evaluation:find(/^(?:crit[eé]rios? de avalia[cç][aã]o|pontua[cç][aã]o)\s*[:–-]\s*(.+)/i,1500),
      requirements:find(/^(?:requisitos?(?: do cargo)?|escolaridade exigida)\s*[:–-]\s*(.+)/i,1500)
    };
    return {items,metadata,excerpt:items.length?'':extracted.text.slice(0,6000),hash:extracted.hash,origin:body.pdf?'pdf':'manual'};
  });
  route('POST','/api/admin/content/preview-pdf',async ({user,body}) => {
    requireAdmin(user);
    check(body.authorized === true,'Confirme que o material pode ser utilizado.');
    const extracted = await readUploaded(body);
    const key = field(body.key,'Gabarito definitivo',3,20000);
    return { items:extractQuestions(extracted.text,key), hash:extracted.hash };
  });
  route('GET','/api/studies/notices',async ({user}) => {
    requireUser(user);
    return {notices:await db.all(`SELECT n.id,n.current_version,v.title,v.position,v.board,v.exam_date,v.origin
      FROM notices n JOIN notice_versions v ON v.notice_id=n.id AND v.version=n.current_version
      WHERE n.user_id=? ORDER BY n.created_at DESC LIMIT 60`,user.id)};
  });
  route('GET','/api/studies/notices/template',async ({user,url}) => {
    requireUser(user);
    const contest = await contestFor(url.searchParams.get('contest'));
    check(contest,'Selecione uma trilha de concurso.');
    const career = await db.one('SELECT subjects FROM careers WHERE id = ?',contest.career);
    const selected = JSON.parse(career.subjects);
    const rows = await db.all("SELECT DISTINCT subject,topic FROM questions WHERE contest = ? AND status = 'published' ORDER BY subject,topic",contest.id);
    const items = rows.length ? rows : selected.flatMap(subject => (extraTopics[subject] ?? []).slice(0,3).map(topic => ({subject,topic})));
    return { title:contest.name, positions:JSON.parse(contest.positions), items:items.slice(0,150),origin:'catalog' };
  });

  route('POST','/api/studies/notices',ctx => saveNotice(ctx,null));
  route('PUT','/api/studies/notices/:id',ctx => saveNotice(ctx,ctx.params.id));
  async function saveNotice({user,body},id) {
    requireUser(user);
    const title = field(body.title,'Concurso',3,150);
    const organization = field(body.organization ?? '','Órgão',0,150);
    const position = field(body.position ?? '','Cargo',0,120);
    const board = field(body.board ?? '','Banca',0,100);
    const evaluation=field(body.evaluation??'','Critérios de avaliação',0,1500);
    const requirements=field(body.requirements??'','Requisitos',0,1500);
    const examDate = date(body.examDate);
    const contest = await contestFor(body.contest);
    const syllabus = syllabusLines(body.syllabus,subjects,field,check);
    const origin = ['pdf','catalog'].includes(body.origin) ? body.origin : 'manual';
    const hash = typeof body.hash === 'string' && /^[a-f0-9]{64}$/.test(body.hash) ? body.hash : '';
    const noticeId = id ?? randomUUID();
    const now = Date.now();
    await db.transaction(async tx => {
      if (id) {
        check(await tx.run('UPDATE notices SET current_version = current_version + 1 WHERE id = ? AND user_id = ?',id,user.id),'Edital não encontrado.',404);
      } else await tx.run('INSERT INTO notices VALUES (?,?,1,?)',noticeId,user.id,now);
      const notice = await tx.one('SELECT current_version FROM notices WHERE id = ?',noticeId);
      await tx.run(`INSERT INTO notice_versions (notice_id,version,title,organization,position,board,contest,exam_date,syllabus,origin,source_hash,saved_at,evaluation,requirements)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,noticeId,notice.current_version,title,organization,position,board,contest?.id??null,examDate,
        JSON.stringify(syllabus),origin,hash,now,evaluation,requirements);
    });
    return {id:noticeId};
  }

  route('GET','/api/studies/notices/:id',async ({user,params,url}) => {
    requireUser(user);
    const notice = await ownerNotice(params.id,user);
    const version = Number(url.searchParams.get('version') || notice.current_version);
    const metadata = await db.one('SELECT * FROM notice_versions WHERE notice_id = ? AND version = ?',notice.id,version);
    check(metadata,'Revisão não encontrada.',404);
    const syllabus = JSON.parse(metadata.syllabus);
    const names = [...new Set(syllabus.map(item => item.subject))];
    const questionRows = await db.all(`SELECT q.subject,q.topic,q.subtopic,COUNT(*) AS count
      FROM questions q WHERE q.status='published' AND q.subject IN (${names.map(() => '?').join(',')})
      GROUP BY q.subject,q.topic,q.subtopic`,...names);
    const attempts = await db.all(`SELECT q.subject,q.topic,q.subtopic,a.correct,a.created_at,a.question_id FROM answers a
      JOIN questions q ON q.id=a.question_id WHERE a.user_id=? AND a.created_at>=?
      ORDER BY a.created_at DESC,a.id DESC`,user.id,Date.now() - 90 * day);
    const latest = [...new Map(attempts.reverse().map(attempt => [attempt.question_id,attempt])).values()];
    const topics = syllabus.map(item => {
      const belongs = row => row.subject === item.subject && normalize(row.topic) === normalize(item.topic) &&
        (!item.subtopic || normalize(row.subtopic) === normalize(item.subtopic));
      const bank = questionRows.filter(belongs);
      const related = latest.filter(belongs);
      const solved = related.reduce((count,attempt) => count + attempt.correct,0);
      const accuracy = related.length ? Math.round(100 * solved / related.length) : null;
      const recent = related.some(attempt => Date.now() - Number(attempt.created_at) <= 30 * day);
      const mastery = !related.length ? 'Não iniciado' : related.length < 4 ? 'Em aprendizado' :
        !recent || accuracy < 55 ? 'Precisa revisar' : related.length >= 6 && accuracy >= 80 ? 'Dominado' : 'Em desenvolvimento';
      return {...item, available:bank.reduce((total,row) => total + Number(row.count),0),answered:related.length,accuracy,mastery,
        bankTopic:bank[0]?.topic ?? item.topic, bankSubtopic:item.subtopic ? bank[0]?.subtopic ?? item.subtopic : ''};
    });
    return {notice:{...metadata,syllabus:undefined,source_hash:undefined},topics,current:notice.current_version,
      versions:await db.all('SELECT version,saved_at FROM notice_versions WHERE notice_id=? ORDER BY version DESC',notice.id)};
  });

  route('GET','/api/studies/goals',async ({user}) => {
    requireUser(user);
    const rows = await db.all(`SELECT g.*, CASE WHEN p.goal_id = g.id THEN 1 ELSE 0 END AS primary_flag
      FROM goals g LEFT JOIN primary_goals p ON g.user_id=p.user_id WHERE g.user_id=? ORDER BY primary_flag DESC,g.created_at DESC LIMIT 30`,user.id);
    const recent = await db.all(`SELECT q.subject,q.topic,a.correct,a.created_at,a.question_id FROM answers a JOIN questions q ON q.id=a.question_id
      WHERE a.user_id=? AND a.created_at>=? ORDER BY a.created_at DESC,a.id DESC`,user.id,Date.now() - 90 * day);
    const notices = await db.all(`SELECT n.id,v.title FROM notices n JOIN notice_versions v ON v.notice_id=n.id AND v.version=n.current_version
      WHERE n.user_id=? ORDER BY n.created_at DESC LIMIT 60`,user.id);
    const assessments = await db.all("SELECT finish_at,correct,items FROM assessments WHERE user_id=? AND mode='exam' AND finish_at IS NOT NULL",user.id);
    const goals = [];
    for (const row of rows) {
      const notice = row.notice_id ? await db.one(`SELECT v.syllabus FROM notices n JOIN notice_versions v ON v.notice_id=n.id AND v.version=n.current_version
        WHERE n.id=? AND n.user_id=?`,row.notice_id,user.id) : null;
      const contest = row.contest ? await db.one(`SELECT k.subjects FROM contests c JOIN careers k ON k.id=c.career WHERE c.id=?`,row.contest) : null;
      const syllabus = notice ? JSON.parse(notice.syllabus) : [];
      const known = JSON.parse(row.known);
      const tracks = syllabus.length ? [...new Set(syllabus.map(item => item.subject))] :
        contest ? JSON.parse(contest.subjects) : subjects.slice(0,4);
      const relevant = recent.filter(item => tracks.includes(item.subject) && Number(item.created_at) >= Number(row.created_at) &&
        (!syllabus.length || syllabus.some(topic => topic.subject === item.subject && normalize(topic.topic) === normalize(item.topic))));
      const mastered = tracks.map(subject => {
        const items = [...new Map(relevant.filter(item => item.subject === subject).reverse().map(item => [item.question_id,item])).values()];
        const rate = items.length ? Math.round(items.reduce((sum,item) => sum + item.correct,0) / items.length * 100) : null;
        const priority = items.length ? 100 - rate + Math.max(0,5 - items.length) * 5 : known.includes(subject) ? 65 : 105;
        return { subject,volume:items.length,rate,mastered:items.length >= 5 && rate >= 80,priority };
      }).sort((a,b) => b.priority - a.priority);
      const today = dayKey(Date.now());
      const daily = new Set(relevant.filter(item => dayKey(Number(item.created_at)) === today).map(item => item.question_id)).size;
      const week = new Set(relevant.filter(item => Number(item.created_at) >= Date.now() - 7 * day).map(item => item.question_id)).size;
      const distinct = new Set(relevant.map(item => item.question_id)).size;
      const minutes = row.hours;
      const daysToExam = row.exam_date ? Math.ceil((Date.parse(row.exam_date) - Date.parse(today)) / day) : null;
      const target = Math.max(3,Math.min(30,Math.round(minutes / (daysToExam !== null && daysToExam <= 14 ? 4 : 6))));
      const bestExam = Math.max(0,...assessments.filter(exam => Number(exam.finish_at) >= Number(row.created_at) &&
        JSON.parse(exam.items).every(item => tracks.includes(item.subject)))
        .map(exam => exam.correct / JSON.parse(exam.items).length));
      const revisions=Math.max(0,relevant.length-distinct);
      const milestones=journeyMilestones([
        true,distinct>=5,relevant.length>=8,distinct>=15,revisions>=5,mastered.some(item=>item.mastered),bestExam>=.7,
        distinct>=25&&bestExam>=.8,Boolean(row.exam_taken)||row.milestone>=1,row.milestone>=1,row.milestone>=2,row.milestone>=3
      ]);
      const remaining=daysToExam===null?7:Math.max(0,Math.min(7,daysToExam));
      const studyPlan=Array.from({length:remaining},(_,index)=>{
        const priority=mastered[index%mastered.length];
        const date=dayOffset(today,index);
        const review=daysToExam!==null&&daysToExam<=3||index%3===2||index===0&&daily>=target;
        const due=mastered.find(item=>item.volume>0&&!item.mastered)??priority;
        return {date,minutes:row.hours,subject:(review?due:priority)?.subject??'',questions:index===0?Math.max(0,target-daily):target,
          action:review?'Revisar questões':index===4?'Fazer simulado':'Praticar questões'};
      });
      goals.push({ ...row, known, primary:Boolean(row.primary_flag), daily, week, target,daysToExam,examTaken:Boolean(row.exam_taken),
        studyPlan,priorities:mastered.slice(0,6),milestones });
    }
    return {goals,notices,preview:goals.length?null:journeyPreview()};
  });
  route('POST','/api/studies/goals',ctx => saveGoal(ctx,null));
  route('PUT','/api/studies/goals/:id',ctx => saveGoal(ctx,ctx.params.id));
  async function saveGoal({user,body},existing) {
    requireUser(user);
    const title = field(body.title,'Objetivo',3,150);
    const position = field(body.position ?? '','Cargo',0,120);
    const examDate = date(body.examDate);
    const minutes = Number(body.minutes);
    check(Number.isInteger(minutes) && minutes >= 15 && minutes <= 600,'Informe de 15 a 600 minutos de estudo por dia.');
    const known = body.known ?? [];
    check(Array.isArray(known) && known.length <= subjects.length && known.every(item => subjects.includes(item)),'Disciplina inválida.');
    const baseline = ['Iniciante','Intermediário','Avançado'].includes(body.baseline) ? body.baseline : 'Iniciante';
    const milestone = Number(body.milestone || 0);
    check(Number.isInteger(milestone) && milestone >= 0 && milestone <= 3,'Marco inválido.');
    const contest = await contestFor(body.contest);
    if (body.notice) await ownerNotice(body.notice,user);
    const id = existing ?? randomUUID();
    const values = [contest?.id ?? null,body.notice || null,title,position,examDate,minutes,baseline,JSON.stringify([...new Set(known)]),milestone];
    await db.transaction(async tx => {
      await tx.run('UPDATE users SET xp=xp WHERE id=?',user.id);
      if (existing) check(await tx.run(`UPDATE goals SET contest=?,notice_id=?,title=?,position=?,exam_date=?,hours=?,baseline=?,known=?,milestone=?,
        exam_taken=COALESCE(?,exam_taken) WHERE id=? AND user_id=?`,...values,typeof body.examTaken==='boolean'?Number(body.examTaken):null,id,user.id),'Objetivo não encontrado.',404);
      else await tx.run(`INSERT INTO goals (id,user_id,contest,notice_id,title,position,exam_date,hours,baseline,known,milestone,created_at,exam_taken)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,id,user.id,...values,Date.now(),Number(body.examTaken===true));
      if (body.primary === true || !await tx.one('SELECT goal_id FROM primary_goals WHERE user_id=?',user.id)) {
        await tx.run(`INSERT INTO primary_goals VALUES (?,?) ON CONFLICT (user_id) DO UPDATE SET goal_id=excluded.goal_id`,user.id,id);
      }
    });
    return {id};
  }

  route('GET','/api/studies/review',async ({user}) => {
    requireUser(user);
    const rows = await db.all(`SELECT a.question_id AS id,q.subject,q.topic,q.board,q.style_board,q.contest,q.prompt,q.difficulty,
      SUM(CASE WHEN a.correct=0 THEN 1 ELSE 0 END) AS errors, SUM(a.correct) AS correct, MAX(a.created_at) AS last_at,
      MAX(CASE WHEN a.correct=0 THEN a.created_at ELSE 0 END) AS last_error,
      MAX(COALESCE(m.reviewed_at,0)) AS reviewed_at,MAX(COALESCE(s.mastered_at,0)) AS mastered_at
      FROM answers a JOIN questions q ON q.id=a.question_id
      LEFT JOIN review_marks m ON m.user_id=a.user_id AND m.subject=q.subject AND m.topic=q.topic
      LEFT JOIN question_review_state s ON s.user_id=a.user_id AND s.question_id=q.id
      WHERE a.user_id=? AND q.status='published' GROUP BY a.question_id,q.subject,q.topic,q.board,q.style_board,q.contest,q.prompt,q.difficulty
      HAVING SUM(CASE WHEN a.correct=0 THEN 1 ELSE 0 END)>0 ORDER BY last_at DESC LIMIT 100`,user.id);
    const now = Date.now();
    return {items:rows.map(row => {
      const mastered=Number(row.mastered_at)>0 && Number(row.mastered_at)>=Number(row.last_error);
      const gap = Number(row.errors)>=3 && Number(row.last_error)===Number(row.last_at) ? 1 :
        Number(row.correct)>Number(row.errors)?7:row.difficulty==='Difícil'?1:3;
      const due = Math.max(Number(row.last_at),Number(row.reviewed_at)) + gap * day;
      return {...row,due,mastered,ready:!mastered && due<=now};
    }).sort((a,b)=>Number(a.mastered)-Number(b.mastered)||Number(b.ready)-Number(a.ready)||a.due-b.due)};
  });
  async function ownsError(user,id) {
    requireUser(user);
    check(await db.one('SELECT id FROM answers WHERE user_id=? AND question_id=? AND correct=0 LIMIT 1',user.id,id),'Erro de estudo não encontrado.',404);
  }
  route('GET','/api/studies/review/:id',async ({user,params})=>{
    await ownsError(user,params.id);
    return {items:await questionAttempts(db,user.id,params.id)};
  });
  route('PUT','/api/studies/review/:id',async ({user,params,body})=>{
    await ownsError(user,params.id);
    check(typeof body.mastered==='boolean','Informe a situação da questão.');
    if (body.mastered) await db.run(`INSERT INTO question_review_state VALUES (?,?,?) ON CONFLICT(user_id,question_id)
      DO UPDATE SET mastered_at=excluded.mastered_at`,user.id,params.id,Date.now());
    else await db.run('DELETE FROM question_review_state WHERE user_id=? AND question_id=?',user.id,params.id);
    return {mastered:body.mastered};
  });
  route('PUT','/api/studies/review',async ({user,body}) => {
    requireUser(user);
    const topic = field(body.topic,'Assunto',2,140);
    check(subjects.includes(body.subject),'Disciplina inválida.');
    await db.run(`INSERT INTO review_marks VALUES (?,?,?,?) ON CONFLICT (user_id,subject,topic) DO UPDATE
      SET reviewed_at=excluded.reviewed_at`,user.id,body.subject,topic,Date.now());
    return {ok:true};
  });
  route('PUT','/api/studies/notes/:id',async ({user,body,params}) => {
    requireUser(user);
    check(body.owner===undefined||body.owner===user.id,'A conta ativa mudou. Entre novamente para sincronizar a anotação.',409);
    check(await db.one("SELECT id FROM questions WHERE id=? AND status='published'",params.id),'Questão não encontrada.',404);
    const note = field(body.note ?? '','Anotação',0,1600);
    if (note) await db.run(`INSERT INTO study_notes VALUES (?,?,?,?) ON CONFLICT (user_id,question_id) DO UPDATE
      SET content=excluded.content, updated_at=excluded.updated_at`,user.id,params.id,note,Date.now());
    else await db.run('DELETE FROM study_notes WHERE user_id=? AND question_id=?',user.id,params.id);
    return {note};
  });
}
