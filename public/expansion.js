import { icon } from './icons.js';
import { badge, button, empty, esc, heading, input, link, num, outcomeLabel, progress, select, state } from './views.js';
import { answers,arenaBanner,categoryLabel,mascot } from './arena-presentation.js';
import { getArenaSettings } from './arena-audio.js';
import { historyRecord } from './product.js';
import { journeyPreview } from './journey-stages.js';
import { adventureMap,isAdventureMode } from './adventure-map.js';

const pages = {
  banca: ['Modo Banca','Treine no formato de cobrança da organizadora escolhida.','board'],
  simulados: ['Simulados','Configure uma prova de treino com cronômetro e revisão ao final.','exam'],
  sobrevivencia: ['Sobrevivência','Avance na sequência até errar. Questões mais difíceis valem mais.','survival']
};
const pairs = rows => rows.map(row => [row.id,row.name]);
const fieldset = (label, inner) => '<fieldset><legend>' + label + '</legend><div class="pill-row">' + inner + '</div></fieldset>';
const formError = '<p class="form-error" role="alert" hidden></p>';
const checkList = (name, values, selected = []) => values.map(value => '<label class="check-chip"><input type="checkbox" name="' +
  name + '" value="' + esc(value) + '"' + (selected.includes(value) ? ' checked' : '') + '>' + esc(value) + '</label>').join('');
const submit = label => '<button class="btn primary" type="submit">' + label + icon('arrow',17) + '</button>';
const localDate = value => value ? new Date(Number(value)).toLocaleDateString('pt-BR') : '';

function arenaStudy(run,route) {
  const title=run.activity || 'Sobrevivência';
  const duration=run.dueAt-run.startAt;
  const guide=getArenaSettings().mascot && !state.mascot?.muted;
  const feedback=run.feedback;
  const mood=feedback?.correct?'right':feedback?'wrong':run.expired?'timeout':'';
  const correction=feedback?'<div class="arena-feedback '+mood+'" role="status"><span class="arena-impact" aria-hidden="true">'+
    icon(feedback.correct?'check':'close',23)+'</span><div><strong>'+(feedback.correct?'Resposta certa!':'Quase!')+'</strong><small>'+
    (feedback.accepted ?? [feedback.solution]).map(index=>esc(feedback.alternatives[index])).join(' / ')+'</small></div></div>'+
    '<details class="arena-explanation"><summary>Ver explicação</summary><p>'+esc(feedback.explanation)+'</p></details>':'';
  const body=run.finished?'<section class="arena-stage arena-result '+(run.result.correct===run.total?'result-win':'')+'">'+
    '<div class="arena-result-emblem" aria-hidden="true">'+icon(run.result.correct===run.total?'trophy':'target',52)+'</div>'+
    '<h2 tabindex="-1" data-arena-focus>'+ (run.result.correct===run.total?'Desafio perfeito!':'Desafio concluído')+'</h2>'+
    '<p>'+num(run.result.score)+' pontos · '+run.result.correct+'/'+run.total+' acertos · '+Math.round(run.result.elapsed/1000)+' s</p>'+
    (run.adventure?adventureResult(run):'')+correction+mascot(mood,guide)+'<div class="arena-controls">'+
    link(route,run.adventure?'Voltar ao mapa':'Voltar aos desafios','back','arena-button')+
    button('share-result','Compartilhar','star','arena-text-button','data-type="assessment" data-id="'+esc(run.id)+'"')+'</div></section>':
    run.expired?'<section class="arena-stage arena-result"><h2 tabindex="-1" data-arena-focus>Tempo esgotado</h2>'+
      mascot('timeout',guide)+button('finish-assessment','Ver resultado','check','arena-button')+'</section>':
    '<section class="arena-stage arena-question">'+correction+'<div class="arena-question-top">'+categoryLabel(run.question.subject)+
    '<span>'+esc(run.question.difficulty)+'</span></div><h2 tabindex="-1" data-arena-focus>'+esc(run.question.prompt)+'</h2>'+
    '<form data-form="assessment-answer" class="arena-answer-form">'+formError+answers(run.question,null,null,true)+
    '<div class="arena-controls"><button type="submit" class="arena-button">Confirmar resposta '+icon('arrow',17)+'</button>'+
    button('skip-assessment','Deixar em branco','arrow','arena-text-button')+button('finish-assessment','Encerrar sessão',null,'arena-text-button')+
    '</div></form>'+mascot(mood,guide)+'</section>';
  const review=run.finished?'<section class="panel simple-block arena-review"><h2>Correção</h2><div class="line-list">'+run.result.review.map(item=>
    '<details class="result-item"><summary>'+outcomeLabel(item.selection===null?null:item.correct)+' · '+esc(item.prompt)+
    '</summary><p>Gabarito: '+(item.accepted ?? [item.solution]).map(index=>esc(item.alternatives[index])).join(' / ')+'</p><p>'+
    esc(item.explanation)+'</p></details>').join('')+'</div></section>':'';
  return (run.intensiveId?link('intensivao/'+run.intensiveId,'Voltar ao Intensivão','back','back-link'):'')+
    (run.adventure?link(run.adventure.route,'Voltar ao mapa','back','back-link'):'')+
    '<div class="arena-study" data-arena-study><div class="arena-game"><header class="arena-game-header"><div><p class="arena-eyebrow">ARENA APROVADOS</p><h1>'+
    esc(title)+'</h1></div>'+button('arena-settings','Áudio e mascote','settings','arena-text-button')+'</header>'+
    '<div class="arena-game-body"><div class="arena-timeline"><span>'+(run.finished?'Resultado':'Questão '+Math.min(run.total,run.index+1)+' de '+run.total)+
    '</span>'+progress(run.index,run.total)+' '+(!run.finished&&!run.expired?'<strong data-clock aria-label="Tempo restante">—</strong>':'')+
    '</div>'+(!run.finished&&!run.expired?'<progress class="arena-clock-track" aria-label="Tempo da sessão" max="'+duration+'" value="'+duration+
    '" data-arena-study-clock></progress>':'')+body+'</div></div>'+review+'</div>';
}
const examDate = value => value ? value.split('-').reverse().join('/') : 'Sem data informada';

