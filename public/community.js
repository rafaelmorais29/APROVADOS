import { badge, button, empty, esc, heading, input, link, num, progress, select, state } from './views.js';

const formError = '<p class="form-error" role="alert" hidden></p>';
const submit = label => '<button class="btn primary" type="submit">' + label + '</button>';
const resultId = (name,value) => '<input type="hidden" name="' + name + '" value="' + esc(value) + '">';
const actionAttrs = (id,kind,active) => 'data-id="' + esc(id) + '" data-kind="' + esc(kind) + '" data-active="' + Number(active) + '"';

export function socialTabs(active) {
  return '<nav class="section-tabs" aria-label="Comunidade">' +
    [['comunidade','Grupos'],['feed','Feed e amigos'],['desafios-amigos','Desafios'],['atividades','Atividades']].map(([route,label]) =>
      '<a href="#/' + route + '"' + (route === active ? ' aria-current="page"' : '') + '>' + label + '</a>').join('') + '</nav>';
}
export function groupForm() {
  return '<section class="panel simple-block"><h2>Criar grupo de estudo</h2><form class="profile-form" data-form="create-group">' + formError +
    input('name','Nome do grupo','text','required minlength="3" maxlength="70"') +
    '<label>Descrição<textarea name="description" required minlength="8" maxlength="350" rows="3"></textarea></label><div class="two-cols">' +
    select('career','Carreira',state.catalog.careers.map(item => [item.id,item.name])) +
    select('specialty','Agrupar por',[['','Apenas carreira'],['contest','Concurso'],['region','Estado'],['subject','Disciplina'],['board','Banca'],['notice','Edital']]) +
    '</div>' + select('value','Categoria',[],'','Selecione a categoria') +
    '<div class="filter-fields">'+select('visibility','Acesso',[['public','Público'],['private','Privado']])+
    select('emblem','Emblema',[['book','Livro'],['cap','Capelo'],['shield','Escudo'],['target','Alvo'],['star','Estrela'],['trophy','Troféu'],['users','Pessoas']])+
    input('weeklyGoal','Meta semanal','number','min="5" max="50000" required',30)+'</div>'+submit('Criar grupo') + '</form></section>';
}
export function groupValues(kind) {
  return ({
    contest:state.catalog.contests.map(item => [item.id,item.name]),
    region:state.catalog.regions,subject:state.catalog.subjects,board:state.catalog.boardDirectory
  })[kind] ?? [];
}
export function feed(data,query,params=new URLSearchParams()) {
  const header = heading('Feed e pessoas','Compartilhe marcos dos estudos e encontre outros candidatos.') + socialTabs('feed');
  if (!data) return header + '<div class="panel">' + empty('users','Abra a comunidade','Entre para publicar ou procurar pessoas.',
    state.demoEnabled ? button('social-open','Experimentar com sessão de visitante','users') : link('entrar','Entrar','arrow','btn primary')) + '</div>';
  const relationship = (id,kind,direction = 'out') => data.relationships.some(item =>
    item.id === id && item.kind === kind && (direction === 'out' ? item.sender : item.recipient) === data.actor);
  const profileActions = id => {
    const accepted = relationship(id,'accepted');
    const sent = relationship(id,'friend');
    const incoming = relationship(id,'friend','in');
    const following = relationship(id,'follow');
    return '<div class="pill-row social-actions">' +
      button('social-link',accepted ? 'Desfazer amizade' : incoming ? 'Aceitar amizade' : sent ? 'Cancelar convite' : 'Adicionar amigo',
        'users','text-link',actionAttrs(id,accepted || incoming ? 'accepted' : 'friend',!(accepted || sent))) +
      (incoming ? button('social-link','Recusar convite','close','text-link',actionAttrs(id,'reject',true)) : '')+
      button('social-link',following ? 'Deixar de seguir' : 'Seguir','star','text-link',actionAttrs(id,'follow',!following)) +
      (accepted ? button('friendly-invite','Desafiar','swords','text-link',actionAttrs(id,'invite',true)) : '') +
      button('social-link','Bloquear',null,'text-link danger',actionAttrs(id,'block',true)) + '</div>';
  };
  return header + '<div class="home-columns"><div><section class="panel simple-block"><h2>Nova publicação</h2><form class="profile-form" data-form="social-post">' +
    formError + '<label>O que você estudou hoje?<textarea name="content" required minlength="3" maxlength="800" rows="3"></textarea></label>' +
    select('milestone','Compartilhar conquista',state.dashboard.achievements.map(row => row.name),'','Nenhuma conquista') +
    select('audience','Visibilidade',[['friends','Amigos'],['public','Comunidade'],['private','Só eu']],'friends')+
    submit('Publicar') + '</form></section>' +
    '<nav class="section-tabs" aria-label="Filtrar feed">'+link('feed','Comunidade')+link('feed?filter=friends','Só amigos')+'</nav>'+
    data.posts.map(row => '<article class="panel simple-block social-post"><div class="section-head"><div><h3>' + link('jogador/'+row.username,esc(row.name),'user') +
    '</h3><p>@' + esc(row.username) + ' · '+({friends:'Amigos',private:'Só eu',public:'Comunidade'})[row.audience]+'</p></div><small>' +
    new Date(Number(row.created_at)).toLocaleDateString('pt-BR') + '</small></div>' +
    (row.milestone ? '<span class="pill amber">' + esc(row.milestone) + '</span>' : '') + '<p class="post-copy">' + esc(row.content) + '</p>' +
    '<div class="pill-row social-actions">' + button('social-like',(row.liked ? 'Descurtir' : 'Curtir') + ' · ' + num(row.likes),'heart','text-link',
      actionAttrs(row.id,'like',!row.liked)) +
    [['🎉','confetti','Comemorar'],['💜','heart','Apoiar'],['👏','clap','Aplaudir'],['🚀','rocket','Incentivar'],['💡','idea','Boa ideia']].map(([emoji,symbol,label])=>{
      const reaction=row.reactions?.find(item=>item.emoji===emoji);
      return button('social-react',reaction?num(reaction.count):'',symbol,'reaction-button'+(reaction?.mine?' active':''),
        actionAttrs(row.id,reaction?.mine?'':emoji,true)+' aria-label="'+label+'" title="'+label+'" aria-pressed="'+Boolean(reaction?.mine)+'"');
    }).join('')+
    (row.user_id === data.actor ? button('social-remove','Excluir publicação',null,'text-link danger',actionAttrs(row.id,'post',false)) :
      button('social-report','Denunciar','flag','text-link',actionAttrs(row.id,'post',true))) + '</div>' +
    '<details><summary>Comentários · ' + row.comments.length + '</summary><div class="line-list">' +
    row.comments.map(comment => '<div><strong>' + esc(comment.name) + '</strong><p>' + esc(comment.content) + '</p></div>').join('') + '</div>' +
    '<form data-form="social-comment" class="profile-form">' + resultId('id',row.id) + formError +
    input('content','Comentar','text','maxlength="500" minlength="2" required') + submit('Enviar comentário') + '</form></details></article>').join('') +
    (data.next===null?'':link('feed?'+new URLSearchParams({...Object.fromEntries(params),offset:data.next}),'Publicações anteriores'))+
    '</div><aside><section class="panel simple-block"><h2>Encontrar pessoas</h2><form class="profile-form" data-form="people-search">' +
    input('q','Nome, usuário ou ID','search','minlength="2" maxlength="40"',query) + submit('Buscar') + '</form>' +
    (query ? '<div class="line-list">' + (data.search.length ? data.search.map(row => '<div><strong>' + esc(row.name) +
      '</strong><p>'+link('jogador/'+row.username,'@'+esc(row.username),'user')+'</p>' + profileActions(row.id) + '</div>').join('') : '<p>Ninguém encontrado.</p>') + '</div>' : '') +
    '</section><section class="panel simple-block"><h2>Minhas conexões</h2><div class="line-list">' +
    data.relationships.map(row => '<div><strong>' + (row.kind==='block'?esc(row.name):link('jogador/'+row.username,esc(row.name),'user'))+
    '</strong><p>' + ({accepted:'Amizade',follow:'Seguindo',block:'Bloqueado',friend:row.recipient === data.actor ? 'Convite recebido' : 'Convite enviado'})[row.kind] +
    (row.presence?.online?' · Online':row.presence?.lastSeen?' · Ativo em '+new Date(row.presence.lastSeen).toLocaleString('pt-BR'):'')+'</p>' +
    (row.kind === 'block' ? button('social-link','Desbloquear',null,'text-link',actionAttrs(row.id,'block',false)) : profileActions(row.id)) + '</div>').join('') +
    '</div></section></aside></div>';
}
export function moderation(data) {
  return heading('Moderação','Revise denúncias de publicações na comunidade.') +
    '<section class="panel simple-block"><div class="line-list">' + (data.reports.length ? data.reports.map(row => '<div><h3>@' +
    esc(row.username) + '</h3><p>' + esc(row.content) + '</p><p>Denúncia: ' + esc(row.reason) + '</p><div class="pill-row">' +
    button('social-remove','Remover publicação','close','text-link danger',actionAttrs(row.post_id,'post',true)) +
    button('moderation-close','Encerrar denúncia','check','text-link',actionAttrs(row.id,'report',false)) + '</div></div>').join('') :
    '<p>Nenhuma denúncia aberta.</p>') + '</div></section>';
}
export function userAdmin(data,query,contestId = '') {
  const contest = state.catalog.contests.find(item => item.id === contestId) ?? {};
  return heading('Usuários e concursos','Gerencie acessos, acompanhe sessões e mantenha o catálogo atualizado.') +
    '<div class="home-columns"><section class="panel simple-block"><h2>Usuários</h2><p>' + num(data.metrics.total) + ' contas · ' +
    num(data.metrics.active) + ' com sessão vigente · ' + num(data.metrics.suspended) + ' suspensas</p>' +
    '<form class="profile-form" data-form="admin-user-search">' + input('q','Buscar usuário','search','maxlength="80"',query) + submit('Buscar') + '</form>' +
    '<div class="line-list">' + data.users.map(row => '<details class="result-item"><summary>' + esc(row.name) + ' · @' + esc(row.username) +
    '</summary><p>' + esc(row.email) + ' · ' + num(row.xp) + ' XP</p>' +
    (row.id === state.user.id ? '<p>Use o perfil para atualizar seus dados.</p>' : '<form data-form="admin-user" class="profile-form">' +
      resultId('id',row.id) + formError + input('name','Nome','text','required',row.name) +
      select('role','Permissão',[['student','Estudante'],['editor','Editor de conteúdo'],['moderator','Moderador'],['admin','Administrador']],row.role) +
      '<label class="check-chip"><input type="checkbox" name="suspended"' + (row.suspended ? ' checked' : '') + '> Suspender conta</label>' +
      submit('Salvar acesso') + '</form>') + '</details>').join('') + '</div>' +
    (data.next === null ? '' : link('usuarios?' + new URLSearchParams({q:query,offset:data.next}),'Mais usuários')) +
    '</section><aside><section class="panel simple-block"><h2>Concursos</h2>' +
    select('admin-contest','Selecione um concurso',state.catalog.contests.map(item => [item.id,item.name]),contestId,'Novo concurso') +
    '<form class="profile-form" data-form="admin-contest">' + formError + resultId('id',contest.id ?? '') +
    input('name','Nome','text','required minlength="3" maxlength="150"',contest.name) +
    select('career','Carreira',state.catalog.careers.map(item => [item.id,item.name]),contest.career) +
    '<label>Descrição<textarea name="description" required rows="3">' + esc(contest.description) + '</textarea></label>' +
    '<label>Cargos, um por linha<textarea name="positions" required rows="4">' + esc(contest.positions?.join('\n')) + '</textarea></label>' +
    submit('Salvar concurso') + '</form></section><section class="panel simple-block"><h2>Auditoria recente</h2><div class="line-list">' +
    data.audit.map(row => '<div><strong>' + esc(({save_contest:'Catálogo atualizado',update_user:'Conta alterada',remove_post:'Publicação removida',
      close_social_report:'Denúncia encerrada',save_question:'Questão revisada',import_question:'Questão importada'})[row.action] ?? 'Operação administrativa') +
    '</strong><p>' + new Date(Number(row.created_at)).toLocaleDateString('pt-BR') + '</p></div>').join('') + '</div></section></aside></div>';
}
export function tutor(data,questionId) {
  return heading('Professor IA','Peça uma explicação, um exemplo ou uma comparação para continuar estudando.') +
    '<section class="panel simple-block"><h2>Tire uma dúvida</h2>' + (data.configured ?
    '<form data-form="tutor-ask" class="profile-form">' + formError + resultId('questionId',questionId ?? '') +
    select('subject','Disciplina',state.catalog.subjects,'','Selecionar disciplina') +
    '<label>Pergunta<textarea name="question" required minlength="4" maxlength="2000" rows="4"></textarea></label>' +
    '<p>O texto da pergunta é enviado ao provedor configurado. Use o link do tutor em uma questão revisada para dúvidas normativas.</p>' +
    submit('Perguntar') + '</form><div class="tutor-result" data-tutor-result aria-live="polite"></div>' :
    '<p>O tutor será habilitado quando a equipe configurar um provedor de IA no servidor.</p>') + '</section>';
}
export function competitions(data) {
  return heading('Desafios e ligas','Conclua metas de aprendizagem e acompanhe sua evolução no mês.') +
    (data ? '<section class="panel simple-block"><div class="section-head"><div><h2>Liga ' + data.league.current + '</h2><p>' +
      data.league.xp + ' XP em questões neste mês · Liga anterior ' + data.league.previous + '</p></div>' +
      '<span class="counter amber">' + num(data.coins) + ' moedas</span></div></section>' +
      '<div class="card-grid challenges-grid">' + data.list.map(item => '<section class="panel catalog-card">' + badge('target','amber') +
        '<h2>' + item.title + '</h2><p>' + item.description + '</p><p>' + Math.min(item.count,item.goal) + '/' + item.goal + ' acertos · ' +
        item.xp + ' XP e ' + item.coins + ' moedas</p>' + progress(Math.min(item.count,item.goal),item.goal,'amber') +
        (item.claimed ? '<span class="pill green">Recompensa resgatada</span>' : item.count >= item.goal ?
          button('claim-challenge','Resgatar recompensa','star','btn primary',actionAttrs(item.code,'challenge',true)) :
          link('treino' + (item.code === 'portuguese' ? '?subject=' + encodeURIComponent('Língua Portuguesa') : ''),'Praticar','play','btn secondary')) +
        '</section>').join('') + '</div>' :
      '<section class="panel">' + empty('target','Desafios de estudo','Entre para gravar seu progresso.',
        state.demoEnabled ? button('open-challenges','Entrar em demonstração','play') : link('entrar','Entrar','arrow','btn primary')) + '</section>');
}
