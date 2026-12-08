import { icon } from './icons.js';
import { avatar, button, empty, esc, heading, input, insignia, link, num, origin, progress, select, state } from './views.js';

export function auth(kind) {
  const layouts = {
    entrar: ['Entre na arena','Continue sua preparação de onde parou.','Entrar'],
    cadastro: ['Crie sua conta','Personalize seus estudos e acompanhe sua evolução.','Cadastrar'],
    recuperar: ['Recuperar senha','Informe o e-mail usado na sua conta.','Enviar link'],
    'nova-senha': ['Crie uma nova senha','Digite a senha que você usará para entrar.','Salvar senha'],
    'confirmar-email': ['Confirme seu e-mail','Valide seu endereço para concluir o cadastro.','Confirmar endereço']
  };
  const [title,desc,cta] = layouts[kind];
  let fields = '';
  if (kind === 'cadastro') {
    fields += input('name','Nome completo','text','required minlength="2" maxlength="80" autocomplete="name"');
    fields += input('username','Nome de usuário','text','required minlength="3" maxlength="24" autocomplete="username"');
  }
  if (kind === 'cadastro') fields += '<small class="field-note" data-username-status role="status">Use de 3 a 24 caracteres.</small>';
  if (kind === 'entrar') fields += input('identifier','E-mail ou nome de usuário','text','required maxlength="254" autocomplete="username"');
  if (['cadastro','recuperar'].includes(kind)) fields += input('email','E-mail','email','required maxlength="254" autocomplete="email"');
  if (['entrar','cadastro','nova-senha'].includes(kind)) fields += input('password','Senha','password',
    'required maxlength="128" ' + (kind === 'entrar' ? 'autocomplete="current-password"' : 'minlength="12" autocomplete="new-password"'));
  if (['cadastro','nova-senha'].includes(kind)) fields += '<small class="field-note">Use pelo menos 12 caracteres, com letras e um número ou símbolo.</small>' +
    input('confirmPassword','Confirme a senha','password','required minlength="12" maxlength="128" autocomplete="new-password"');
  if (kind === 'cadastro') fields += '<label class="check-chip"><input type="checkbox" name="accepted" required> Aceito os termos de uso e a política de privacidade.</label>' +
    '<a class="text-link" href="/politicas.html" target="_blank" rel="noopener">Ler termos e política de privacidade</a>';
  return '<div class="auth-layout"><div class="auth-art"><div class="auth-wordmark"><img src="/mark.svg" width="42" height="42" alt=""> APROVADOS</div>'+
    '<h2>Sua próxima conquista começa aqui.</h2></div>' +
    '<section class="panel auth-form">' + heading(title,desc) + '<form data-form="' + kind + '"><p class="form-error" role="alert" hidden></p>' + fields +
    '<button class="btn primary" type="submit">' + cta + icon('arrow',17) + '</button></form>' +
    (kind === 'entrar' ? '<div class="auth-links">' + link('recuperar','Esqueci a senha') + link('cadastro','Criar conta') + '</div>' :
    '<div class="auth-links">' + link('entrar','Voltar para entrar','back') + '</div>') + '</section></div>';
}
export function contestChoices(career, selected) {
  const contests = state.catalog.contests.filter(item => item.career === career);
  return contests.length ? contests.map(item => '<label class="check-chip"><input type="checkbox" name="contests" value="' +
    esc(item.id) + '"' + (selected.includes(item.id) ? ' checked' : '') + '>' + esc(item.name.split(' · ')[0]) + '</label>').join('') :
    '<p class="question-meta">Escolha uma carreira para ver as trilhas.</p>';
}
export function profile(onboarding = false) {
  const user = state.user;
  if (!user) return heading('Meu perfil','Entre para personalizar sua jornada.') +
    '<section class="panel">' + empty('user','Sua conta APROVADOS','Crie uma conta ou entre para salvar sua preparação.',
      link('entrar','Entrar','arrow','btn primary') + link('cadastro','Criar conta','arrow','btn secondary')) + '</section>';
  const catalog = state.catalog;
  return heading(onboarding ? 'Personalize sua jornada' : 'Meu perfil',
    onboarding ? 'Selecione a carreira e os conteúdos que quer priorizar.' : 'Gerencie seus dados e preferências de estudo.',
    button('logout','Sair','logout','btn secondary')) +
    (!user.verified ? '<div class="notice">' + icon('mail',18) + '<span>Seu e-mail ainda precisa de confirmação.</span>' +
    button('resend','Reenviar confirmação',null,'text-link') + '</div>' : '') +
    '<div class="home-columns profile-layout"><section class="panel simple-block"><h2>Dados e preferências</h2><form data-form="profile" class="profile-form">' +
    '<p class="form-error" role="alert" hidden></p><div class="two-cols">' + input('name','Nome','text','required minlength="2" maxlength="80"',user.name) +
    '<label>Usuário<input readonly value="@' + esc(user.username) + '"></label></div>' +
    '<label>Biografia<textarea name="bio" rows="3" maxlength="350">' + esc(user.bio) + '</textarea></label>' +
    '<div class="two-cols">' + select('career','Carreira',catalog.careers.map(item => [item.id,item.name]),user.career,'Selecione a carreira') +
    select('experience','Experiência',catalog.experiences,user.experience,'Selecione seu nível') + '</div>' +
    select('region','Estado',catalog.regions,user.region,'Prefiro não informar') +
    '<fieldset><legend>Trilhas de concurso</legend><label>Pesquisar trilhas<input type="search" data-contest-filter></label>' +
    '<div class="pill-row contest-choice-list" data-contest-choices>' +
    contestChoices(user.career,user.contests) + '</div></fieldset>' +
    '<fieldset><legend>Disciplinas de interesse</legend><div class="pill-row">' + catalog.subjects.map(item =>
      '<label class="check-chip"><input type="checkbox" name="subjects" value="' + esc(item) + '"' + (user.subjects.includes(item) ? ' checked' : '') +
      '>' + esc(item) + '</label>').join('') + '</div></fieldset>' +
    '<fieldset><legend>Cor do avatar</legend><div class="pill-row">' + catalog.avatars.map((item,index) =>
      '<label class="avatar-choice"><input type="radio" name="avatar" value="' + item + '"' + (user.avatar === item ? ' checked' : '') +
      ' aria-label="Cor ' + ['azul de ardósia','rosa','azul-petróleo','verde','dourada'][index] + '">' + avatar({...user,avatar:item}) + '</label>').join('') +
    '</div></fieldset><button class="btn primary" type="submit">Salvar perfil ' + icon('check',17) + '</button></form></section>' +
    '<aside><section class="panel simple-block profile-summary">' + avatar(user,'large') + '<h2>' + esc(user.name) + '</h2><p>@' + esc(user.username) + '</p>' +
    '<div class="profile-level">' + insignia('shield','amber',17)+'<span>Nível ' + user.level + ' · ' + esc(user.patent) +
    '</span></div><div class="profile-meter"><strong>' + num(user.xp) +
    ' XP</strong>' + progress(user.xp % 200,200,'violet') + '</div>' + link('desempenho','Ver desempenho','chart') + '</section>' +
    (['admin','editor','moderator'].includes(user.role) ? '<section class="panel simple-block"><h2>Equipe</h2><div class="line-list">' +
      (['admin','editor'].includes(user.role) ? '<div>' + link('admin','Banco de questões','settings') + '</div>' : '') +
      (user.role === 'admin' ? '<div>' + link('usuarios','Gerenciar usuários e concursos','users') + '</div>' : '') +
      (['admin','moderator'].includes(user.role) ? '<div>' + link('moderacao','Moderação da comunidade','flag') + '</div>' : '') + '</div></section>' : '') +
    '<section class="panel simple-block"><h2>Conta</h2><p>' + (user.demo ? 'Sessão de demonstração' : esc(user.email)) + '</p>' +
    '<div class="line-list"><div>'+link('jogador/'+user.username,'Ver meu perfil público','user')+'</div><div>'+
    link('privacidade','Privacidade','shield')+'</div><div>'+link('mascote','Oficina do Aprovinho','star')+'</div></div>'+
    button('delete-profile','Excluir minha conta',null,'text-link danger') + '</section></aside></div>';
}