export function studyCards() {
  return '<section class="study-shortcuts" aria-label="Planejamento de estudos">' + [
    ['file','violet','Raio-X do Edital','Transforme o conteúdo programático em um mapa de estudos.','raiox'],
    ['chart','blue','Caminho até a Posse','Defina sua meta e veja as próximas prioridades de estudo.','caminho'],
    ['refresh','amber','Caderno de erros','Refaça questões e acompanhe as revisões programadas.','caderno']
  ].map(([symbol,tone,title,copy,route]) => '<a class="study-card panel" href="#/' + route + '">' + badge(symbol,tone,22) +
    '<div><h3>' + title + '</h3><p>' + copy + '</p></div>' + icon('chevron',18) + '</a>').join('') + '</section>';
}
export function activityPicker(path, data, active) {
  const [title,copy,mode] = pages[path];
  const catalog = state.catalog;
  const boards = catalog.boardProfiles;
  const config = mode === 'survival' ? '<p>O primeiro erro encerra a sessão. O recorde é calculado pelo servidor.</p>' :
    '<div class="filter-fields">' +
    select('board','Banca',Object.keys(boards),active,mode === 'board' ? 'Selecione uma banca' : 'Todas as bancas') +
    select('contest','Concurso',pairs(catalog.contests),'','Todos os concursos') +
    select('position','Cargo',[],'','Todos os cargos') +
    select('subject','Disciplina',catalog.subjects,'','Todas as disciplinas') +
    select('topic','Assunto',[...new Set(catalog.topics.map(item => item.topic))],'','Todos os assuntos') +
    select('difficulty','Dificuldade',catalog.difficulties,'','Qualquer dificuldade') +
    input('count','Quantidade','number','min="3" max="30" required',mode === 'board' ? 5 : 10) +
    input('minutes','Minutos','number','min="1" max="120" required',10) + '</div>' +
    '<label class="check-chip"><input type="checkbox" name="penalty"> Descontar um ponto por erro em itens Cebraspe de Certo ou Errado</label>'+
    (mode==='exam'?select('strategy','Montagem',[['mixed','Combinação dos filtros'],['adaptive','Adaptativa · prioriza questões já erradas']],'mixed')+
      '<details><summary>Distribuir questões por assunto</summary><label>Um assunto e sua quantidade por linha'+
      '<textarea name="distribution" rows="3" placeholder="Concordância | 4"></textarea></label><small>A soma deve ser igual à quantidade total.</small></details>':'');
  const history = data.attempts?.length ? '<div class="line-list">' + data.attempts.map(item =>
    '<div><strong>' + (item.finish_at ? 'Resultado' : 'Sessão em andamento') + (item.board ? ' · ' + esc(item.board) : '') +
    '</strong><p>' + localDate(item.start_at) + ' · ' + (item.finish_at ? item.grade + ' pontos · ' + item.correct + ' acertos' : item.answered + ' de ' + item.total + ' registradas') +
    '</p>' + link('sessao/' + item.id,item.finish_at ? 'Consultar correção' : 'Retomar') + '</div>').join('') + '</div>' : '<p>Suas sessões aparecem aqui.</p>';
  return link('jogar','Voltar aos modos','back','back-link') + heading(title,copy) +
    '<div class="home-columns"><section class="panel simple-block"><h2>Nova sessão</h2>' +
    (active && boards[active] ? '<p>' + esc(boards[active].description) + '</p>' : '') +
    '<form class="profile-form" data-form="start-assessment"><input type="hidden" name="mode" value="' + mode + '">' +
    formError + config + submit('Começar') + '</form></section><aside>' +
    (mode === 'board' ? '<section class="panel simple-block"><h2>Desempenho por banca</h2><p>' +
      data.stats.count + ' resolvidas · ' + (data.stats.count ? Math.round(100 * data.stats.hits / data.stats.count) + '%' : '—') +
      ' de aproveitamento · ' + Math.round(data.stats.meanMs / 1000) + ' s em média</p>' +
      '<div class="pill-row">' + data.stats.topics.map(([topic,count]) => '<span class="pill">' + esc(topic) + ' · ' + count + '</span>').join('') + '</div></section>' : '') +
    (mode === 'survival' ? '<section class="panel simple-block"><h2>Recordes</h2>' + (data.leaderboard.length ?
      '<ol>' + data.leaderboard.map(player => '<li>' + esc(player.name) + ' · ' + num(player.score) + ' pontos</li>').join('') + '</ol>' :
      '<p>Seu recorde aparece após a primeira sessão.</p>') + '</section>' : '') +
    '<section class="panel simple-block"><h2>Histórico</h2>' + history + '</section></aside></div>';
}

