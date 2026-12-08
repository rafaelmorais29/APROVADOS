import { icon } from './icons.js';

export const state = { user: null, demoEnabled: false, filters: {}, questionIndex: 0, selected: -1, result: null };
export const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
export const num = value => Number(value).toLocaleString('pt-BR');
export const colors = ['violet','amber','green','blue','pink'];
export const tone = value => colors.includes(value) ? value : 'violet';
export const badge = (symbol, color, size = 21) => '<span class="icon-tile ' + tone(color) + '">' + icon(symbol,size) + '</span>';
export const insignia = (symbol,color='amber',size=22) => '<span class="insignia '+tone(color)+'" aria-hidden="true">'+icon(symbol,size)+'</span>';
export const achievement = item => '<span class="achievement">'+insignia(item.icon)+ '<span>'+esc(item.name)+'</span></span>';
export function outcomeLabel(correct) {
  const [symbol,text,kind]=correct===null?['clock','Em branco','']:correct?['check','Acerto','correct']:['close','Erro','error'];
  return '<span class="flow-status '+kind+'">'+icon(symbol,15)+text+'</span>';
}
export const avatar = (user, size = '') => {
  const initials = user?.name?.trim().split(/\s+/).slice(0,2).map(word => word[0]).join('').toUpperCase();
  return '<span class="avatar ' + tone(user?.avatar) + ' ' + size + '" aria-hidden="true">' + (esc(initials) || icon('user',17)) + '</span>';
};
export const progress = (value, max, color = '') => '<progress class="' + color + '" value="' + value + '" max="' + max + '">' + value + '</progress>';
export const heading = (title, text, action = '') => '<header class="page-heading"><div><h1>' + title + '</h1>' +
  (text?'<p>' + text + '</p>':'') + '</div>' + action + '</header>';
export const link = (route, label, symbol = 'arrow', variant = 'text-link') => '<a class="' + variant + '" href="#/' + route + '">' + label + icon(symbol,16) + '</a>';
export const empty = (symbol, title, content, action = '') => '<div class="empty">' + badge(symbol,'violet',24) + '<h3>' + title + '</h3><p>' + content + '</p>' + action + '</div>';
export function options(items, selected = '', placeholder = '') {
  return (placeholder ? '<option value="">' + esc(placeholder) + '</option>' : '') +
    items.map(item => {
      const [value,label] = Array.isArray(item) ? item : [item,item];
      return '<option value="' + esc(value) + '"' + (String(value) === String(selected) ? ' selected' : '') + '>' + esc(label) + '</option>';
    }).join('');
}
export const select = (name, label, items, value = '', placeholder = '') => '<label>' + label + '<select name="' + name + '">' + options(items,value,placeholder) + '</select></label>';
export const input = (name, label, type = 'text', attrs = '', value = '') => '<label>' + label + '<input name="' + name + '" type="' + type + '" value="' + esc(value) + '" ' + attrs + '></label>';
export const button = (action, label, symbol, variant = 'btn primary', data = '') =>
  '<button class="' + variant + '" type="button" data-action="' + action + '" ' + data + '>' + (symbol ? icon(symbol,17) : '') + label + '</button>';
export const origin = value => ({authorial:'Questão autoral', official:'Questão oficial', ai:'Gerada por IA'})[value] ?? 'Questão';