export function training() {
  const { catalog, filters, questionIndex, result, selected, user } = state;
  const { questions, next } = state.questions;
  const mode = filters.mode ?? '';
  const titles = {diario:'Desafio diário',favorites:'Questões favoritas',errors:'Revisão de erros',resolved:'Questões resolvidas'};
  const title = titles[mode] ?? 'Treino livre';
  const question = questions[questionIndex];
  const custom = (name,label,values,placeholder) => select(name,label,values,filters[name],placeholder);
  const filterForm = '<details class="panel filters"><summary>' + icon('filter',19) + ' Filtros do banco ' + icon('down',15) + '</summary>' +
    '<form data-form="filters"><div class="filter-fields">' +
    custom('career','Carreira',catalog.careers.map(item => [item.id,item.name]),'Todas') +
    custom('contest','Concurso',catalog.contests.filter(item => !filters.career || item.career === filters.career).map(item => [item.id,item.name]),'Todos') +
    custom('subject','Disciplina',catalog.subjects,'Todas') +
    custom('topic','Assunto',[...new Set(catalog.topics.filter(item => !filters.subject || item.subject === filters.subject).map(item => item.topic))],'Todos') +
    custom('difficulty','Dificuldade',catalog.difficulties,'Todas') +
    custom('board','Banca',catalog.boards,'Todas') + custom('year','Ano',catalog.years,'Todos') +
    custom('organization','Órgão',catalog.organizations??[],'Todos') + custom('position','Cargo',catalog.positions??[],'Todos') +
    custom('key_state','Gabarito',[['definitive','Definitivo'],['preliminary','Preliminar'],['changed','Alterado'],['multiple','Múltiplo'],['annulled','Anulado']],'Jogáveis')+
    '</div><button class="btn primary" type="submit">Aplicar filtros</button> ' + link('treino' + (mode ? '?modo=' + mode : ''),'Limpar filtros','close') + '</form></details>';
  const controls = '<nav class="section-tabs training-links" aria-label="Seleção de questões">'+
    [['','Todas','book'],['favorites','Favoritas','bookmark'],['resolved','Resolvidas','check'],['errors','Revisar erros','refresh']]
      .map(([key,label,symbol])=>'<a class="text-link" href="#/treino'+(key?'?modo='+key:'')+'"'+
        (mode===key?' aria-current="page"':'')+'>'+icon(symbol,16)+label+'</a>').join('')+'</nav>';
  let body;
  if (!user && ['favorites','errors','resolved'].includes(mode)) {
    body = empty('lock','Abra seu espaço de estudo','Entre para consultar seu próprio histórico.',
      link('entrar','Entrar','arrow','btn primary'));
  } else if (!question) {
    body = empty('book','Nenhuma questão encontrada','Ajuste os filtros ou explore outra categoria.',link('treino','Voltar ao treino','back','btn secondary'));
  } else {
    const referenceOnly=['annulled','preliminary'].includes(question.key_state);
    const busy=Boolean(state.answering);
    body = '<div class="quiz-top"><div class="pill-row"><span class="pill violet">' + esc(question.subject) + '</span><span class="pill">' +
      esc(question.difficulty) + '</span><span class="pill">' + origin(question.origin) + '</span></div>' +
      button('favorite','', 'bookmark', 'icon-button' + (question.favorite ? ' selected' : ''),
        'aria-label="' + (question.favorite ? 'Remover dos favoritos' : 'Favoritar questão') + '" aria-pressed="' + question.favorite + '"') +
      '</div><p class="question-meta">' + esc(question.topic) + (question.subtopic ? ' · ' + esc(question.subtopic) : '') +
      ' · Questão ' + (Number(filters.offset ?? 0) + questionIndex + 1) + (question.answered ? ' · Já respondida' : '') + '</p>'+
      progress(questionIndex+(result?1:0),questions.length,'violet')+'<h2 class="session-prompt">' +
      esc(question.prompt) + '</h2><div class="answers">' + question.alternatives.map((item,index) => {
        const status = result ? ((result.accepted??[result.solution]).includes(index) ? ' correct' : selected === index ? ' wrong' : '') : selected === index ? ' selected' : '';
        return '<button type="button" class="answer' + status + '" data-action="select-answer" data-index="' + index + '" aria-pressed="' +
          (selected === index) + '"' + (result || referenceOnly || busy ? ' disabled' : '') + '><span>' + 'ABCDEF'[index] + '</span>' + esc(item) +
          (status === ' correct' ? icon('check',19) : status === ' wrong' ? icon('close',19) : '') + '</button>';
      }).join('') + '</div>' +
      (result ? '<div class="answer-feedback ' + (result.correct ? 'green' : 'feedback-error') + '" role="status"><strong>' +
      icon(result.correct?'check':'close',17)+' '+(result.correct ? 'Resposta correta!' : 'Vamos revisar') +
      (result.xp ? ' <span class="answer-xp">+' + result.xp + ' XP</span>' : '') + '</strong><p>' +
      esc(result.explanation) + '</p>'+(result.provenance==='ai_draft'?'<small>Explicação gerada por IA, com revisão pendente.</small>':'')+'</div>' : '') +
      '<p class="question-meta">' + esc(question.source) + (question.style_board ? ' · Estilo ' + esc(question.style_board) : '') +
      (question.reference ? ' · ' + esc(question.reference) : '') + '</p>' +
      (question.source_url && /^https:\/\//.test(question.source_url) ?
        '<a class="text-link" href="' + esc(question.source_url) + '" target="_blank" rel="noopener noreferrer">Abrir fonte</a> ' : '') +
      (result || referenceOnly || question.answered ? link('gabarito/'+question.id,'Gabarito completo','book'):'')+
      (result ? ' '+link('tutor?id=' + encodeURIComponent(question.id),'Perguntar ao Professor IA','book') :
        referenceOnly?'<span class="pill amber">Somente para consulta</span>':button('nimbo-question-hint','Dica do Aprovinho','star','text-link')) +
      '<details class="question-note"' + (question.note ? ' open' : '') + '><summary>Anotação pessoal</summary>' + (user?
      '<label>Seu comentário privado<textarea data-question-note rows="3" maxlength="1600">' + esc(question.note) +
      '</textarea></label><small data-note-status role="status">Salvamento automático</small>':
      button('product-sign-in','Entrar para salvar anotações','user','text-link'))+'</details>' +
      '<div class="quiz-footer">' + button('report','Reportar questão','flag','text-link') +
      (result || referenceOnly ? button('next','Próxima questão','arrow','btn primary') :
        button('answer',busy?'Corrigindo…':'Confirmar resposta','check','btn primary',selected < 0 || busy ? 'disabled' : '')) + '</div>' +
      (next !== null && !result ? '<p class="question-meta">Há mais questões disponíveis nesta seleção.</p>' : '');
  }
  return link('jogar','Voltar aos modos','back','back-link') +
    heading(title,mode === 'diario' ? 'Acerte três questões diferentes hoje.' : 'Responda e confira o comentário de cada questão.') +
    (mode === 'diario' ? '<div class="notice">' + icon('target',20) + '<strong>' + state.dashboard.daily.current + ' de 3 acertos</strong>' +
      progress(state.dashboard.daily.current,3,'amber') + '</div>' : '') +
    controls + filterForm + '<section class="panel quiz">' + body + '</section>';
}