export function assessment(run) {
  if (run.navigator) return (run.adventure&&run.finished?adventureResult(run):'')+professionalExam(run);
  if (run.activity || run.mode==='survival') return arenaStudy(run,run.adventure?.route??(run.activity?'central-desafios':'sobrevivencia'));
  const title = ({exam:'Simulado',board:'Modo ' + run.board,survival:'Sobrevivência'})[run.mode];
  const route = ({exam:'simulados',board:'banca',survival:'sobrevivencia'})[run.mode];
  const back = link(route,'Voltar para ' + ({exam:'simulados',board:'Modo Banca',survival:'sobrevivência'})[run.mode],'back','back-link');
  if (run.finished) {
    const grouped = new Map();
    for (const question of run.result.review) {
      const label = question.subject + ' · ' + question.topic;
      const current = grouped.get(label) ?? [0,0];
      current[0] += Number(question.correct);
      current[1] += 1;
      grouped.set(label,current);
    }
    return back + heading(title,'Resultado e revisão da sessão.') +
      '<section class="panel simple-block"><div class="quiz-top"><h2>' + num(run.result.score) + ' pontos</h2><span>' +
      run.result.correct + '/' + run.total + ' acertos · ' + Math.round(run.result.elapsed / 1000) + ' s</span></div>' +
      '<div class="pill-row session-topics">' + [...grouped].map(([label,[hits,total]]) => '<span class="pill">' + esc(label) + ' · ' + hits + '/' + total + '</span>').join('') + '</div>'+
      button('share-result','Compartilhar resultado','star','text-link','data-type="assessment" data-id="'+run.id+'"')+'</section>' +
      '<section class="panel simple-block"><h2>Correção</h2><div class="line-list">' + run.result.review.map(item =>
      '<details class="result-item"><summary>' + (item.correct ? 'Correta' : item.selection === null ? 'Em branco' : 'Incorreta') + ' · ' +
      esc(item.prompt) + '</summary><p>Gabarito: ' + (item.accepted??[item.solution]).map(index=>esc(item.alternatives[index])).join(' / ') + '</p><p>' + esc(item.explanation) + '</p></details>').join('') +
      '</div></section>';
  }
  if (run.expired) return back + heading(title,'O tempo da sessão terminou.') + button('finish-assessment','Ver resultado','check');
  const question = run.question;
  return back + heading(title,run.penalty ? 'Um ponto por acerto, menos um por erro e zero em branco.' : 'Registre uma resposta ou avance em branco.') +
    '<section class="panel quiz"><div class="quiz-top"><div><span class="pill violet">' + esc(question.subject) + '</span> <span class="pill">' +
    esc(question.difficulty) + '</span></div><strong class="session-clock" data-clock aria-label="Tempo restante">—</strong></div>' +
    '<p class="question-meta">Questão ' + (run.index + 1) + ' de ' + run.total + '</p>' + progress(run.index,run.total,'violet') +
    (run.feedback ? '<p class="answer-feedback ' + (run.feedback.correct ? 'green' : 'amber') + '">' +
      (run.feedback.correct ? 'Acertou. ' : 'Gabarito anterior: ' + esc(run.feedback.alternatives[run.feedback.solution]) + '. ') +
      esc(run.feedback.explanation) + '</p>' : '') +
    '<h2 class="session-prompt">' + esc(question.prompt) + '</h2><form class="profile-form" data-form="assessment-answer">' + formError +
    '<div class="answers">' + question.alternatives.map((item,index) => '<label class="answer answer-radio"><input type="radio" name="selection" value="' +
      index + '" required><span>' + 'ABCDEF'[index] + '</span>' + esc(item) + '</label>').join('') + '</div>' +
    '<div class="quiz-footer">' + button('finish-assessment','Encerrar sessão',null,'text-link') + button('skip-assessment','Deixar em branco','arrow','btn secondary') +
    submit('Confirmar resposta') + '</div></form><p class="question-meta">' + esc(question.source) + (question.style_board ? ' · Estilo ' +
    esc(question.style_board) : '') + '</p></section>';
}

