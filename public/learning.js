import { badge,button,empty,esc,heading,input,link,num,progress,select,state } from './views.js';
import { icon } from './icons.js';
import { arenaBanner,botAvatar } from './arena-presentation.js';

const error='<p class="form-error" role="alert" hidden></p>';
const submit=title=>'<button type="submit" class="btn primary">'+title+icon('chevron',16)+'</button>';
const hid=(key,value)=>'<input type="hidden" name="'+key+'" value="'+esc(value)+'">';
const pairs=rows=>rows.map(row=>[row.id,row.name]);
const kinds={book:'Caderno da prova',portal:'Portal oficial',preliminary:'Gabarito preliminar',definitive:'Gabarito definitivo',
  changed:'Alterado após recurso',multiple:'Mais de uma resposta aceita',annulled:'Questão anulada'};
const shortcut=(route,title)=>link(route,title,'chevron','btn secondary');
const attr=value=>'data-id="'+esc(value)+'"';
export function bots(data) {
  return arenaBanner('Treino contra IA','Mesmo caderno, mesmo relógio. Escolha quem quer enfrentar.',
    button('bot-random','Partida surpresa','zap','arena-button')+link('torneio-ia','Torneio contra IA','trophy','arena-text-button'))+
    '<div class="home-columns learning-layout"><div><section class="panel simple-block"><h2>Configure sua partida</h2><form class="profile-form" data-form="bot-start">'+error+
    '<fieldset><legend>Adversário</legend><div class="opponent-grid">'+data.opponents.map((row,i)=>
    '<label class="opponent-card"><input type="radio" name="opponent" value="'+esc(row.id)+'"'+(i===1?' checked':'')+' required>'+
    botAvatar(row.id)+'<strong>'+esc(row.name)+'</strong><small>'+esc(row.level)+'</small><span>'+esc(row.style)+'</span></label>').join('')+'</div></fieldset>'+
    '<div class="filter-fields">'+select('format','Formato',data.formats.map(item=>[item.id,item.label]),'duelo')+
    select('subject','Disciplina',state.catalog.subjects,'','Todas')+
    select('topic','Assunto',[...new Set(state.catalog.topics.map(row=>row.topic))],'','Todos')+
    select('contest','Concurso',pairs(state.catalog.contests),'','Todos')+select('position','Cargo',state.catalog.positions??[],'','Todos os cargos')+
    select('board','Banca ou estilo',state.catalog.boardDirectory,'','Todas')+select('difficulty','Dificuldade',state.catalog.difficulties,'','Todas')+
    input('count','Questões','number','required min="3" max="30"',5)+input('seconds','Segundos por questão','number','required min="8" max="60"',20)+'</div>'+
    '<p class="field-note" data-bot-format-info>Quantidade e tempo podem ser ajustados no duelo configurável.</p>'+
    submit('Iniciar partida')+'</form></section></div><aside class="panel simple-block"><h2>Seu histórico</h2><div class="line-list">'+
    (data.history.length?data.history.map(row=>'<div><strong>'+esc(row.opponent)+'</strong><p>'+
    (row.finished_at?(row.tied?'Empate':row.place===1?'Vitória':'Derrota')+' · '+row.score+' × '+row.rival:'Em andamento')+
    '</p>'+link('duelo/'+row.id,row.finished_at?'Rever partida':'Retomar partida')+'</div>').join(''):'<p>As partidas concluídas aparecem aqui.</p>')+
    '</div></aside></div>';
}
export function challenges(data,category='') {
  const all=[...new Set(data.presets.map(row=>row.category))];
  return arenaBanner('Central de desafios','Escolha pela habilidade que quer praticar ou pelo tempo disponível.',
    link('missoes','Minhas missões','target','arena-text-button'))+
    '<nav class="sport-grid" aria-label="Modalidades de desafio">'+
    [['missoes','Diários e semanais','calendar','amber'],['campanhas','Campanhas e eventos','flag','pink'],['treino-ia','Contra IA','swords','violet'],
      ['desafios-amigos','Amigos e personalizados','users','green'],['comunidade','Desafios de grupo','shield','blue'],
      ['arena','Torneios','trophy','amber'],['intensivao','Intensivões','zap','violet']].map(([route,label,symbol,color])=>
      '<a href="#/'+route+'">'+badge(symbol,color,21)+'<strong>'+label+'</strong></a>').join('')+'</nav>'+
    '<div class="section-tabs">'+link('central-desafios','Todos')+all.map(item=>link('central-desafios?categoria='+encodeURIComponent(item),esc(item))).join('')+'</div>'+
    '<div class="card-grid">'+data.presets.filter(item=>!category||item.category===category).map(item=>{
      const enabled=item.available>=item.count;
      const styles={Rápido:['zap','amber'],Resistência:['flame','pink'],Conhecimento:['book','violet'],Banca:['scale','blue']};
      const [symbol,color]=styles[item.category]??styles.Conhecimento;
      return '<section class="panel catalog-card challenge-tile '+color+'">'+badge(symbol,color,25)+'<span class="pill">'+esc(item.category)+'</span><h2>'+esc(item.title)+'</h2>'+
        '<p>'+esc(item.subject||item.board||'Banco completo')+' · '+item.count+' questões · '+item.minutes+' min</p>'+
        (enabled?button('challenge-launch','Começar','play','btn primary',attr(item.id)):
          '<small>'+item.available+' questões disponíveis para este filtro.</small>')+'</section>';
    }).join('')+'</div>';
}
export function missions(data,category='') {
  if (!data) return heading('Missões e campanhas','Entre para acompanhar seu progresso.')+
    empty('target','Sua jornada de estudo','As metas usam as atividades da sua conta.',button('learning-enter','Começar','user'));
  const items=data.list.filter(item=>item.category!=='Campanha');
  const groups=[...new Set(items.map(item=>item.category??'Diária'))];
  return heading('Missões','Metas de estudo e recompensas para a jornada.','<span class="counter amber">'+num(data.coins)+' moedas</span>')+
    '<nav class="section-tabs" aria-label="Missões">'+link('missoes','Todas')+groups.map(item=>link('missoes?categoria='+encodeURIComponent(item),esc(item))).join('')+
    link('campanhas','Campanhas','flag')+'</nav><div class="card-grid">'+items.filter(item=>!category||(item.category??'Diária')===category).map(missionCard).join('')+'</div>';
}
function missionCard(item) {
  const value=Math.min(item.count,item.goal);
  return '<section class="panel catalog-card"><span class="pill violet">'+esc(item.category??(item.code==='weekly'?'Semanal':'Diária'))+'</span>'+
    '<h2>'+esc(item.title)+'</h2><p>'+esc(item.description)+'</p>'+progress(value,item.goal,'violet')+
    '<small>'+value+'/'+item.goal+' · '+item.xp+' XP e '+item.coins+' moedas</small>'+
    (item.claimed?'<span class="pill green">Resgatada</span>':item.locked?'<span class="pill">Conclua a etapa anterior</span>':
      item.count>=item.goal?button('claim-challenge','Resgatar','star','btn primary',attr(item.code)):
      link(item.code.includes('bot')?'treino-ia':item.code.includes('review')?'caderno':item.code.includes('exam')?'simulados':'central-desafios','Praticar','play','btn secondary'))+'</section>';
}
export function campaigns(data) {
  if (!data) return heading('Campanhas','Escolha uma trilha de preparação.')+
    empty('flag','Seus objetivos','Entre para acompanhar as etapas.',button('learning-enter','Começar','user'));
  return heading('Campanhas','Jornadas de preparação com etapas de acerto, aplicação e revisão.',shortcut('missoes','Missões'))+
    '<section class="panel simple-block"><span class="pill amber">Evento semanal</span><h2>'+esc(data.event.title)+'</h2><p>'+
    esc(data.event.subject)+' · De '+data.event.from.split('-').reverse().join('/')+' até '+data.event.to.split('-').reverse().join('/')+' (encerramento)</p>'+
    '<div class="pill-row">'+link('missoes?categoria=Evento','Ver objetivo e recompensa')+link('treino?subject='+encodeURIComponent(data.event.subject),'Praticar tema')+
    '</div><ol class="ranking-list">'+data.leaders.map((row,i)=>'<li><span class="place">'+(i+1)+'</span><strong>'+esc(row.name)+'</strong>'+
    '<span class="rank-score">'+row.score+' acertos</span></li>').join('')+'</ol></section>'+
    data.campaigns.map(path=>'<details class="panel simple-block campaign-details"><summary><strong>'+esc(path.title)+'</strong><small>'+
      path.stages.filter(item=>item.claimed).length+'/'+path.stages.length+' etapas</small></summary><p>'+
      path.subjects.map(esc).join(' · ')+'</p><div class="card-grid">'+path.stages.map(missionCard).join('')+'</div></details>').join('');
}
export function exams(data,params,questions) {
  return heading('Provas e gabaritos','Consulte publicações oficiais e correções comentadas do banco APROVADOS.')+
    '<section class="panel simple-block"><h2>Publicações das bancas</h2><form class="profile-form" data-form="exam-library">'+
    '<div class="filter-fields">'+select('board','Banca',state.catalog.boardDirectory,params.get('board'),'Todas')+
    input('year','Ano','number','min="1900" max="2200"',params.get('year'))+
    select('key_state','Questões no banco',Object.entries(data.stages),params.get('key_state'),'Todos os gabaritos jogáveis')+'</div>'+submit('Filtrar')+'</form>'+
    '<div class="line-list">'+(data.documents.length?data.documents.map(row=>'<div><h3>'+esc(row.title)+'</h3><p>'+
    esc([row.board,row.organization,row.position,row.year||''].filter(Boolean).join(' · '))+'</p><p>'+esc(row.rights)+'</p>'+
    '<a class="text-link" href="'+esc(row.url)+'" target="_blank" rel="noopener noreferrer">'+esc(kinds[row.stage])+
    '</a></div>').join(''):'<p>Nenhuma publicação encontrada com esses filtros.</p>')+'</div></section>'+
    '<section class="panel simple-block"><h2>Correções do banco</h2><p>Consulte as anuladas e preliminares ou resolva uma questão para liberar a correção.</p>'+
    '<div class="line-list">'+(questions.questions.length?questions.questions.map(row=>'<div><h3>'+esc(row.prompt)+'</h3><p>'+esc(row.subject)+' · '+
      esc(kinds[row.key_state]??'Definitivo')+'</p>'+
      (row.answered || ['annulled','preliminary'].includes(row.key_state)?link('gabarito/'+row.id,'Ver gabarito'):link('treino?id='+row.id,'Resolver questão'))+
      '</div>').join(''):'<p>Nenhuma questão encontrada.</p>')+'</div>'+
      (questions.next==null?'':link('gabaritos?'+new URLSearchParams({...Object.fromEntries(params),offset:questions.next}),'Mais correções'))+'</section>';
}
export function keyView({question,current,revisions},edit=false) {
  const key=current;
  const prefix=heading('Gabarito comentado',esc(question.subject)+' · '+esc(question.topic),shortcut('gabaritos','Provas e gabaritos'));
  const fields=[question.organization,question.position,question.board,question.contest,question.year,question.subtopic].filter(Boolean).map(esc).join(' · ');
  return prefix+'<section class="panel quiz"><div class="pill-row"><span class="pill violet">'+esc(key.label)+'</span>'+
    (key.provenance==='ai_draft'?'<span class="pill amber">Explicação gerada por IA · revisão pendente</span>':
      key.provenance==='ai_reviewed'?'<span class="pill green">IA · validação editorial registrada</span>':'')+
    '</div><h2 class="session-prompt">'+esc(question.prompt)+'</h2><p class="question-meta">'+fields+'</p>'+
    '<ol class="key-options">'+question.options.map((text,i)=>'<li class="'+(key.accepted.includes(i)?'accepted':'')+'"><strong>'+
    'ABCDEF'[i]+' · '+esc(text)+'</strong>'+(key.accepted.includes(i)?'<span class="pill green">Aceita</span>':'')+
    (key.alternatives[i]?'<p>'+esc(key.alternatives[i])+'</p>':'')+'</li>').join('')+'</ol>'+
    '<div class="answer-feedback violet"><h3>Explicação</h3><p>'+esc(key.explanation)+'</p>'+
    (key.steps.length?'<ol>'+key.steps.map(step=>'<li>'+esc(step)+'</li>').join('')+'</ol>':'')+'</div><p class="question-meta">'+
    esc([question.source,question.reference,key.reference_date||question.referenceDate].filter(Boolean).join(' · '))+'</p>'+
    (key.source_url?'<a class="text-link" href="'+esc(key.source_url)+'" target="_blank" rel="noopener noreferrer">Abrir fonte registrada</a>':'')+'</section>'+
    '<section class="panel simple-block"><h2>Histórico do gabarito</h2><div class="line-list">'+revisions.map(row=>'<div><strong>'+
      esc(row.label)+'</strong><p>'+ (row.accepted.length?row.accepted.map(i=>'ABCDEF'[i]).join(', '):'Sem alternativa aceita')+
      (row.reason?' · '+esc(row.reason):'')+'</p></div>').join('')+'</div></section>'+
    (edit?'<section class="panel simple-block"><h2>Registrar nova revisão</h2><form class="profile-form" data-form="key-revise">'+error+hid('id',question.id)+
      select('state','Situação',Object.entries(kinds).filter(([id])=>!['book','portal'].includes(id)),key.state)+
      input('accepted','Respostas aceitas (exemplo A, C)','text','',key.accepted.map(i=>'ABCDEF'[i]).join(', '))+
      '<label>Explicação<textarea name="explanation" rows="4" required>'+esc(key.explanation)+'</textarea></label>'+
      '<label>Comentários por alternativa (uma linha para cada letra)<textarea name="alternatives" rows="4">'+esc(key.alternatives.join('\n'))+'</textarea></label>'+
      '<label>Etapas da resolução (uma por linha)<textarea name="steps" rows="4">'+esc(key.steps.join('\n'))+'</textarea></label>'+
      select('provenance','Origem',[['editorial','Editorial'],['ai_draft','Gerada por IA, pendente'],['ai_reviewed','Gerada por IA, validada']],key.provenance)+
      '<label class="check-chip"><input type="checkbox" name="validated"> Validação editorial concluída</label>'+
      input('sourceUrl','Publicação correspondente','url','',key.source_url)+input('referenceDate','Versão temporal da referência','date','',key.reference_date)+
      input('reason','Motivo da revisão')+submit('Salvar revisão')+'</form></section>':'');
}
export function gameSpotlight() {
  return '<section class="learning-banner games-banner"><div><span class="pill violet">Central de jogos</span><h1>Escolha seu desafio</h1>'+
    '<p>Treine com um adversário, dispute com amigos ou faça um simulado.</p><div class="pill-row">'+
    link('treino-ia','Jogar contra IA','zap','btn gold')+link('salas','Convidar amigos','users','btn secondary')+
    '</div></div><div class="duel-orbit" aria-hidden="true">'+icon('game',78)+'</div></section>';
}
export function nextStudy(data,missionsData) {
  const task=data.plan[0];
  const daily=missionsData?.list.filter(item=>['daily','daily-two','daily-bot'].includes(item.code)) ?? [];
  return '<section class="study-next panel"><div><div class="pill-row"><span class="pill violet">Próxima sessão</span>'+
    (data.target?'<span class="pill">'+esc(data.target.title)+'</span>':'')+'</div><h2>'+esc(task.label)+'</h2><p>'+esc(task.reason)+'</p>'+
    link(task.route,'Começar sessão','play','btn primary')+'</div><div class="daily-preview"><div class="section-head"><h3>Missões de hoje</h3>'+
    link('missoes','Ver todas')+'</div>'+(daily.length?daily.map(item=>'<div><div class="section-head"><span>'+esc(item.title)+
    '</span><strong>'+Math.min(item.count,item.goal)+'/'+item.goal+'</strong></div>'+progress(Math.min(item.count,item.goal),item.goal,'violet')+'</div>').join(''):
    '<p>Entre para salvar seu progresso nas missões.</p>'+link('cadastro','Criar conta'))+'</div></section>';
}