export function admin(data, selected) {
  const item = data.selected ?? data.questions.find(question => question.id === selected) ?? {};
  const catalog = state.catalog;
  const rows = data.questions.map(question => [question.id,question.prompt.slice(0,70)]);
  if (item.id && !rows.some(([id]) => id === item.id)) rows.unshift([item.id,item.prompt.slice(0,70)]);
  const distribution = (label,values) => {
    const entries = Object.entries(values).sort((left,right) => right[1] - left[1]);
    const max = Math.max(1,...entries.map(([,count]) => count));
    return '<details class="result-item"><summary>' + label + '</summary><div class="line-list">' +
      entries.map(([name,count]) => '<div class="metric-cell"><span>' + esc(name) + '</span><strong>' + num(count) +
        '</strong>' + progress(count,max,'violet') + '</div>').join('') + '</div></details>';
  };
  const metrics = data.metrics;
  return heading('Administração','Cadastre e revise questões e acompanhe as denúncias recebidas.') +
    '<section class="panel simple-block metrics-surface"><h2>Qualidade e cobertura</h2><p>' + num(metrics.published) + ' publicadas · ' +
    num(metrics.draft) + ' pendentes · ' + num(metrics.archived) + ' arquivadas</p>' +
    '<p>' + num(data.activity.battles) + ' batalhas encerradas · ' + num(data.activity.exams) + ' simulados encerrados · ' +
    num(data.activity.normative_review) + ' referências normativas sem revisão nos últimos 180 dias</p>' +
    distribution('Origem',metrics.origin) + distribution('Disciplinas',metrics.subject) + distribution('Bancas oficiais',metrics.board) +
    distribution('Concursos',metrics.contest) + '<a class="text-link" href="/api/admin/content/export?offset=' + data.offset + '" download="questoes.json">Exportar lote JSON</a></section>' +
    '<div class="home-columns admin-surface"><section class="panel simple-block"><h2>Banco de questões</h2>' +
    select('admin-question','Questão',[['new','Nova questão'],...rows],item.id ?? 'new') +
    (item.id?link('editar-gabarito/'+item.id,'Revisar gabarito e histórico','book'):'')+
    '<div class="pill-row">' + (data.offset > 0 ? link('admin?offset=' + Math.max(0,data.offset - 50),'Anteriores','back') : '') +
    (data.next === null ? '' : link('admin?offset=' + data.next,'Mais questões')) + '</div>' +
    '<form class="profile-form" data-form="admin-question"><input type="hidden" name="id" value="' + esc(item.id ?? 'new') +
    '"><p class="form-error" role="alert" hidden></p><label>Enunciado<textarea name="prompt" required minlength="10" rows="3">' +
    esc(item.prompt) + '</textarea></label><div class="two-cols">' +
    select('subject','Disciplina',catalog.subjects,item.subject) + input('topic','Assunto','text','required minlength="2"',item.topic) +
    input('subtopic','Subassunto','text','',item.subtopic) + input('board','Banca','text','',item.board) +
    input('year','Ano','number','min="1900" max="2200"',item.year) +
    select('contest','Concurso',catalog.contests.map(contest => [contest.id,contest.name]),item.contest,'Sem vínculo') +
    select('kind','Formato',[['multiple','Múltipla escolha'],['boolean','Certo ou errado']],item.kind) +
    select('difficulty','Dificuldade',catalog.difficulties,item.difficulty) +
    select('origin','Origem',[['authorial','Autoral'],['official','Oficial'],['ai','Gerada por IA']],item.origin) +
    select('status','Status',[['draft','Rascunho'],['published','Validada e publicada'],['archived','Arquivada']],item.status) +
    '</div><label>Alternativas (uma por linha)<textarea name="alternatives" rows="5">' + esc(item.alternatives?.join('\n')) +
    '</textarea></label>' + input('solution','Número da resposta correta','number','required min="1" max="6"',(item.solution ?? 0) + 1) +
    '<label>Comentário<textarea name="explanation" required minlength="10" rows="4">' + esc(item.explanation) + '</textarea></label>' +
    input('source','Fonte','text','required minlength="2"',item.source) + input('reference','Referência normativa','text','',item.reference) +
    input('organization','Órgão','text','maxlength="120"',item.organization)+input('position','Cargo da questão','text','maxlength="120"',item.position)+
    input('sourceUrl','Link HTTPS da fonte','url','maxlength="600"',item.source_url) +
    input('license','Licença ou autorização','text','maxlength="500"',item.license) +
    select('styleBoard','Banca de referência autoral',Object.keys(catalog.boardProfiles),item.style_board,'Nenhuma') +
    '<label class="check-chip"><input type="checkbox" name="validated"> Confirmei o enunciado, alternativas e gabarito do conteúdo gerado por IA.</label>' +
    '<button type="submit" class="btn primary">Salvar questão</button></form></section>' +
    '<aside><section class="panel simple-block"><h2>Importar questões</h2><p>Importe até 25 questões em JSON. Elas entram como rascunho para revisão.</p>' +
    '<form class="profile-form" data-form="import-questions"><p class="form-error" role="alert" hidden></p>' +
    '<label>Lista de questões em JSON<textarea name="questions" rows="4" required spellcheck="false"></textarea></label>' +
    '<button class="btn secondary" type="submit">Importar rascunhos</button></form></section>' +
    '<section class="panel simple-block"><h2>Extrair de PDF autorizado</h2><p>Revise as alternativas e acrescente comentários antes de importar.</p>' +
    '<form class="profile-form" data-form="pdf-import"><p class="form-error" role="alert" hidden></p>' +
    '<label>Caderno de prova em PDF<input name="file" type="file" accept="application/pdf,.pdf" required></label>' +
    '<label>Gabarito definitivo, uma resposta por linha (exemplo 1 A)<textarea name="key" rows="4" required></textarea></label>' +
    select('subject','Disciplina',catalog.subjects) + input('topic','Assunto','text','required') +
    select('board','Banca',catalog.boardDirectory) + input('source','Título da fonte','text','required') +
    input('sourceUrl','Link HTTPS','url','required') + input('license','Autorização ou licença','text','required minlength="8"') +
    '<label class="check-chip"><input type="checkbox" name="authorized" required> Tenho autorização para utilizar este material.</label>' +
    '<button class="btn secondary" type="submit">Extrair para revisão</button></form></section>' +
    '<section class="panel simple-block"><h2>Rascunho com IA</h2><form class="profile-form" data-form="tutor-draft"><p class="form-error" role="alert" hidden></p>' +
    select('subject','Disciplina',catalog.subjects) + input('topic','Assunto','text','required') +
    select('styleBoard','Estilo',Object.keys(catalog.boardProfiles),'','Sem perfil') +
    select('kind','Formato',[['multiple','Múltipla escolha'],['boolean','Certo ou errado']]) +
    select('difficulty','Dificuldade',catalog.difficulties) + input('questionId','ID da questão revisada (para tema normativo)') +
    '<button class="btn secondary" type="submit">Gerar para revisão</button></form></section>' +
    '<section class="panel simple-block"><h2>Denúncias</h2>' + (data.reports.length ?
    '<div class="line-list">' + data.reports.map(report => '<div><strong>' + esc(report.prompt) + '</strong><p>' + esc(report.reason) + '</p>' +
    button('resolve-report','Encerrar denúncia','check','text-link','data-id="' + esc(report.id) + '"') + '</div>').join('') + '</div>' :
    '<p>Nenhuma denúncia recebida.</p>') + '</section></aside></div>';
}