function adventureResult(run) {
  const {stars,world}=run.adventure;
  return '<p class="adventure-session-result" role="status">'+icon(stars?'star':'target',20)+' '+
    esc(stars===3?'Três estrelas! Fase perfeita de '+world+'.':stars?stars+' '+(stars===1?'estrela':'estrelas')+' na fase.':
      'Meta da fase ainda não atingida. Consulte a correção e tente novamente.')+'</p>';
}

function professionalExam(run) {
  const back=link(run.adventure?.route??'simulados',run.adventure?'Voltar ao mapa':'Voltar aos simulados','back','back-link');
  const title=run.board?'Simulado · '+esc(run.board):'Simulado';
  const marked=new Map(run.drafts.map(row=>[row.item,row]));
  const registered=run.drafts.filter(row=>row.selection!==null).length;
  if(run.finished&&run.embargoUntil) return back+heading(title,'Entrega registrada')+
    '<section class="panel simple-block"><h2>Correção após o prazo</h2><p>'+registered+' questões com resposta. O gabarito ficará disponível após '+
    new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short'}).format(run.embargoUntil)+'.</p>'+
    link('desafios-amigos','Voltar aos desafios','target','btn primary')+'</section>';
  if(run.finished) {
    const result=run.result;
    const missed=result.review.filter(item=>item.selection===null).length;
    const splits=new Map();
    for(const item of result.review) {
      for(const label of [item.subject,item.subject+' · '+item.topic]) {
        const segment=splits.get(label)??{total:0,correct:0};
        segment.total+=1; segment.correct+=Number(item.correct); splits.set(label,segment);
      }
    }
    const ratios=[...splits].sort((a,b)=>a[1].correct/a[1].total-b[1].correct/b[1].total);
    return back+heading(title,'Resultado da entrega')+
      '<div class="product-columns"><section class="panel simple-block"><h2>'+num(result.score)+' pontos</h2><p>'+
      result.correct+' acertos · '+(run.total-missed-result.correct)+' erros · '+missed+' em branco · '+Math.round(result.elapsed/60000)+' min</p>'+
      (result.previous?'<p>Último simulado com estes critérios de banca, cargo e pontuação · '+result.previous.correct+'/'+result.previous.total+
      ' acertos · '+result.previous.score+' pontos.</p>':'')+
      button('share-result','Compartilhar resultado','star','text-link','data-type="assessment" data-id="'+run.id+'"')+'</section>'+
      '<section class="panel simple-block"><h2>Aproveitamento</h2><ul class="product-list">'+ratios.map(([key,{total,correct}])=>'<li><strong>'+
      esc(key)+'</strong><small> · '+correct+'/'+total+'</small>'+progress(correct,total,'violet')+'</li>').join('')+'</ul></section></div>'+
      '<section class="panel simple-block"><h2>Correção</h2>'+result.review.map(item=>
        '<details class="product-record"><summary>'+(item.selection===null?'Em branco':item.correct?'Acerto':'Erro')+' · '+esc(item.prompt)+
        '</summary><div class="product-record-body"><p>Sua resposta · '+esc(item.alternatives[item.selection]??'Em branco')+'</p><p>Gabarito · '+
        (item.accepted??[item.solution]).map(index=>esc(item.alternatives[index])).join(' / ')+'</p><p>'+esc(item.explanation)+'</p>'+
        link('treino?'+new URLSearchParams({subject:item.subject,topic:item.topic}),'Praticar este assunto','book')+'</div></details>').join('')+'</section>';
  }
  if(run.expired) return back+heading(title,'Tempo esgotado. As respostas salvas estão prontas para correção.')+
    button('exam-submit','Entregar respostas salvas','check');
  const current=marked.get(run.index);
  return back+heading(title,run.penalty?'Certo soma um ponto. Errado desconta um ponto. Em branco vale zero.':'Respostas salvas podem ser alteradas até a entrega.')+
    '<form class="exam-board" data-form="exam-draft"><div class="product-columns"><section class="panel simple-block">'+formError+
    '<div class="quiz-top"><div><span class="pill violet">'+esc(run.question.subject)+'</span><p>Questão '+(run.index+1)+' de '+run.total+
    '</p></div><strong class="session-clock" data-clock aria-label="Tempo restante">—</strong></div>'+
    '<h2 class="exam-prompt" data-arena-focus tabindex="-1">'+esc(run.question.prompt)+'</h2><div class="answers">'+run.question.alternatives.map((item,index)=>
      '<label class="answer answer-radio"><input type="radio" name="selection" value="'+index+'"'+(current?.selection===index?' checked':'')+
      '><span>'+'ABCDEF'[index]+'</span>'+esc(item)+'</label>').join('')+
    '<label class="answer answer-radio"><input type="radio" name="selection" value=""'+(current?.selection==null?' checked':'')+'> Deixar em branco</label></div>'+
    '<label class="check-chip"><input type="checkbox" name="marked"'+(current?.marked?' checked':'')+'> Marcar para revisão</label>'+
    '<div class="pill-row exam-actions"><button type="submit" name="next" value="'+run.index+'" class="btn secondary">Salvar</button>'+
    (run.index>0?'<button type="submit" name="next" value="'+(run.index-1)+'" class="btn secondary">Anterior</button>':'')+
    (run.index+1<run.total?'<button type="submit" name="next" value="'+(run.index+1)+'" class="btn primary">Próxima questão</button>':'')+'</div></section>'+
    '<aside class="panel simple-block"><h2>Caderno de prova</h2><p>'+registered+'/'+run.total+' questões com resposta salva</p>'+
    progress(registered,run.total,'violet')+'<div class="exam-numbers">'+Array.from({length:run.total},(_,index)=>{
      const row=marked.get(index);
      const description=row?.marked?'marcada para revisão':row?.selection!=null?'respondida':'em branco';
      return '<button type="submit" name="next" value="'+index+'" class="exam-number '+(row?.marked?'flagged':row?.selection!=null?'answered':'')+
        '" aria-current="'+(index===run.index?'step':'false')+'" aria-label="Questão '+(index+1)+', '+description+'">'+(index+1)+'</button>';
    }).join('')+'</div><button type="submit" name="next" value="review" class="btn primary">Revisar entrega</button></aside></div></form>';
}

