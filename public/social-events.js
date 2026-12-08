import { avatar,badge,button,esc,heading,input,link,num,progress,select,state } from './views.js';

const stamp = value=>new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short'}).format(Number(value));
const err='<p class="form-error" role="alert" hidden></p>';
const hide=(name,value)=>'<input type="hidden" name="'+name+'" value="'+esc(value)+'">';
const submit=title=>'<button type="submit" class="btn primary">'+title+'</button>';
const attrs=(id,action='')=>'data-id="'+esc(id)+'" data-value="'+esc(action)+'"';
export function eventsView(data,group) {
  const metrics=data.metrics;
  const participants=group?.members?.filter(item=>item.id!==group.actor) ?? data.friends;
  return heading('Desafios entre amigos','Defina a regra e acompanhe a classificação até o prazo escolhido.')+
    '<div class="home-columns"><section class="panel simple-block"><h2>Novo desafio</h2><form class="profile-form" data-form="event-create">'+err+
    input('title','Nome do desafio','text','required minlength="3" maxlength="100"')+
    select('format','Formato',[['study','Acompanhamento de estudo'],['workbook','Caderno competitivo compartilhado']],'study')+
    select('metric','Regra do acompanhamento',Object.entries(metrics))+
    '<div class="two-cols">'+select('subject','Disciplina',state.catalog.subjects,'','Todas')+select('board','Banca',state.catalog.boardDirectory,'','Todas')+
    input('endsAt','Prazo','datetime-local','required')+'</div>'+
    '<fieldset data-event-workbook hidden><legend>Caderno competitivo</legend><div class="filter-fields">'+
    '<label>Descrição<textarea name="description" rows="2" maxlength="550"></textarea></label>'+
    select('rule','Classificação',Object.entries(data.workbookRules))+
    select('topic','Assunto',[...new Set(state.catalog.topics.map(item=>item.topic))],'','Todos')+
    select('contest','Concurso',state.catalog.contests.map(row=>[row.id,row.name]),'','Todos')+
    select('difficulty','Dificuldade',state.catalog.difficulties,'','Todas')+
    input('count','Questões','number','min="3" max="30"',5)+input('minutes','Minutos','number','min="1" max="120"',10)+
    input('capacity','Vagas incluindo você','number','min="2" max="13"',4)+'</div>'+
    '<div class="pill-row"><label class="check-chip"><input type="checkbox" name="share"> Permitir entrada por código</label>'+
    '<label class="check-chip"><input type="checkbox" name="medal"> Medalha para o vencedor</label></div></fieldset>'+
    (group?hide('group',group.group.id)+'<p>Grupo '+esc(group.group.name)+'</p>':'')+
    '<fieldset><legend>Participantes</legend><div class="pill-row contest-choice-list">'+(participants.length?participants.map(item=>
      '<label class="check-chip"><input type="checkbox" name="players" value="'+esc(item.id)+'">'+esc(item.name)+'</label>').join(''):
      '<p>Adicione amigos no feed para convidá-los.</p>')+'</div></fieldset>'+submit('Criar desafio')+'</form></section>'+
    '<aside><section class="panel simple-block"><h2>Entrar com código</h2><form data-form="event-code" class="profile-form">'+err+
    input('code','Código do desafio','text','required minlength="10" maxlength="10"',data.code)+submit('Entrar no desafio')+'</form></section>'+
    '<section class="panel simple-block"><h2>Histórico e convites</h2><div class="line-list">'+(data.events.length?data.events.map(row=>
      '<div><strong>'+esc(row.title)+'</strong><p>'+esc(row.state==='pending'?'Convite pendente':row.state==='declined'?'Recusado':
        row.settled_at?row.place===1?'Primeiro lugar':'Concluído':Number(row.ends_at)<=Date.now()?'Expirado':'Em andamento')+' · '+stamp(row.ends_at)+'</p>'+link('desafio/'+row.id,
      row.state==='pending'?'Ver convite':row.settled_at?'Ver resultado':'Consultar desafio')+'</div>').join(''):'<p>Seus desafios aparecem aqui.</p>')+'</div></section></aside></div>';
}
export function eventView(data) {
  const row=data.event;
  const metrics={correct:'Acertos em questões distintas',xp:'XP de estudo',days:'Dias de estudo',exam:'Primeiro simulado concluído',
    accuracy:'Precisão nas primeiras tentativas',improvement:'Evolução em pontos percentuais'};
  return link('desafios-amigos','Meus desafios','back','back-link')+heading(esc(row.title),(data.custom?
    'Caderno competitivo de '+data.custom.count+' questões · '+data.custom.minutes+' min':metrics[row.metric])+' · Prazo '+stamp(row.ends_at))+
    (data.custom?'<section class="panel simple-block"><h2>Caderno compartilhado</h2><p>'+esc(data.custom.description)+'</p>'+
      (data.custom.code?'<p>Código de entrada <strong>'+esc(data.custom.code)+'</strong></p>'+
        '<label>Link de convite<input type="url" readonly value="'+esc(location.origin+'/#/desafios-amigos?codigo='+data.custom.code)+'"></label>':'')+
      (data.state==='joined'?(data.assessment?link('sessao/'+data.assessment,'Abrir meu caderno','book','btn primary'):
        !data.closed?button('event-play','Iniciar caderno','play','btn primary',attrs(row.id)):''):'')+'</section>':'')+
    '<section class="panel simple-block"><h2>'+ (data.closed?'Resultado final':'Classificação')+'</h2><p>'+
    [row.subject,row.board].filter(Boolean).map(esc).join(' · ')+'</p>'+
    (data.state==='pending'?'<div class="pill-row">'+button('event-answer','Aceitar desafio','check','btn primary',attrs(row.id,'1'))+
      button('event-answer','Recusar','close','btn secondary',attrs(row.id,'0'))+'</div>':
      data.state==='declined'?'<p>Convite recusado.</p>':
      '<div class="line-list">'+data.standings.map(item=>'<div class="topic-row"><strong>'+item.place+'º · '+esc(item.name)+
      (item.self?' (você)':'')+'</strong><span class="pill violet">'+esc(item.score)+'</span></div>').join('')+'</div>')+'</section>';
}
export function seasonView(data) {
  return heading('Temporadas','Pontuação por estudo, ligas e recompensas ao fim de cada ciclo.')+
    '<div class="home-columns"><section class="panel simple-block"><h2>Classificação atual</h2><p>'+stamp(data.season.from)+' → '+stamp(data.season.to)+
    '</p><p>Os pontos vêm do XP em questões. Resolva pelo menos três questões diferentes para entrar na classificação.</p><div class="line-list">'+
    (data.leaders.length?data.leaders.map((row,index)=>'<div class="topic-row"><strong>'+(index+1)+' · '+esc(row.name)+'</strong><span class="pill violet">'+
      row.league+'</span><span class="pill amber">'+num(row.score)+' pontos</span></div>').join(''):'<p>Classificação em formação.</p>')+
    '</div></section><aside class="panel simple-block"><h2>Minhas temporadas</h2><div class="line-list">'+(data.past.length?data.past.map(item=>
      '<div><strong>Liga '+esc(item.league)+' · '+item.place+'º lugar</strong><p>'+stamp(item.starts_at)+' · '+num(item.coins)+' moedas</p></div>').join(''):
      '<p>Seus resultados aparecem quando o ciclo termina.</p>')+'</div></aside></div>';
}
export function groupDetail(data) {
  const group=data.group;
  const groupAttr=attrs(group.id);
  const body=heading(esc(group.name),esc(group.description),badge(group.emblem,'violet',23));
  if (!data.member) return link('comunidade','Comunidade','back','back-link')+body+
    '<section class="panel simple-block"><h2>Entre no grupo</h2><p>'+
    (data.request==='request'?'A solicitação aguarda aprovação.':group.visibility==='private'?'Grupo privado.':'Grupo aberto a participantes.')+'</p>'+
    (data.request==='request'?button('group-join-detail','Cancelar solicitação','close','btn secondary',attrs(group.id,'remove')):
      button('group-join-detail',data.request==='invite'?'Aceitar convite':group.visibility==='private'?'Solicitar entrada':'Participar',
      'users','btn primary',groupAttr))+'</section>';
  return link('comunidade','Comunidade','back','back-link')+body+'<div class="home-columns"><div>'+
    '<section class="panel simple-block"><div class="section-head"><h2>Sala de estudos</h2>'+
    button('group-focus-refresh','Atualizar','refresh','text-link')+'</div>'+
    (data.focus?'<p>'+esc(data.focus.title)+'</p><p><strong class="session-clock" data-group-focus-clock="'+esc(data.focus.ends_at)+'" data-server-now="'+
      esc(data.focus.serverNow)+'">—</strong> · <span data-group-focus-count>'+data.focus.participants+'</span> participando</p>'+
      (data.focus.joined?'<p>Você está participando. Use o tempo para a atividade combinada.</p>':
        button('group-focus-join','Participar da sessão','clock','btn primary',attrs(data.focus.id,group.id))):
      '<p>Nenhuma sessão em andamento.</p>'+
      (data.staff?'<form data-form="group-focus" class="profile-form">'+err+hide('id',group.id)+input('title','Objetivo','text','required maxlength="100"')+
      input('minutes','Minutos','number','required min="10" max="120"',25)+submit('Iniciar sessão de foco')+'</form>':''))+'</section>'+
    '<section class="panel simple-block"><div class="section-head"><div><h2>Discussão do grupo</h2><p>Compartilhe estratégias de estudo com os participantes.</p></div>'+
    link('desafios-amigos?group='+group.id,'Desafio interno','target')+'</div><form class="profile-form" data-form="group-message">'+err+hide('id',group.id)+
    '<label>Mensagem<textarea name="content" required minlength="2" maxlength="700" rows="3"></textarea></label>'+submit('Publicar mensagem')+'</form>'+
    '<div class="line-list">'+data.messages.map(row=>'<div><div class="member-line">'+avatar(row,'small')+
    link('jogador/'+row.user_id,esc(row.name),'user')+'<small>'+stamp(row.created_at)+'</small></div><p class="post-copy">'+esc(row.content)+'</p>'+
    button('group-report','Denunciar','flag','text-link',attrs(row.id,group.id))+
    (data.staff?button('group-remove-message','Remover mensagem','close','text-link danger',attrs(row.id,group.id)):'')+'</div>').join('')+'</div>'+
    (data.next===null?'':link('grupo/'+group.id+'?offset='+data.next,'Mensagens anteriores'))+'</section>'+
    (data.events.length?'<section class="panel simple-block"><h2>Desafios internos</h2><div class="line-list">'+data.events.map(row=>'<div>'+
    link('desafio/'+row.id,esc(row.title))+'</div>').join('')+'</div></section>':'')+
    (data.staff && data.reports.length?'<section class="panel simple-block"><h2>Denúncias</h2><div class="line-list">'+data.reports.map(row=>
    '<div><p>'+esc(row.content)+'</p><p>'+esc(row.reason)+'</p>'+button('group-remove-message','Remover mensagem denunciada','close','text-link danger',
      attrs(row.message_id,group.id))+'</div>').join('')+'</div></section>':'')+'</div>'+
    '<aside><section class="panel simple-block"><h2>Meta coletiva da semana</h2><p>'+num(data.progress)+' de '+num(group.weeklyGoal)+' acertos no grupo, contando questões distintas por pessoa.</p>'+
    (data.staff?'<form class="profile-form" data-form="group-goal">'+err+hide('id',group.id)+
      input('weeklyGoal','Meta da semana','number','required min="5" max="50000"',group.weeklyGoal)+submit('Salvar meta')+'</form>':'')+
    progress(Math.min(data.progress,group.weeklyGoal),group.weeklyGoal,'violet')+'<div class="line-list">'+data.ranking.map(row=>
    '<div>'+esc(row.name)+' · '+num(row.score)+'</div>').join('')+'</div></section><section class="panel simple-block"><h2>Membros</h2><div class="line-list">'+
    data.members.map(row=>'<div><strong>'+esc(row.name)+'</strong><p>'+({owner:'Proprietário',moderator:'Moderador',member:'Membro'})[row.role]+'</p>'+
    (data.owner && row.role!=='owner'?button('group-member-action',row.role==='moderator'?'Retirar moderação':'Promover a moderador',null,'text-link',
      attrs(row.id,row.role==='moderator'?'member':'moderator')+' data-group="'+group.id+'"'):'')+'</div>').join('')+'</div>'+
    (data.owner?'':button('group-join-detail','Sair do grupo','logout','btn secondary',attrs(group.id,'remove')))+
    (!data.friends.length?'':'<form class="profile-form" data-form="group-invite">'+err+hide('id',group.id)+
      select('target','Convidar amigo',data.friends.map(row=>[row.id,row.name]))+submit('Convidar')+'</form>')+
    (data.pending.length?'<div class="line-list"><h3>Solicitações</h3>'+data.pending.map(row=>'<div><strong>'+esc(row.name)+'</strong><div class="pill-row">'+
    button('group-member-action','Aprovar','check','text-link',attrs(row.user_id,'approve')+' data-group="'+group.id+'"')+
    button('group-member-action','Recusar','close','text-link',attrs(row.user_id,'decline')+' data-group="'+group.id+'"')+'</div></div>').join('')+'</div>':'')+
    '</section></aside></div>';
}