const modes = [
  ['book','violet','Treino livre','Escolha uma disciplina e aprenda com comentários detalhados.','treino','Jogar agora'],
  ['target','amber','Desafio diário','Acerte três questões diferentes e mantenha o ritmo de estudo.','treino?modo=diario','Iniciar desafio'],
  ['swords','pink','Batalha 1×1','Dispute cinco questões contra outro jogador.','batalha','Buscar adversário'],
  ['shield','blue','Modo Banca','Escolha uma organizadora e treine no seu formato.','banca','Escolher banca'],
  ['clock','violet','Simulados','Resolva uma prova de treino com cronômetro e correção ao final.','simulados','Montar simulado'],
  ['zap','amber','Sobrevivência','Acerte em sequência e tente superar seu recorde.','sobrevivencia','Iniciar sequência'],
  ['refresh','blue','Caderno de erros','Refaça questões e priorize as próximas revisões.','caderno','Revisar questões'],
  ['trophy','violet','Arena','Entre em torneios ou aceite desafios de amigos.','arena','Entrar na arena']
  ,['users','pink','Salas multiplayer','Convide amigos e jogue em grupo por código.','salas','Abrir salas']
];
const nav = [
  ['inicio','home','Início'],['estudar','cap','Estudar'],['batalha','game','Arena'],['central-desafios','target','Desafios'],
  ['caminho','flag','Jornada'],['treino','book','Questões'],['historico','clock','Histórico'],['comunidade','users','Comunidade'],['perfil','user','Perfil']
];
const navSections=[
  ['Estudo',['inicio','caminho','estudar','treino','historico']],
  ['Competição',['batalha','central-desafios','comunidade']],
  ['Conta',['perfil']]
];
export function activeNav(section, fallback) {
  if(section==='desempenho') return section;
  const groups={
    estudar:['jogar','concursos','carreira','raiox','banca','simulados','sobrevivencia','sessao','biblioteca','calendario','intensivao'],
    batalha:['duelo','treino-ia','torneio-ia','arena','salas','sala','ranking','temporadas'],
    'central-desafios':['desafios','desafio','desafios-amigos','missoes','campanhas','eventos','evento','desafio-personalizado'],
    treino:['gabaritos','gabarito','caderno','vespera'],
    comunidade:['feed','grupo','grupos','moderacao','social','jogador','publico'],
    perfil:['onboarding','usuarios','admin','mascote','configuracoes','privacidade','atividades']
  };
  return Object.entries(groups).find(([,sections])=>sections.includes(section))?.[0] ?? (nav.some(([id])=>id===section)?section:fallback);
}
function navLinks(active,items=nav) {
  return items.map(([id,symbol,label]) =>
    '<a href="#/' + id + '"' + (active === id ? ' class="active" aria-current="page"' : '') + '>' + icon(symbol,20) + '<span>' + label + '</span></a>').join('');
}
export function shell(active, content) {
  const user = state.user;
  const activity = state.dashboard;
  const brand = '<a href="#/inicio" class="brand" aria-label="APROVADOS, início"><img src="/mark.svg" alt="" width="39" height="39"><span>APROVADOS<small>ARENA DE ESTUDOS</small></span></a>';
  return '<aside class="sidebar">' + brand + '<nav class="side-nav" aria-label="Principal">' +
    navSections.map(([label,ids])=>'<div class="nav-group"><p class="nav-label">'+label+'</p>'+navLinks(active,ids.map(id=>nav.find(row=>row[0]===id)))+
      (label==='Conta'?'<a href="#/desempenho"'+(active==='desempenho'?' class="active" aria-current="page"':'')+'>'+
        icon('chart',20)+'<span>Desempenho</span></a>':'')+'</div>').join('')+'</nav>'+
    '<div class="sidebar-foot">'+(user?'<a class="rail-player" href="#/perfil">'+insignia('shield','amber',16)+'<span><strong>Nível '+
      num(user.level)+'</strong><small>'+esc(user.patent)+'</small></span>'+icon('chevron',15)+'</a>':'')+
    '<small class="rail-credit">Lemos Code</small></div></aside>' +
    '<div class="workspace"><header class="topbar"><div class="top-inner"><div class="desktop-crumb">' + icon(nav.find(row => row[0] === active)?.[1] ?? 'chart',18) + esc(nav.find(row => row[0] === active)?.[2] ?? 'Desempenho') + '</div><div class="mobile-brand">' + brand + '</div>' +
    '<div class="top-actions"><a class="counter violet quick-settings" href="#/configuracoes" aria-label="Configurações">' + icon('settings',18) + '</a><a class="counter amber" href="#/desempenho" aria-label="Sequência diária">' + icon('flame',17) + (activity?.streak ?? 0) + '</a>' +
    (user ? '<a class="counter violet" href="#/atividades" aria-label="Central de atividades">' + icon('bell',18) + '</a>' : '') +
    '<a class="counter violet" href="#/perfil" aria-label="Experiência">' + icon('zap',17) + '<span data-profile-xp>' + num(user?.xp ?? 0) + ' XP</span></a>' +
    (user
      ? '<a class="top-user" href="#/perfil" aria-label="Meu perfil">' + avatar(user) + '<span><strong>' + esc(user.name.split(' ')[0]) + '</strong><small>' + esc(user.patent) + '</small></span>' + icon('down',14) + '</a>'
      : link('entrar','Entrar','chevron','btn compact primary')) +
    '</div></div></header><main id="principal" tabindex="-1" class="content">' + content + '</main></div>' +
    '<nav class="mobile-nav" aria-label="Principal">' + navLinks(active,nav.slice(0,4))+
    '<details class="nav-more"><summary aria-label="Mais áreas">'+icon('more',20)+'<span>Mais</span></summary><div>'+
    navLinks(active,[...nav.slice(4),['desempenho','chart','Desempenho'],['configuracoes','settings','Configurações']])+'</div></details></nav>';
}
export function modeCards(limit = modes.length) {
  return '<div class="mode-grid">' + modes.slice(0,limit).map(([symbol,color,title,desc,route,cta]) =>
    '<a href="#/' + route + '" class="mode-card ' + color + '">' + badge(symbol,color,22) + '<div class="mode-description"><h3>' + title + '</h3><p>' + desc +
    '</p></div><span class="mode-cta">' + cta + icon('arrow',16) + '</span></a>').join('') + '</div>';
}
const rankUnits = {xp:' XP',accuracy:'%',wins:' vitórias',exam:' pontos'};
const rankingScore=(data,player)=>num(player.score??player.xp)+(rankUnits[data.metric]??' XP');
export function rankingList(data, limit = 4) {
  return data.players.length ? '<ol class="ranking-list">' + data.players.slice(0,limit).map((item,index) =>
    '<li'+(item.id===state.user?.id?' class="rank-self"':'')+'><span class="place place-' + (index + 1) + '">' + (index + 1) + '</span>' + avatar(item,'small') +
    '<div class="rank-name"><strong>' + esc(item.name) + '</strong><small>@' + esc(item.username) + '</small></div>' +
    '<span class="rank-score">' + rankingScore(data,item) + '</span></li>').join('') + '</ol>' :
    empty('trophy','O ranking começa aqui','Responda questões para registrar seus primeiros pontos.');
}
export function home(recommendation = '',shortcuts = '') {
  const user = state.user;
  const stats = state.dashboard;
  const name = user ? esc(user.name.split(' ')[0]) : '';
  const xp = user?.xp ?? 0;
  const career = state.catalog.careers.find(c => c.id === user?.career);
  const contest = state.catalog.contests.find(item => item.id === user?.contest);
  const cards = [
    ['zap','violet','Experiência',num(xp) + ' XP','Nível ' + (user?.level ?? 1),progress(xp % 200,200,'violet')],
    ['flame','amber','Sequência',stats.streak + (stats.streak === 1 ? ' dia' : ' dias'),'Estude todos os dias',''],
    ['target','green','Aproveitamento',stats.accuracy === null ? '—' : stats.accuracy + '%',stats.correct + ' acertos registrados',''],
    ['book','blue','Questões respondidas',num(stats.total),contest ? esc(contest.name.split(' · ')[0]) : career ? esc(career.name) : 'Todas as disciplinas','']
  ];
  const hero='<section class="hero dashboard-hero"><div class="hero-copy"><p class="eyebrow">'+icon('compass',16)+
    'Jornada até a Posse</p><'+(user?'h2':'h1')+'>'+(user?'Sua próxima<br><em>conquista.</em>':'Prepare-se para<br><em>ir mais longe.</em>')+'</'+(user?'h2':'h1')+'>'+
    '<p>'+(user?'Retome sua trilha ou resolva uma questão agora.':'Estude para concursos com questões comentadas, simulados e desafios de verdade.')+
    '</p><div class="hero-actions">'+(user?link('caminho','Continuar jornada','arrow','btn gold')+link('treino','Resolver questões','book','btn hero-secondary'):
      link('cadastro','Criar conta','arrow','btn gold')+link('treino','Explorar questões','book','btn hero-secondary'))+'</div></div></section>';
  const modesPanel='<section class="section-block dashboard-modes"><div class="section-head"><div><h2>Modos de estudo</h2></div>'+
    link('jogar','Ver todos')+'</div>'+modeCards(3)+'</section>';
  if(!user) return '<div class="dashboard dashboard-guest">'+hero+
    '<nav class="landing-paths" aria-label="Explore o APROVADOS">'+[
      ['caminho','map','Explore a jornada','Descubra os mundos e as fases.'],
      ['concursos','bank','Encontre seu concurso','Veja carreiras e disciplinas.'],
      ['treino-ia','bot','Desafie a IA','Pratique no ritmo da Arena.']
    ].map(([route,symbol,title,copy])=>'<a href="#/'+route+'">'+badge(symbol,'blue')+
      '<span><strong>'+title+'</strong><small>'+copy+'</small></span>'+icon('arrow',16)+'</a>').join('')+
    '</nav><div class="dashboard-columns"><div>'+modesPanel+recommendation+'</div><aside>'+rankingCard()+'</aside></div>'+shortcuts+'</div>';
  const daily=stats.daily;
  const focus='<section class="panel dashboard-focus"><div class="section-head"><div><p class="eyebrow">Meta de hoje</p><h2>Desafio diário</h2></div>'+
    insignia('target')+'</div><p>Acerte '+daily.goal+' questões diferentes.</p><div class="focus-value"><strong>'+daily.current+
    '</strong><span>/ '+daily.goal+' acertos</span></div><progress class="amber" aria-label="Acertos no desafio diário" value="'+
    daily.current+'" max="'+daily.goal+'"></progress><div class="focus-footer">'+icon('flame',17)+'<span>'+stats.streak+
    (stats.streak===1?' dia':' dias')+' de sequência</span></div>'+
    link('desafios',daily.current>=daily.goal?'Ver recompensa':'Ver desafio diário','arrow','btn secondary')+'</section>';
  const summary='<section class="dashboard-metrics" aria-label="Resumo do desempenho">'+cards.map(([symbol,color,label,value,note,meter])=>
    '<a href="#/desempenho" class="dashboard-metric">'+badge(symbol,color,19)+'<div><span class="stat-label">'+label+'</span><strong>'+
    value+'</strong><small>'+note+'</small>'+meter+'</div></a>').join('')+'</section>';
  const history='<section class="panel dashboard-activity"><div class="section-head"><div><h2>Atividade de estudo</h2>'+
    '<p>Respostas nos últimos sete dias</p></div>'+link('historico','Histórico','clock')+'</div>'+activityWeek(stats.week)+'</section>';
  const awards=stats.achievements.length?'<section class="panel simple-block dashboard-awards"><h2>Conquistas</h2><div class="achievement-list">'+
    stats.achievements.map(achievement).join('')+'</div></section>':'';
  return '<div class="dashboard">'+heading('Olá, '+name,contest?esc(contest.name):'Sua preparação em um só lugar.',
    state.ranking.demo?'<span class="pill">'+icon('info',14)+' Demonstração</span>':'')+
    '<div class="dashboard-columns dashboard-lead">'+hero+focus+'</div>'+summary+
    '<div class="dashboard-columns"><div class="dashboard-stack">'+recommendation+modesPanel+'</div><aside class="dashboard-stack">'+
    history+rankingCard()+'</aside></div>'+shortcuts+awards+'</div>';
}
function activityWeek(week) {
  const peak=Math.max(1,...week.map(day=>day.count));
  const weekday=new Intl.DateTimeFormat('pt-BR',{weekday:'short',timeZone:'UTC'});
  return '<ol class="activity-week">'+week.map(item=>{
    const day=weekday.format(new Date(item.date+'T12:00:00Z')).replace('.','');
    return '<li><strong>'+num(item.count)+'</strong><meter min="0" max="'+peak+'" value="'+item.count+
      '" aria-label="'+day+': '+item.count+' respostas"></meter><small>'+day+'</small></li>';
  }).join('')+'</ol>';
}
function rankingCard() {
  const data=state.ranking;
  const place=data.players.findIndex(item=>item.id===state.user?.id);
  return '<section class="panel ranking-panel dashboard-ranking"><div class="section-head"><div class="rank-title">'+
    insignia('trophy','amber',19)+'<div><h2>Ranking</h2><p>'+(data.demo?'Jogadores de demonstração':
      place>=0?'Sua posição · '+(place+1)+'º lugar':'Classificação por XP')+'</p></div></div></div>'+
    rankingList(data)+link('ranking','Ver ranking completo','arrow','rank-link')+'</section>';
}
export function play(spotlight='') {
  return (spotlight || heading('Jogar','Escolha uma sessão de prática e coloque seu conhecimento à prova.')) +
    '<div class="section-tabs">'+link('central-desafios','Central de desafios','target')+link('missoes','Missões','flag')+
    link('arena','Torneios','trophy')+link('gabaritos','Provas e gabaritos','book')+'</div>'+modeCards() +
    '<section class="panel simple-block"><div class="section-head"><div><h2>Seu banco de questões</h2><p>Encontre questões por carreira, disciplina, assunto e dificuldade.</p></div>' +
    link('treino','Explorar questões','arrow','btn primary') + '</div>' + link('treino?modo=favorites','Abrir favoritas','bookmark') + '</section>';
}
export function contests() {
  const counts = state.catalog.contests.reduce((acc,item) => ({...acc,[item.career]:(acc[item.career] ?? 0) + 1}),{});
  return heading('Concursos e carreiras','Encontre uma trilha de preparação e organize seus estudos.',link('gabaritos','Provas e gabaritos','arrow','btn secondary')) +
    '<div class="card-grid">' + state.catalog.careers.map(career => '<a class="panel catalog-card" href="#/carreira/' + esc(career.id) + '">' +
      badge(career.icon,career.color,25) + '<h2>' + esc(career.name) + '</h2><p>' + esc(career.description) + '</p><div class="pill-row">' +
      career.subjects.slice(0,2).map(item => '<span class="pill">' + esc(item) + '</span>').join('') + '</div>' +
      '<div class="card-footer"><span>' + counts[career.id] + ' trilhas</span>' + icon('arrow',19) + '</div></a>').join('') + '</div>';
}
export function careerView(data) {
  const { career, contests, count, ranking } = data;
  return link('concursos','Voltar às carreiras','back','back-link') + heading(esc(career.name),esc(career.description),
    link('treino?career=' + esc(career.id),'Começar a jogar','play','btn primary')) +
    '<div class="home-columns"><section class="panel simple-block"><h2>Trilhas e cargos</h2><div class="line-list">' + contests.map(contest =>
      '<div><h3>' + esc(contest.name) + '</h3><p>' + esc(contest.positions.join(' · ')) + '</p><small>Dados revisados em ' +
      esc(contest.updated_at.split('-').reverse().join('/')) + '</small></div>').join('') +
    '</div></section><aside><section class="panel simple-block"><h2>' + count + ' questões</h2><p>Disciplinas da carreira</p><div class="pill-row">' +
    career.subjects.map(item => '<span class="pill">' + esc(item) + '</span>').join('') + '</div></section><section class="panel simple-block"><h2>Ranking da carreira</h2>' +
    rankingList({ players: ranking }) + '</section></aside></div>';
}
export function ranking(data, filters) {
  const allowed = !['wins','exam'].includes(filters.metric);
  return heading('Ranking','Acompanhe a classificação por período e desempenho.',link('temporadas','Temporadas','trophy','btn secondary')) +
    '<section class="panel simple-block ranking-surface"><h2>Classificação</h2><form class="profile-form" data-form="ranking-filters"><div class="filter-fields">' +
    select('period','Período',[['all','Geral'],['week','Semana atual'],['month','Mês atual']],filters.period) +
    select('metric','Indicador',[['xp','XP'],['accuracy','Precisão'],['wins','Vitórias'],['exam','Simulados']],filters.metric) +
    select('career','Carreira',state.catalog.careers.map(item => [item.id,item.name]),filters.career,'Todas') +
    select('region','Estado',state.catalog.regions,filters.region,'Todos') +
    select('contest','Concurso',state.catalog.contests.map(item=>[item.id,item.name]),filters.contest,'Todos') +
    (allowed ? select('subject','Disciplina',state.catalog.subjects,filters.subject,'Todas') +
      select('board','Banca ou estilo',state.catalog.boardDirectory,filters.board,'Todas') : '') + '</div>' +
    (state.user ? '<label class="check-chip"><input name="friends" type="checkbox" value="1"' + (filters.friends ? ' checked' : '') + '> Entre amigos</label>' : '') +
    '<button class="btn secondary" type="submit">Aplicar filtros</button></form>'+
    (data.players.length?'<div class="leader-table-wrap"><table class="leader-table" aria-label="Classificação"><thead><tr>'+
      '<th scope="col">Posição</th><th scope="col">Participante</th><th scope="col">Pontuação</th></tr></thead><tbody>'+
      data.players.map((item,index)=>'<tr'+(item.id===state.user?.id?' class="rank-self"':'')+'><td><span class="place place-'+(index+1)+'">'+
        (index+1)+'</span></td><th scope="row"><div class="leader-person">'+avatar(item,'small')+'<span><strong>'+esc(item.name)+
        '</strong><small>@'+esc(item.username)+'</small></span></div></th><td class="rank-score">'+rankingScore(data,item)+'</td></tr>').join('')+
      '</tbody></table></div>':rankingList(data,30))+'</section>';
}
export function community(data,controls = '',tabs = '') {
  return heading('Comunidade','Encontre grupos de estudo para a sua carreira.') + tabs + (data.groups.length ?
    '<div class="card-grid">' + data.groups.map(group => '<section class="panel catalog-card">' + badge('users','violet',25) + '<h2>' + esc(group.name) + '</h2><p>' +
      esc(group.description) + '</p>' + (group.specialty_value ? '<span class="pill">' + esc(group.specialty_value) + '</span>' : '') +
      '<small>' + num(group.members) + (Number(group.members) === 1 ? ' participante' : ' participantes') +
      '</small><div class="card-footer">' + link('grupo/'+group.id,'Abrir grupo','users','btn secondary') + '</div></section>').join('') + '</div>' :
    empty('users','Nenhum grupo disponível','Os grupos aparecem aqui assim que forem criados.')) + controls;
}
export function performance(insights) {
  const stats = state.dashboard;
  const maximum = Math.max(1,...stats.week.map(day => day.count));
  const days = new Intl.DateTimeFormat('pt-BR',{weekday:'short',timeZone:'UTC'});
  return heading('Meu desempenho','Acompanhe seus acertos, sua regularidade e suas disciplinas.') +
    '<div class="stats-grid stats-three">' + [['book','blue','Respondidas',stats.total],['check','green','Acertos',stats.correct],
    ['target','violet','Aproveitamento',stats.accuracy === null ? '—' : stats.accuracy + '%']].map(([symbol,color,title,value]) =>
      '<div class="stat-card">' + badge(symbol,color) + '<div><span class="stat-label">' + title + '</span><strong>' + value + '</strong></div></div>').join('') +
    '</div><div class="home-columns"><section class="panel simple-block"><h2>Atividade nos últimos 7 dias</h2><p>Respostas registradas por dia.</p><div class="week-chart">' +
    stats.week.map(day => '<div><strong>' + day.count + '</strong><meter min="0" max="' + maximum + '" value="' + day.count + '" aria-label="' +
      esc(day.date) + '"></meter><small>' + esc(days.format(new Date(day.date + 'T12:00Z'))) + '</small></div>').join('') +
    '</div></section><section class="panel simple-block"><h2>Medalhas</h2>' + (stats.achievements.length ?
      '<div class="line-list">' + stats.achievements.map(item => '<div class="award">' + badge(item.icon,'amber') +
        '<strong>' + esc(item.name) + '</strong></div>').join('') + '</div>' :
      empty('star','Sua primeira medalha','Acerte uma questão para desbloqueá-la.')) +
    '</section></div><section class="panel simple-block"><div class="section-head"><div><h2>Por disciplina</h2><p>Índice de domínio a partir de cinco respostas na disciplina.</p></div>' +
    link('treino?modo=errors','Revisar erros') + '</div>' + (stats.scores.length ? '<div class="line-list">' + stats.scores.map(item =>
      '<div><h3>' + esc(item.name) + '</h3><p>' + item.correct + ' acertos de ' + item.total + ' respostas' +
      (item.mastery === null ? '' : ' · ' + item.mastery + '% de domínio') + '</p></div>').join('') + '</div>' :
      '<p>As disciplinas serão exibidas após sua primeira resposta.</p>') +
    '</section>'+insightCharts(insights)+'<section class="panel simple-block"><h2>Respostas recentes</h2>' + (stats.history.length ? '<div class="line-list">' + stats.history.map(item =>
      '<div><strong>' + esc(item.subject) + '</strong><p>' + (item.correct ? 'Acerto' : 'Erro') + ' · ' + esc(item.difficulty) + '</p></div>').join('') + '</div>' :
    '<p>Seu histórico ainda está vazio.</p>') + '</section>';
}
function insightCharts(data) {
  if(!data) return '';
  const tabs='<div class="pill-row">'+[7,30,90].map(days=>link('desempenho?dias='+days,days+' dias','calendar','btn '+(days===data.days?'primary':'secondary'))).join('')+'</div>';
  const chart=(label,rows,filter)=>'<section class="panel simple-block"><h2>'+label+'</h2>'+
    (rows.length?'<ul class="product-list insight-list">'+rows.map(item=>'<li><strong>'+
      (filter?link('treino?'+new URLSearchParams(filter(item)),esc(item.label),'book'):esc(item.label))+'</strong><span>'+item.accuracy+
      '% · '+item.correct+'/'+item.total+'</span>'+progress(item.correct,item.total,'violet')+'</li>').join('')+'</ul>':'<p>Sem respostas neste período.</p>')+'</section>';
  return '<section class="panel simple-block"><div class="section-head"><div><h2>Análise por período</h2><p>'+
    (data.limited?'Até as 10.000 respostas mais recentes neste período.':'Disciplinas e assuntos consideram a última tentativa de cada questão.')+
    '</p></div>'+tabs+'</div><div class="study-shortcuts"><div><strong>'+data.minutes+' min</strong><p>Tempo medido em questões</p></div><div><strong>'+
    (data.meanSeconds==null?'—':data.meanSeconds+' s')+'</strong><p>Média de '+data.totalTimed+' tempos registrados</p></div><div><strong>'+
    (data.examAccuracy==null?'—':data.examAccuracy+'%')+'</strong><p>Média de '+data.exams+' simulados · '+data.reviews+' revisões</p></div></div></section>'+
    '<div class="product-columns">'+chart('Evolução no período',data.series.map(row=>({...row,label:row.label.split('-').reverse().join('/')})))+
    chart('Acertos por assunto',data.topics,row=>({subject:row.subject,topic:row.topic}))+chart('Acertos por disciplina',data.subjects,row=>({subject:row.label}))+
    chart('Acertos por banca ou estilo',data.boards,row=>({board:row.label}))+'</div>';
}