const serializeTopics = topics => topics.map(item => [item.subject,item.topic,item.subtopic].filter(Boolean).join(' | ')).join('\n');
export function notices(data, detail) {
  const item = detail?.notice;
  const catalog = state.catalog;
  const revision = detail?.current ?? 0;
  return heading('Raio-X do Edital','Organize o conteúdo programático e acompanhe as lacunas da preparação.') +
    (detail ? '<section class="panel simple-block"><div class="section-head"><div><h2>' + esc(item.title) + '</h2><p>' +
      [item.organization,item.position,item.board].filter(Boolean).map(esc).join(' · ') + '</p><p>Prova: ' + esc(examDate(item.exam_date)) + ' · ' +
      ({pdf:'Extraído de PDF e revisado pelo usuário',catalog:'Modelo de estudo do catálogo',manual:'Conteúdo informado pelo usuário'})[item.origin] +
      '</p></div>' + select('notice-version','Revisão',detail.versions.map(row => [row.version,'Versão ' + row.version]),item.version) + '</div>' +
      '<div class="subject-map">' + [...new Set(detail.topics.map(topic => topic.subject))].map(subject => {
        const rows = detail.topics.filter(topic => topic.subject === subject);
        const mastered = rows.filter(row => row.mastery === 'Dominado').length;
        return '<details open class="subject-section"><summary><strong>' + esc(subject) + '</strong><small>' + mastered + ' de ' + rows.length + ' assuntos dominados</small></summary>' +
          progress(mastered,rows.length,'violet') + '<div class="line-list">' + rows.map(row => '<div class="topic-row"><div><strong>' +
          esc(row.topic) + (row.subtopic ? ' · ' + esc(row.subtopic) : '') + '</strong><p>' + row.available + ' no banco · ' +
          (row.accuracy === null ? 'Sem respostas recentes' : row.accuracy + '% de acertos recentes') + '</p></div><span class="pill ' +
          (row.mastery === 'Dominado' ? 'green' : 'violet') + '">' + esc(row.mastery) + '</span>' +
          (row.available ? link('treino?' + new URLSearchParams({subject:row.subject,topic:row.bankTopic,subtopic:row.bankSubtopic}),'Praticar') :
            '<span class="gap-label">Lacuna no banco</span>') + '</div>').join('') + '</div></details>';
      }).join('') + '</div></section>' : '') +
    '<div class="home-columns study-detail"><section class="panel simple-block"><h2>' + (detail ? 'Atualizar conteúdo programático' : 'Adicionar edital') +
    '</h2><p>Revise o texto extraído antes de salvar. A atualização cria uma versão e preserva as respostas anteriores.</p>' +
    '<form data-form="notice-preview" class="profile-form">' + formError +
    select('template','Trilha cadastrada',pairs(catalog.contests),'','Escolher trilha') +
    '<label>PDF do edital<input type="file" name="file" accept=".pdf,application/pdf"></label>' +
    '<label>Ou cole o trecho do conteúdo programático<textarea name="text" rows="3" maxlength="60000"></textarea></label>' +
    '<button type="submit" class="btn secondary">Preencher conteúdo para revisão</button></form><form class="profile-form" data-form="notice-save">' + formError +
    '<input type="hidden" name="id" value="' + esc(item?.notice_id) + '"><input type="hidden" name="origin" value="' + esc(item?.origin ?? 'manual') +
    '"><input type="hidden" name="hash"><input type="hidden" name="contest" value="' + esc(item?.contest) + '">' +
    '<div class="two-cols">' + input('title','Nome do concurso','text','required maxlength="150"',item?.title) +
    input('organization','Órgão','text','maxlength="150"',item?.organization) + input('position','Cargo','text','maxlength="120"',item?.position) +
    select('board','Banca',catalog.boardDirectory,item?.board,'Sem banca informada') + input('examDate','Data da prova (se confirmada)','date','',item?.exam_date) +
      '</div><div class="two-cols"><label>Critérios de avaliação<textarea name="evaluation" maxlength="1500" rows="3">'+esc(item?.evaluation)+
      '</textarea></label><label>Requisitos do cargo<textarea name="requirements" maxlength="1500" rows="3">'+esc(item?.requirements)+
      '</textarea></label></div><label>Uma linha por item no formato Disciplina | assunto | subassunto<textarea name="syllabus" rows="9" maxlength="32000" required>' +
    esc(detail ? serializeTopics(detail.topics) : '') + '</textarea></label>' +
    submit(revision ? 'Salvar nova revisão' : 'Salvar edital') + '</form></section><aside class="panel simple-block"><h2>Meus editais</h2>' +
    (data.notices.length ? '<div class="line-list">' + data.notices.map(row => '<div><strong>' + esc(row.title) +
    '</strong><p>Versão ' + row.current_version + '</p>' + link('raiox/' + row.id,'Ver mapa') + '</div>').join('') + '</div>' :
    '<p>Adicione um edital para começar.</p>') + (detail ? link('raiox','Adicionar outro edital') : '') + '</aside></div>';
}

