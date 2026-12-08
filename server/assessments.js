import { randomUUID } from 'node:crypto';
import { boardProfiles } from './content.js';
import { studyMilestones } from './connections.js';
import { playable,withKey } from './answer-keys.js';
import { rememberAnswer } from './study-records.js';
import { adventureRun,completeAdventure } from './adventure.js';

const patterns = {
  'Fácil': 1, 'Média': 2, 'Difícil': 3
};
function summarize(item, response) {
  return { ...publicItem(item), solution:item.solution, accepted:item.accepted ?? [item.solution],explanation:item.explanation,
    selection:response?.selection ?? null, correct:response?.correct ?? false, ms:response?.ms ?? 0 };
}
function publicItem(item) {
  if (!item) return null;
  const { solution, explanation, accepted, ...visible } = item;
  return visible;
}
export function mountAssessments({ route, db, check, requireUser, subjects, difficulties }) {
  route('GET','/api/assessments',async ({user,url}) => {
    requireUser(user);
    const mode = url.searchParams.get('mode') ?? 'exam';
    check(['board','exam','survival'].includes(mode),'Modo inválido.');
    const rows = await db.all(`SELECT id, board, penalty, start_at, due_at, finish_at, grade, correct, items, responses
      FROM assessments WHERE user_id = ? AND mode = ? AND (finish_at IS NOT NULL OR due_at > ?)
      ORDER BY start_at DESC LIMIT 30`,user.id,mode,Date.now());
    const board = url.searchParams.get('board');
    const completed = rows.filter(row => row.finish_at && (!board || row.board === board));
    const topics = new Map();
    let count = 0;
    let hits = 0;
    let duration = 0;
    for (const row of completed) {
      const items = JSON.parse(row.items);
      for (const [index,response] of JSON.parse(row.responses).entries()) {
        if (response.selection === null) continue;
        count += 1;
        hits += Number(response.correct);
        duration += response.ms;
        const topic = items[index].topic;
        topics.set(topic,(topics.get(topic) ?? 0) + 1);
      }
    }
    const leaderboard = mode === 'survival' ? await db.all(`SELECT u.name, MAX(a.grade) AS score FROM assessments a
      JOIN users u ON u.id = a.user_id WHERE a.mode = 'survival' AND a.finish_at IS NOT NULL AND u.demo = ? AND u.ranking_visible=1 AND u.suspended=0
      GROUP BY u.id,u.name ORDER BY score DESC,u.name LIMIT 10`,user.demo) : [];
    return { profiles:boardProfiles, attempts:rows.filter(row => !board || row.board === board).map(({items,responses,...row}) => ({
      ...row,total:JSON.parse(items).length,answered:JSON.parse(responses).length
    })), stats:{count,hits,meanMs:count ? Math.round(duration / count) : 0,topics:[...topics.entries()].sort((a,b) => b[1] - a[1]).slice(0,6)},
      leaderboard };
  });

  async function startAssessment({user,body,activity='',writer=db,snapshot=null}) {
    requireUser(user);
    const {mode} = body;
    check(['board','exam','survival'].includes(mode),'Modo inválido.');
    const count = Number(body.count ?? (mode === 'survival' ? 15 : 5));
    const minutes = Number(body.minutes ?? (mode === 'survival' ? 30 : 10));
    check(Number.isInteger(count) && count >= (snapshot?1:3) && count <= 30,'Quantidade de questões inválida.');
    check(Number.isInteger(minutes) && minutes >= 1 && minutes <= 120,'Escolha de 1 a 120 minutos.');
    const filter = ["status = 'published'",playable];
    const params = [];
    const board = body.board || '';
    check(mode !== 'board' || Object.hasOwn(boardProfiles,board),'Escolha um perfil de banca.');
    if (board) {
      filter.push('(board = ? OR style_board = ?)');
      params.push(board,board);
      if (mode==='board' || board==='Cebraspe' && body.penalty===true) {
        filter.push('kind = ?');
        params.push(boardProfiles[board]?.type??'boolean');
      }
    }
    const options = [['contest',body.contest],['topic',body.topic],['difficulty',body.difficulty],['position',body.position]];
    check(!body.difficulty || difficulties.includes(body.difficulty),'Dificuldade inválida.');
    for (const [key,value] of options) {
      if (!value) continue;
      check(typeof value === 'string' && value.length < 120,'Filtro inválido.');
      filter.push(key + ' = ?');
      params.push(value);
    }
    const selected = body.subjects ?? [body.subject].filter(Boolean);
    check(Array.isArray(selected) && selected.length <= subjects.length && selected.every(subject => subjects.includes(subject)),'Disciplina inválida.');
    if (selected.length) {
      filter.push('subject IN (' + selected.map(() => '?').join(',') + ')');
      params.push(...selected);
    }
    const adaptive=mode==='exam'&&body.strategy==='adaptive';
    const order=adaptive?"CASE WHEN EXISTS (SELECT 1 FROM answers a WHERE a.user_id=? AND a.question_id=questions.id AND a.correct=0) THEN 0 ELSE 1 END, RANDOM()":'RANDOM()';
    const orderParams=adaptive?[user.id]:[];
    const fields = 'SELECT id,prompt,alternatives,solution,explanation,difficulty,kind,subject,topic,origin,board,style_board,source';
    const query = fields + ' FROM questions WHERE ' + filter.join(' AND ');
    let rows;
    if (snapshot) rows=snapshot;
    else if (body.distribution) {
      check(mode==='exam' && Array.isArray(body.distribution) && body.distribution.length<=12 && !body.topic &&
        body.distribution.every(row=>row && typeof row.topic==='string' && row.topic.length>0 && row.topic.length<=120 &&
          Number.isInteger(row.count) && row.count>0) && new Set(body.distribution.map(row=>row.topic)).size===body.distribution.length &&
        body.distribution.reduce((sum,row)=>sum+row.count,0)===count,'A distribuição deve usar assuntos distintos e somar a quantidade de questões.');
      rows=[];
      for (const row of body.distribution) {
        const items=await writer.all(query+' AND topic=? ORDER BY '+order+' LIMIT ?',...params,row.topic,...orderParams,row.count);
        check(items.length===row.count,'Questões insuficientes para o assunto '+row.topic+'.');
        rows.push(...items);
      }
    } else if (mode === 'survival' && !body.difficulty) {
      rows = [];
      for (const difficulty of difficulties) {
        const quota = Math.floor(count / difficulties.length) + Number(difficulty === 'Fácil' && count % difficulties.length === 1 ||
          difficulty !== 'Difícil' && count % difficulties.length === 2);
        rows.push(...await writer.all(query + ' AND difficulty=? ORDER BY RANDOM() LIMIT ?',...params,difficulty,quota));
      }
      if (rows.length < count) {
        const excluded = rows.map(item => item.id);
        const additional = excluded.length ? ' AND id NOT IN (' + excluded.map(() => '?').join(',') + ')' : '';
        rows.push(...await writer.all(query + additional + ' ORDER BY RANDOM() LIMIT ?',...params,...excluded,count - rows.length));
      }
      rows.sort((left,right) => patterns[left.difficulty] - patterns[right.difficulty]);
    } else rows = await writer.all(query + ' ORDER BY '+order+' LIMIT ?',...params,...orderParams,count);
    check(rows.length >= (snapshot?1:3),'Há menos de três questões com esses filtros.');
    check(mode !== 'exam' || rows.length === count,'Há somente ' + rows.length + ' questões com essa combinação. Reduza a quantidade.');
    const id = randomUUID();
    const now = Date.now();
    const items=snapshot??[];
    if(!snapshot) for (const row of rows) items.push(await withKey(writer,{...row,alternatives:JSON.parse(row.alternatives)}));
    const penalty = Number(board==='Cebraspe'&&['board','exam'].includes(mode)&&body.penalty===true);
    check(!penalty||items.every(item=>item.kind==='boolean'),'O desconto Cebraspe exige itens de Certo e Errado.');
    async function save(tx) {
      await tx.run(`INSERT INTO assessments (id,user_id,mode,board,penalty,items,start_at,due_at,item_at,activity_title)
        VALUES (?,?,?,?,?,?,?,?,?,?)`,id,user.id,mode,board,penalty,JSON.stringify(items),now,now+minutes*60000,now,activity);
      if (mode==='exam' && body.navigator===true) await tx.run('INSERT INTO exam_workspace (assessment_id,contest,position) VALUES (?,?,?)',
        id,body.contest||'',body.position||'');
    }
    if (writer===db) await db.transaction(save);
    else await save(writer);
    return {id};
  }
  route('POST','/api/assessments',startAssessment);

  async function persistAttempts(tx,user,row,items,responses,now) {
    await tx.run('UPDATE users SET xp=xp WHERE id=?',user.id);
    let xpTotal=0;
    const intensive=await tx.one('SELECT session_id FROM intensive_steps WHERE assessment_id=?',row.id);
    for (const [index,response] of responses.entries()) {
      if (response.selection===null) continue;
      const item=items[index];
      const prior=response.correct && await tx.one('SELECT id FROM answers WHERE user_id=? AND question_id=? AND xp>0 LIMIT 1',user.id,item.id);
      const xp=response.correct&&!prior?15:0;
      xpTotal+=xp;
      const attempt=row.id+':'+index;
      await tx.run('INSERT INTO answers VALUES (?,?,?,?,?,?,?)',attempt,user.id,item.id,response.selection,Number(response.correct),xp,now);
      await rememberAnswer(tx,attempt,item,intensive?'intensive':'assessment',intensive?.session_id??row.id,response.ms);
    }
    if (xpTotal) await tx.run('UPDATE users SET xp=xp+? WHERE id=?',xpTotal,user.id);
    await studyMilestones(tx,user.id,xpTotal);
  }
  async function commit(tx,user,row,items,responses,now,saveAttempts=true) {
    if(saveAttempts) await persistAttempts(tx,user,row,items,responses,now);
    await tx.run('UPDATE assessments SET responses=?,finish_at=?,grade=?,correct=? WHERE id=?',JSON.stringify(responses),now,
      responses.reduce((sum,item)=>sum+item.points,0),responses.filter(item=>item.correct).length,row.id);
    await completeAdventure(tx,row,items,responses,now);
  }
  function grade(item,selection,penalty,multiplier,ms) {
    const correct=(item.accepted??[item.solution]).includes(selection);
    return {selection,correct,points:correct?multiplier:selection!==null&&penalty?-1:0,ms};
  }
  function report(row,items,responses,now) {
    return {correct:responses.filter(response=>response.correct).length,score:responses.reduce((total,response)=>total+response.points,0),
      elapsed:Math.min(Number(row.due_at),Number(row.finish_at??now))-Number(row.start_at),review:items.map((item,i)=>summarize(item,responses[i]))};
  }
  async function workspace(tx,user,row,exam,items,action,body,now,due) {
    const id=row.id;
    const event=await tx.one(`SELECT w.released,e.ends_at FROM event_workbook_entries w JOIN study_events e ON e.id=w.event_id
      WHERE w.assessment_id=?`,id);
    const embargo=Boolean(event && now<Number(event.ends_at));
    let index=exam.current_item;
    let finished=Boolean(row.finish_at);
    if (action==='draft' && !finished && !due) {
      check(body.index===index,'Já existe outra questão aberta. Atualize o simulado.',409);
      check(Number.isInteger(body.next)&&body.next>=0&&body.next<items.length && typeof body.marked==='boolean','Questão inválida.');
      check(body.selection===null||Number.isInteger(body.selection)&&body.selection>=0&&body.selection<items[index].alternatives.length,'Alternativa inválida.');
      const time=Math.max(0,now-Number(row.item_at));
      await tx.run('INSERT INTO exam_drafts VALUES (?,?,?,?,?) ON CONFLICT(assessment_id,item) DO UPDATE SET selection=excluded.selection,marked=excluded.marked,duration_ms=exam_drafts.duration_ms+excluded.duration_ms',
        id,index,body.selection,Number(body.marked),time);
      await tx.run('UPDATE exam_workspace SET current_item=? WHERE assessment_id=?',body.next,id);
      await tx.run('UPDATE assessments SET item_at=? WHERE id=?',now,id);
      index=body.next;
    }
    check(action!=='answer','Use a navegação do simulado para registrar a resposta.');
    const drafts=await tx.all('SELECT item,selection,marked,duration_ms FROM exam_drafts WHERE assessment_id=?',id);
    const byIndex=new Map(drafts.map(item=>[item.item,item]));
    let responses=finished?JSON.parse(row.responses):null;
    if (!finished && (action==='finish'||due && action)) {
      responses=items.map((item,i)=>grade(item,byIndex.get(i)?.selection??null,row.penalty,1,byIndex.get(i)?.duration_ms??0));
      await commit(tx,user,row,items,responses,now,!event);
      finished=true;
    }
    if(finished&&event&&!event.released&&!embargo) {
      const released=await tx.run('UPDATE event_workbook_entries SET released=1 WHERE assessment_id=? AND released=0',id);
      if(released) await persistAttempts(tx,user,row,items,responses,Number(row.finish_at??now));
    }
    const prior=finished ? await tx.one(`SELECT a.grade,a.correct,a.items FROM assessments a JOIN exam_workspace w ON w.assessment_id=a.id
      WHERE a.user_id=? AND a.finish_at IS NOT NULL AND a.start_at<? AND a.id<>? AND a.board=? AND a.penalty=?
      AND w.position=? AND w.contest=? ORDER BY a.start_at DESC LIMIT 1`,user.id,row.start_at,id,row.board,row.penalty,exam.position,exam.contest):null;
    const question=finished||due?null:publicItem(items[index]);
    if(question && event) delete question.id;
    return {id,mode:row.mode,board:row.board,penalty:Boolean(row.penalty),index,total:items.length,navigator:true,activity:row.activity_title,
      adventure:await adventureRun(tx,id),
      startAt:Number(row.start_at),dueAt:Number(row.due_at),finished,expired:due,question,embargoUntil:embargo?Number(event.ends_at):null,
      drafts:drafts.map(({item,selection,marked})=>({item,selection,marked:Boolean(marked)})),
      result:finished&&!embargo?{...report(row,items,responses,now),previous:prior?{score:prior.grade,correct:prior.correct,total:JSON.parse(prior.items).length}:null}:null};
  }
  async function process(ctx, action) {
    const user = requireUser(ctx.user);
    const id = ctx.params.id;
    return db.transaction(async tx => {
      if (action) await tx.run('UPDATE assessments SET item_at = item_at WHERE id = ? AND user_id = ?',id,user.id);
      const row = await tx.one('SELECT * FROM assessments WHERE id = ? AND user_id = ?',id,user.id);
      check(row,'Sessão não encontrada.',404);
      const items = JSON.parse(row.items);
      const responses = JSON.parse(row.responses);
      const index = responses.length;
      const now = Date.now();
      const due = now >= Number(row.due_at);
      const exam=await tx.one('SELECT * FROM exam_workspace WHERE assessment_id=?',id);
      if (exam) return workspace(tx,user,row,exam,items,action,ctx.body,now,due);
      const intensive=await tx.one('SELECT session_id FROM intensive_steps WHERE assessment_id=?',id);
      check(action!=='draft','Sessão sem navegação de prova.');
      let finished = Boolean(row.finish_at);
      let feedback = null;
      if (!finished && action) {
        let end = due || action === 'finish';
        if (!end) {
          check(ctx.body.index === index,'A resposta já foi registrada. Atualize a sessão.',409);
          const item = items[index];
          const selection = ctx.body.selection;
          check(selection === null || Number.isInteger(selection) && selection >= 0 && selection < item.alternatives.length,'Alternativa inválida.');
          const response=grade(item,selection,row.penalty,row.mode==='survival'?patterns[item.difficulty]:1,Math.max(0,now-Number(row.item_at)));
          responses.push(response);
          if (row.mode !== 'exam') feedback = summarize(item,response);
          end = responses.length >= items.length || row.mode === 'survival' && !response.correct;
        }
        if (end) {
          finished = true;
          await commit(tx,user,row,items,responses,now);
        } else {
          await tx.run('UPDATE assessments SET responses=?, item_at=? WHERE id=?',JSON.stringify(responses),now,id);
        }
      }
      return {
        id,mode:row.mode,board:row.board,penalty:Boolean(row.penalty),index:responses.length,total:items.length,
        activity:row.activity_title,adventure:await adventureRun(tx,id),intensiveId:intensive?.session_id??null,
        startAt:Number(row.start_at),dueAt:Number(row.due_at),expired:due,finished,feedback,
        question:!finished && !due ? publicItem(items[responses.length]) : null,
        result:finished?report(row,items,responses,now):null
      };
    });
  }
  route('GET','/api/assessments/:id',ctx => process(ctx,null));
  route('POST','/api/assessments/:id/answer',ctx => process(ctx,'answer'));
  route('PUT','/api/assessments/:id/draft',ctx => process(ctx,'draft'));
  route('POST','/api/assessments/:id/finish',ctx => process(ctx,'finish'));
  return startAssessment;
}