export function journey(data, id, params=new URLSearchParams(), adventure=null) {
  const current = data.goals.find(row => row.id === id);
  const target = current ?? data.goals.find(row => row.primary) ?? data.goals[0];
  const trail=target??data.preview??journeyPreview();
  const draft = current ?? {};
  const catalog = state.catalog;
  const map=isAdventureMode(params,state.settings);
  const route=(goal,view)=>{
    const query=new URLSearchParams(params);
    query.set('modo',view);
    if(view==='painel') query.delete('mundo');
    if(view==='mapa') query.delete('editar');
    return 'caminho'+(goal?'/'+encodeURIComponent(goal):'')+'?'+query;
  };
  const viewLink=(view,preference,label,symbol,active)=>'<a class="btn '+(active?'primary':'secondary')+'" href="#/'+
    esc(route(current?.id??id,view))+'" data-journey-view="'+preference+'"'+(active?' aria-current="page"':'')+'>'+icon(symbol,16)+label+'</a>';
  const activeMode=map?'mapa':'painel';
  const title=heading('Jornada até a Posse',map?'':'Acompanhe sua preparação e registre seus marcos pessoais.',
    '<nav class="pill-row journey-views" aria-label="Visualização da jornada">'+viewLink('mapa','map','Mapa','flag',map)+
    viewLink('painel','summary','Painel','chart',!map)+'</nav>');
  if(map) return title+adventureMap(adventure,id,params);
  return title+
    (target ? '<section class="panel simple-block journey-summary"><div class="section-head"><div><h2>' + esc(target.title) +
      '</h2><p>' + esc(target.position) + (target.primary ? ' · Objetivo principal' : '') + ' · ' + esc(examDate(target.exam_date)) + '</p></div>' +
      link('treino' + (target.priorities[0] ? '?subject=' + encodeURIComponent(target.priorities[0].subject) : ''),'Estudar agora','play','btn primary') +
      '</div><div class="study-shortcuts"><div><strong>' + target.daily + '/' + target.target + '</strong><p>Questões de hoje</p>' +
      progress(Math.min(target.daily,target.target),target.target) + '</div><div><strong>' + target.week + '/' + target.target * 5 +
      '</strong><p>Questões nos últimos 7 dias</p>' + progress(Math.min(target.week,target.target * 5),target.target * 5) +
      '</div><div><strong>' + target.hours + ' min</strong><p>Disponíveis por dia</p></div></div></section>' : '') +
    '<div class="home-columns study-detail"><div>' + (target ? '<section class="panel simple-block"><h2>Próximos dias de estudo</h2>'+
    (target.studyPlan.length?'<ul class="product-list">'+target.studyPlan.map(item=>'<li><strong>'+
      item.date.split('-').reverse().join('/')+' · '+esc(item.action)+'</strong><p>'+esc(item.subject)+' · '+item.minutes+' min'+
      (item.questions?' · '+item.questions+' questões':'')+'</p>'+link(item.action==='Fazer simulado'?'simulados':item.action==='Revisar questões'?
        'caderno?subject='+encodeURIComponent(item.subject):'treino?subject='+encodeURIComponent(item.subject),'Abrir atividade','arrow')+
      '</li>').join('')+'</ul>':'<p>A data prevista passou ou é hoje. Atualize o objetivo ou registre a realização da prova.</p>')+
    '</section><section class="panel simple-block"><div class="section-head"><div><h2>Prioridades de estudo</h2>' +
    '<p>Com base nas respostas recentes e no conteúdo do objetivo.</p></div>' + link('simulados','Fazer simulado') + '</div><div class="line-list">' +
    target.priorities.map(row => '<div class="topic-row"><div><strong>' + esc(row.subject) + '</strong><p>' +
    (row.rate === null ? 'Sem respostas no objetivo' : row.rate + '% em ' + row.volume + ' questões') + '</p></div>' +
    link('treino?subject=' + encodeURIComponent(row.subject),'Praticar') + '</div>').join('') + '</div></section>':'')+
    ('<section class="panel simple-block"><h2>Marcos da jornada</h2>'+
    (target?'':'<p>Crie seu primeiro objetivo para acompanhar seu progresso.</p>')+
    '<ol class="milestones">' + trail.milestones.map(row => '<li class="' + (row.complete ? 'complete' : '') + '"' +(row.current?' aria-current="step"':'')+'>' +
    badge(row.complete ? 'check' : 'target',row.complete ? 'green' : 'violet',18) + '<div><strong>' + esc(row.name) + '</strong><p>' +
    esc(row.criterion) + '</p></div></li>').join('') + '</ol></section>')+
    '<section id="journey-goal" class="panel simple-block"><h2>' + (current ? 'Editar objetivo' : 'Novo objetivo') +
    '</h2><form data-form="goal" class="profile-form">' + formError + '<input type="hidden" name="id" value="' + esc(draft.id) + '">' +
    input('title','Objetivo','text','required maxlength="150"',draft.title) + '<div class="two-cols">' +
    select('contest','Concurso',pairs(catalog.contests),draft.contest,'Sem concurso cadastrado') +
    select('notice','Edital',data.notices.map(row => [row.id,row.title]),draft.notice_id,'Sem edital cadastrado') +
    input('position','Cargo','text','maxlength="120"',draft.position) +
    input('examDate','Data prevista','date','',draft.exam_date) +
    input('minutes','Minutos disponíveis por dia','number','min="15" max="600" required',draft.hours ?? 60) +
    select('baseline','Preparação inicial',['Iniciante','Intermediário','Avançado'],draft.baseline) +
    select('milestone','Marco registrado',[[0,'Em preparação'],[1,'Aprovação'],[2,'Nomeação'],[3,'Posse']],draft.milestone) +
    '<label class="check-chip"><input type="checkbox" name="examTaken"'+(draft.examTaken?' checked':'')+'> Já realizei a prova</label>'+
    '</div><details><summary>Disciplinas conhecidas</summary>' + fieldset('Já estudo estas disciplinas',checkList('known',catalog.subjects,draft.known)) +
    '</details><label class="check-chip"><input type="checkbox" name="primary"' + (draft.primary ? ' checked' : '') + '> Objetivo principal</label>' +
    submit('Salvar objetivo') + '</form></section></div><aside class="panel simple-block"><h2>Meus objetivos</h2>' +
    (data.goals.length ? '<div class="line-list">' + data.goals.map(goal => '<div><strong>' + esc(goal.title) +
    '</strong><p>' + (goal.primary ? 'Objetivo principal' : esc(examDate(goal.exam_date))) + '</p>' +
    link(esc(route(goal.id,activeMode)),'Abrir objetivo') + '</div>').join('') + '</div>' : '<p>Crie seu primeiro objetivo.</p>') +
    (current ? link(esc(route(null,activeMode)),'Novo objetivo') : '') + '</aside></div>';
}
export function mistakes(data, filters, detail=null) {
  const items = data.items.filter(row => (!filters.subject || row.subject === filters.subject) &&
    (!filters.board || (row.board || row.style_board) === filters.board) &&
    (!filters.contest || row.contest === filters.contest) && (!filters.topic || row.topic === filters.topic));
  const dateFormatter = new Intl.DateTimeFormat('pt-BR',{dateStyle:'short'});
  return heading('Caderno de erros','Volte às questões que exigem revisão e veja quando praticar de novo.') +
    '<section class="panel simple-block"><form data-form="review-filters"><div class="filter-fields">' +
    select('subject','Disciplina',[...new Set(data.items.map(row => row.subject))],filters.subject,'Todas') +
    select('topic','Assunto',[...new Set(data.items.map(row => row.topic))],filters.topic,'Todos') +
    select('board','Banca ou estilo',[...new Set(data.items.map(row => row.board || row.style_board).filter(Boolean))],filters.board,'Todas') +
    select('contest','Concurso',pairs(state.catalog.contests),filters.contest,'Todos') + '</div>' + submit('Filtrar') + '</form></section>' +
    (detail?.items.length?'<section class="panel simple-block"><h2>Tentativas da questão</h2><div class="pill-row">'+
      button('review-favorite',detail.items[0].favorite?'Remover dos favoritos':'Favoritar','bookmark','btn secondary',
        'data-id="'+esc(detail.items[0].id)+'" data-value="'+!detail.items[0].favorite+'"')+
      button('review-mastered',detail.row?.mastered?'Retomar revisão':'Marcar como dominada','check','btn secondary',
        'data-id="'+esc(detail.items[0].id)+'" data-value="'+!detail.row?.mastered+'"')+'</div>'+
      detail.items.map(historyRecord).join('')+'<form data-form="note" class="profile-form"><input type="hidden" name="id" value="'+esc(detail.items[0].id)+'">'+
      '<label>Observações<textarea name="note" maxlength="1600">'+esc(detail.items[0].note)+'</textarea></label>'+submit('Salvar observações')+
      '</form></section>':'')+
    '<section class="panel simple-block"><h2>Revisão inteligente</h2>' + (items.length ? '<div class="line-list">' + items.map(row =>
    '<div class="topic-row"><div><strong>' + esc(row.prompt) + '</strong><p>' + esc(row.subject) + ' · ' + esc(row.topic) + ' · ' +
    row.errors + ' erro(s) · ' + (row.mastered?'Dominada':row.ready ? 'Revisar agora' : 'Próxima revisão ' + dateFormatter.format(row.due)) + '</p></div>' +
    link('caderno/'+row.id,'Ver tentativas','book')+link('treino?id=' + row.id,'Refazer') + button('review-topic','Marcar assunto revisado','check','text-link',
      'data-subject="' + esc(row.subject) + '" data-topic="' + esc(row.topic) + '"') + '</div>').join('') + '</div>' :
    empty('refresh','Nenhum erro para revisar','As questões erradas aparecem aqui.',link('treino','Ir para o treino','arrow','btn primary'))) + '</section>';
}
export function sources(data) {
  return heading('Fontes de provas','Consulte as publicações externas das bancas.') +
    '<section class="panel simple-block"><div class="line-list">' + data.sources.map(item =>
      '<div><h3>' + esc(item.label) + '</h3><p>' + esc(item.board) + ' · ' + esc(item.license) + '</p><a class="text-link" target="_blank" rel="noopener noreferrer" href="' +
      esc(item.url) + '">Abrir fonte oficial</a></div>').join('') + '</div></section>';
}
