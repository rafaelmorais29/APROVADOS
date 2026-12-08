import { badge,button,empty,esc,heading,input,link,num,progress,select,state } from './views.js';
import { aprovinho } from './aprovinho.js';
import { icon } from './icons.js';

const error='<p class="form-error" role="alert" hidden></p>';
const pairs=rows=>rows.map(row=>[row.id,row.name]);
const themes=[['system','Do sistema'],['light','Claro'],['dark','Escuro']];
const journeyViews=[['map','Mapa'],['summary','Painel']];
const contexts={training:'Treino livre',assessment:'Simulado ou sessão',battle:'Arena',intensive:'Intensivão'};
function date(stamp,withTime=false) {
  return stamp?new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',...(withTime?{timeStyle:'short'}:{}),timeZone:'America/Sao_Paulo'})
    .format(typeof stamp==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(stamp)?Date.parse(stamp+'T12:00:00-03:00'):Number(stamp)):'';
}
const submit=label=>'<button type="submit" class="btn primary">'+label+icon('arrow',16)+'</button>';
const attribute=value=>'data-id="'+esc(value)+'"';
const hub=(title,text)=>'<section class="product-hub"><h1>'+esc(title)+'</h1><p>'+esc(text)+'</p></section>';
const check=(name,label,selected=false)=>'<label class="check-chip"><input type="checkbox" name="'+name+'"'+(selected?' checked':'')+'> '+label+'</label>';
function signedOut(title) {
  return heading(title,'Entre para guardar seu progresso e acessá-lo em outros dispositivos.')+
    empty('lock','Área pessoal','Seu histórico e planejamento ficam vinculados à sua conta.',button('product-sign-in','Entrar','user'));
}
function shelf(items) {
  return '<div class="sport-grid">'+items.map(([route,title,description,symbol,color])=>
    '<a href="#/'+route+'">'+badge(symbol,color,23)+'<div><strong>'+title+'</strong><small>'+description+'</small></div></a>').join('')+'</div>';
}
function studyHub() {
  return hub('Seu espaço de estudo','Escolha uma atividade ou continue sua preparação.')+
    shelf([
      ['intensivao','Intensivão APROVADOS','Sessões guiadas de 15 a 120 minutos','zap','amber'],
      ['treino','Questões','Pratique por assunto, banca ou dificuldade','book','violet'],
      ['simulados','Simulados','Monte sua prova e revise antes da entrega','file','blue'],
      ['caminho','Jornada até a Posse','Acompanhe seu objetivo, mapa e metas','flag','pink'],
      ['caderno','Caderno de erros','Priorize os itens que pedem revisão','refresh','green'],
      ['raiox','Radar do Edital','Importe, confira e acompanhe seu edital','target','violet'],
      ['biblioteca','Biblioteca','Provas, gabaritos e referências','bookmark','blue'],
      ['calendario','Calendário','Provas, inscrições e sessões de estudo','calendar','pink'],
      ['vespera','Revisão de véspera','Erros, questões favoritas e lacunas do plano','clock','amber'],
      ['banca','Modo Banca','Pratique o formato da organizadora','scale','green'],
      ['desempenho','Desempenho','Confira aproveitamento e regularidade','chart','blue'],
      ['concursos','Concursos e carreiras','Explore as trilhas de preparação','briefcase','violet']
    ]);
}
function preferences(current) {
  return hub('Configurações','Personalize a aparência e a forma de acompanhar seu estudo.')+
    '<div class="product-columns"><section class="panel simple-block"><h2>Aparência e jornada</h2><form class="profile-form" data-form="product-settings">'+error+
    '<fieldset><legend>Tema</legend><div class="theme-options">'+themes.map(([value,label])=>'<label class="theme-option">'+
      '<input type="radio" name="theme" value="'+value+'"'+(current.theme===value?' checked':'')+' required>'+
      '<span class="theme-swatch theme-'+value+'" aria-hidden="true"><i></i><i></i><i></i></span><span>'+
      icon(({system:'settings',light:'sun',dark:'moon'})[value],16)+' '+label+'</span></label>').join('')+'</div></fieldset>'+
    select('journey','Visualização inicial da jornada',journeyViews,current.journey)+submit('Salvar preferências')+
    '</form></section><section class="panel simple-block"><h2>Conta e preferências</h2>'+
    shelf([['perfil','Perfil','Conta e objetivos de estudo','user','violet'],['privacidade','Privacidade','Visibilidade e notificações','shield','blue'],
      ['mascote','Aprovinho','Visual e frequência das dicas','star','amber']])+'</section></div>';
}
export function historyRecord(item) {
  const tag=item.correct===null?'Não respondida':item.correct?'Acerto':'Erro';
  return '<details class="product-record"><summary><span class="pill '+(item.correct?'green':item.correct===null?'violet':'amber')+'">'+tag+'</span> '+
    esc(item.prompt)+'</summary><div class="product-record-body"><p>'+[item.subject,item.topic,item.board,contexts[item.context],date(item.createdAt,true)].filter(Boolean).map(esc).join(' · ')+
    (item.durationMs!=null?' · '+Math.round(item.durationMs/1000)+' s':'')+'</p>'+
    (item.attempt?'<dl><dt>Resposta escolhida</dt><dd>'+esc(item.choices[item.selection]??'Em branco')+'</dd><dt>'+
      (item.gradeSource==='current'?'Gabarito atual':'Gabarito registrado')+'</dt><dd>'+item.accepted.map(index=>esc(item.choices[index])).join(' / ')+'</dd></dl>'+
      '<p>'+esc(item.explanation)+'</p>':'')+
    (item.favorite?'<p>Questão favorita</p>':'')+(item.note?'<p><strong>Anotação</strong> '+esc(item.note)+'</p>':'')+
    link('treino?id='+encodeURIComponent(item.id),item.attempt?'Refazer questão':'Resolver questão','refresh')+'</div></details>';
}
function history(data,params,activity) {
  const tabs='<div class="section-tabs">'+link('historico','Questões','book','btn '+(!activity?'primary':'secondary'))+
    link('historico?aba=atividades','Atividades','clock','btn '+(activity?'primary':'secondary'))+'</div>';
  const title=heading('Histórico','Consulte respostas, partidas, sessões e recompensas da sua conta.');
  if (activity) {
    const card=(label,items)=>'<section class="panel simple-block"><h2>'+label+'</h2>'+
      (items.length?'<ul class="product-list">'+items.map(item=>'<li>'+item+'</li>').join('')+'</ul>':'<p>Nenhum registro nesta página.</p>')+'</section>';
    const body=card('Arena',data.battles.map(row=>link('duelo/'+row.id,esc(row.rival||'Partida da Arena'),'swords')+
      '<p>'+esc(row.status)+' · '+num(row.score)+' pontos · '+row.players+' participantes · '+num(row.xp)+' XP'+
      (row.finished_at?' · '+Math.round((row.finished_at-row.created_at)/1000)+' s':'')+' · '+date(row.created_at,true)+'</p>'))+
      card('Simulados e sessões',data.assessments.map(row=>link('sessao/'+row.id,esc(row.activity_title||row.board||({exam:'Simulado',survival:'Sobrevivência',board:'Modo Banca'})[row.mode]),'file')+
        '<p>'+esc(row.status)+' · '+date(row.start_at,true)+(row.finish_at?' · '+num(row.grade)+' pontos · '+Math.round(Math.max(0,Math.min(row.finish_at,row.due_at)-row.start_at)/60000)+' min':'')+'</p>'))+
      card('Intensivões',data.intensives.map(row=>link('intensivao/'+row.id,esc(row.subject||'Intensivão APROVADOS'),'zap')+
        '<p>'+ (row.finished_at?'Concluído':'Em andamento')+' · '+date(row.created_at,true)+'</p>'))+
      card('Revisões por assunto',data.review.map(row=>'<strong>'+esc(row.subject+' · '+row.topic)+'</strong><p>'+date(row.reviewed_at,true)+'</p>'))+
      card('Recompensas resgatadas',data.missions.map(row=>'<strong>'+num(row.xp)+' XP · '+num(row.coins)+' moedas</strong><p>'+date(row.created_at,true)+'</p>'));
    return title+tabs+'<div class="product-columns">'+body+'</div>'+pagination('historico',params,data.next);
  }
  return title+tabs+'<section class="panel simple-block"><form data-form="history-filter"><div class="filter-fields">'+
    select('mode','Resultado',[['all','Todas as tentativas'],['right','Certas'],['wrong','Erradas'],['unanswered','Não respondidas'],['favorites','Favoritas']],params.get('mode')||'all')+
    select('subject','Disciplina',state.catalog.subjects,params.get('subject'),'Todas')+
    select('topic','Assunto',[...new Set(state.catalog.topics.map(item=>item.topic))],params.get('topic'),'Todos')+
    select('board','Banca ou estilo',state.catalog.boardDirectory,params.get('board'),'Todas')+
    select('contest','Concurso',pairs(state.catalog.contests),params.get('contest'),'Todos')+
    input('from','A partir de','date','',params.get('from'))+input('to','Até','date','',params.get('to'))+
    '</div>'+submit('Filtrar')+'</form></section><section class="panel simple-block">'+
    (data.items.length?data.items.map(historyRecord).join(''):empty('book','Nenhuma questão encontrada','Altere os filtros ou registre uma tentativa no banco de questões.'))+
    '</section>'+pagination('historico',params,data.next);
}
function pagination(route,params,next) {
  const index=Number(params.get('offset')||0);
  const page=offset=>{const query=new URLSearchParams(params);query.set('offset',String(offset));return route+'?'+query;};
  return '<div class="pill-row history-pagination">'+(index?link(page(Math.max(0,index-25)),'Página anterior','back','btn secondary'):'')+
    (next!==null?link(page(next),'Próxima página','arrow','btn secondary'):'')+'</div>';
}
function calendar(data) {
  return hub('Calendário do concurseiro','Concentre prazos, provas e compromissos da sua preparação.')+
    '<div class="product-columns"><div>'+
    ['Próximas datas','Datas anteriores'].map((label,index)=>{
      const rows=data.entries.filter(row=>index?row.date<data.today:row.date>=data.today);
      return '<section class="panel simple-block"><h2>'+label+'</h2>'+(rows.length?'<ul class="product-list">'+rows.map(row=>
        '<li><div class="topic-row"><div><strong>'+esc(row.title)+'</strong><p>'+esc(row.kind)+' · '+date(row.date)+
        ' · Data '+esc(row.state)+'</p></div>'+(row.goal?link('caminho/'+row.id,'Abrir objetivo','flag'):
          button('calendar-remove','Remover','close','text-link',attribute(row.id)))+'</div></li>').join('')+'</ul>':'<p>Nenhuma data cadastrada.</p>')+'</section>';
    }).join('')+'</div><section class="panel simple-block"><h2>Novo compromisso</h2><form class="profile-form" data-form="calendar-entry">'+error+
    input('title','Compromisso','text','required maxlength="120"')+
    select('kind','Tipo',['Prova','Inscrição','Revisão','Meta','Simulado','Sessão','Prazo'],'Sessão')+
    input('date','Data','date','required',data.today)+select('state','Situação',['confirmada','estimada'],'estimada')+submit('Adicionar')+'</form></section></div>';
}
function library(data) {
  return hub('Biblioteca do concurseiro','Acesse os documentos de estudo e as publicações das bancas.')+
    shelf([['gabaritos','Provas e gabaritos','Cadernos e versões publicados pelas organizadoras','file','violet'],
      ['raiox','Meus editais','Importar ou abrir conteúdo programático','book','blue'],
      ['treino?modo=favorites','Questões favoritas','Retome as questões que você guardou','bookmark','amber']])+
    '<section class="panel simple-block"><h2>Referências</h2><ul class="product-list">'+data.sources.map(item=>
      '<li><strong>'+esc(item.label)+'</strong><p>'+esc(item.board)+' · '+esc(item.license)+'</p><a class="text-link" href="'+
        esc(item.url)+'" target="_blank" rel="noopener noreferrer">Abrir publicação '+icon('arrow',16)+'</a></li>').join('')+'</ul></section>';
}
function eve(data) {
  return hub('Revisão de véspera','Use as próximas sessões para retomar pontos de maior impacto.')+
    shelf([['treino?modo=favorites','Questões favoritas','Seleção guardada por você','bookmark','amber'],
      ['caderno','Caderno de erros','Prioridades e próximas datas','refresh','green'],
      ['caminho','Jornada','Metas e assuntos do concurso','flag','blue']])+
    '<div class="product-columns"><section class="panel simple-block"><h2>Comece por aqui</h2><ul class="product-list">'+data.guide.plan.map(item=>
      '<li>'+link(item.route,esc(item.label),'arrow')+'<p>'+esc(item.reason)+'</p></li>').join('')+'</ul></section>'+
    '<section class="panel simple-block"><h2>Erros com prioridade</h2>'+
    (data.errors.length?'<ul class="product-list">'+data.errors.map(row=>'<li>'+link('caderno/'+row.id,esc(row.prompt),'refresh')+
      '<p>'+esc(row.subject)+' · '+row.errors+' erros</p></li>').join('')+'</ul>':'<p>Seu caderno está em dia.</p>')+'</section></div>';
}
function intensiveHome(data) {
  return hub('Intensivão APROVADOS','Do aquecimento à avaliação final em uma sessão guiada.')+
    '<div class="product-columns"><section class="panel simple-block"><h2>Monte seu Intensivão</h2><form data-form="intensive-start" class="profile-form">'+error+
    '<div class="filter-fields">'+select('minutes','Duração planejada',[[15,'15 minutos'],[30,'30 minutos'],[45,'45 minutos'],[60,'60 minutos'],['custom','Personalizada']],30)+
    input('custom','Minutos se personalizada','number','min="15" max="120"',45)+select('subject','Disciplina',state.catalog.subjects,'','Todas')+
    select('topic','Assunto',[...new Set(state.catalog.topics.map(item=>item.topic))],'','Todos')+
    select('contest','Concurso',pairs(state.catalog.contests),'','Todos')+select('board','Banca ou estilo',state.catalog.boardDirectory,'','Todas')+
    select('level','Dificuldade',data.levels,'Adaptativo')+select('objective','Objetivo',data.objectives,data.objectives[0])+'</div>'+
    submit('Iniciar Intensivão')+'</form></section><section class="panel simple-block"><h2>Suas sessões</h2>'+
    (data.sessions.length?'<ul class="product-list">'+data.sessions.map(row=>'<li>'+
      link('intensivao/'+row.id,esc(row.subject||row.objective),'zap')+'<p>'+ (row.finished_at?'Concluído':'Etapa '+(row.stage+1)+' de 6')+
      ' · '+date(row.created_at,true)+'</p></li>').join('')+'</ul>':'<p>As sessões iniciadas aparecem aqui.</p>')+'</section></div>';
}
function intensiveSession(data) {
  const current=data.stages[data.current];
  const cards='<ol class="intensive-steps">'+data.stages.map((step,index)=>'<li class="'+(step.done?'done':index===data.current?'active':'')+'">'+
    badge(step.done?'check':step.kind==='practice'?'target':'book',step.done?'green':'violet',19)+'<div><strong>'+esc(step.title)+'</strong><small>'+
    (step.done?'Concluído':index===data.current?'Etapa atual':'Próxima etapa')+'</small></div></li>').join('')+'</ol>';
  const topic=data.config.subject||data.config.objective;
  const lessonList=data.insights.map(item=>'<details class="product-record"><summary>'+esc(item.subject+' · '+item.topic)+'</summary><div class="product-record-body"><p>'+
    esc(item.prompt)+'</p><p>'+esc(item.explanation)+'</p>'+link('treino?id='+item.id,'Praticar novamente','refresh')+'</div></details>').join('');
  return link(data.adventure?.route??'intensivao',data.adventure?'Voltar ao mapa':'Voltar ao Intensivão','back','back-link')+
    hub(topic,data.config.minutes+' minutos planejados · '+data.config.level)+
    (data.finished&&data.adventure?'<p class="adventure-session-result">'+icon('star',19)+' '+data.adventure.stars+' de 3 estrelas na fase</p>':'')+
    '<div class="intensive-status">'+progress(data.current,data.stages.length,'violet')+'<span>'+data.current+' de '+data.stages.length+' etapas concluídas</span></div>'+
    '<div class="product-columns"><section class="panel simple-block">'+cards+'</section><section class="panel simple-block"><div class="owl-inline">'+
    aprovinho(data.finished?'win':current.kind==='lesson'?'concentrate':'encourage')+'<h2>'+esc(data.finished?'Resultado':current.title)+'</h2></div>'+
    (data.finished?'<p>'+data.stats.correct+' de '+data.stats.tested+' acertos · '+data.stats.minutes+' min em exercícios</p><h3>Onde revisar</h3>'+
      data.weak.map(row=>'<p>'+link('treino?'+new URLSearchParams({subject:row.subject,topic:row.topic}),esc(row.label),'book')+
        ' · '+row.correct+'/'+row.total+'</p>').join('')+lessonList:
      (current.kind==='lesson'?(lessonList||'<p>As explicações aparecem depois das atividades respondidas.</p>'):'<p>'+
        (current.graded?'Confira o resultado da etapa ou continue.':'Resolva as questões para avançar.')+'</p>')+
      '<div class="pill-row">'+(current.assessment&&current.graded?link('sessao/'+current.assessment,'Ver correção','book','btn secondary'):'')+
      button('intensive-advance',current.kind==='lesson'?'Concluir leitura':current.graded?'Avançar':current.assessment?'Retomar atividade':'Começar atividade','arrow','btn primary',
        attribute(data.id)+' data-stage="'+data.current+'"')+'</div>')+'</section></div>';
}
function botCup(data) {
  const title=hub('Torneio individual','Três rodadas contra Luma, Ravi e Atlas. Uma vitória libera o próximo adversário.');
  if(!data.cup) return title+'<div class="product-columns"><section class="panel simple-block"><h2>Nova disputa</h2>'+
    '<form data-form="cup-start" class="profile-form">'+error+select('subject','Disciplina',state.catalog.subjects,'','Banco completo')+
    submit('Entrar no torneio')+'</form></section><section class="panel simple-block"><h2>Histórico</h2>'+
    (data.cups.length?'<ul class="product-list">'+data.cups.map(item=>'<li>'+link('torneio-ia/'+item.id,esc(item.subject||'Banco completo'),'trophy')+
      '<p>'+esc(({active:'Em andamento',lost:'Encerrado',won:'Campeão'})[item.status])+' · '+date(item.created_at)+'</p></li>').join('')+'</ul>':
      '<p>Os torneios iniciados aparecem aqui.</p>')+'</section></div>';
  const {cup,games}=data;
  const current=games.find(game=>game.stage===cup.stage);
  return link('torneio-ia','Todos os torneios individuais','back','back-link')+title+
    '<section class="panel simple-block"><ol class="intensive-steps">'+['Luma','Ravi','Atlas'].map((name,index)=>{
      const game=games.find(item=>item.stage===index);
      return '<li class="'+(index<cup.stage?'done':index===cup.stage&&cup.status==='active'?'active':'')+'">'+
        badge(index<cup.stage?'check':'swords',index<cup.stage?'green':'violet')+'<div><strong>'+name+'</strong><small>'+
        (game?.finished_at?'Resultado · '+game.score+' pontos':index===cup.stage?'Rodada atual':'Rodada seguinte')+'</small>'+
        (game?.finished_at?link('duelo/'+game.id,'Ver partida','arrow'):'')+'</div></li>';
    }).join('')+'</ol><div class="pill-row exam-actions">'+(cup.status==='active'?
      button('cup-advance',current?.finished_at?'Registrar resultado':current?'Retomar partida':'Abrir partida','play','btn primary',
        attribute(cup.id)+' data-stage="'+cup.stage+'"'):'<strong>'+ (cup.status==='won'?'Torneio vencido':'Torneio encerrado')+'</strong>')+'</div></section>';
}
const routes=new Set(['estudar','historico','biblioteca','calendario','vespera','intensivao','torneio-ia','configuracoes']);
export function bindProduct({api,go,render,ensureSession,toast,showDialog,closeDialog}) {
  const apply=theme=>window.dispatchEvent(new CustomEvent('aprovados:theme',{detail:theme}));
  function local() {
    try {return {theme:localStorage.getItem('aprovados-theme')||'system',journey:localStorage.getItem('aprovados-journey')||'map'};}
    catch {return {theme:'system',journey:'map'};}
  }
  let lastOwner;
  let pendingSettings=Promise.resolve();
  function hydrate(session) {
    const owner=session.user?.id??null;
    if (lastOwner===owner) return;
    lastOwner=owner;
    state.settings=session.settings??local();
    apply(state.settings.theme);
  }
  function rememberLocally(journey) {
    try {localStorage.setItem('aprovados-journey',journey);} catch {}
  }
  function persist(method,next) {
    const owner=state.user?.id;
    if(!owner) return Promise.resolve(next);
    const request=pendingSettings.then(()=>state.user?.id===owner?api('/settings',method,next):null);
    pendingSettings=request.catch(()=>{});
    return request;
  }
  async function save(next) {
    const owner=state.user?.id;
    const settings=await persist('PUT',next);
    if(!settings||state.user?.id!==owner) return;
    state.settings=settings;
    rememberLocally(settings.journey);
    apply(settings.theme);
  }
  function rememberJourney(journey) {
    const current=state.settings??local();
    if(journey===current.journey) return;
    state.settings={...current,journey};
    rememberLocally(journey);
    void persist('PATCH',{journey,theme:current.theme}).catch(()=>{});
  }
  return {on:section=>routes.has(section),hydrate,rememberJourney,
    async view(section,path,params) {
      if(section==='estudar') return studyHub();
      if(section==='configuracoes') return preferences(state.settings??local());
      if(section==='biblioteca') return library(await api('/content/references'));
      if(!state.user) return signedOut(({historico:'Histórico',intensivao:'Intensivão APROVADOS',calendario:'Calendário',vespera:'Revisão de véspera','torneio-ia':'Torneio individual'})[section]);
      if(section==='torneio-ia') return botCup(await api('/bot-cups'+(path.includes('/')?'/'+encodeURIComponent(path.split('/')[1]):'')));
      if(section==='calendario') return calendar(await api('/calendar'));
      if(section==='historico') {
        const activity=params.get('aba')==='atividades';
        return history(await api('/history/'+(activity?'activities':'questions')+'?'+params),params,activity);
      }
      if(section==='vespera') {
        const [guide,review]=await Promise.all([api('/study-guide?minutes=10'),api('/studies/review')]);
        return eve({guide,errors:review.items.filter(row=>!row.mastered).slice(0,5)});
      }
      const id=path.split('/')[1];
      return id?intensiveSession(await api('/intensive/'+encodeURIComponent(id))):intensiveHome(await api('/intensive'));
    },
    forms:{
      async 'product-settings'(body) {await save(body);toast('Preferências salvas.');},
      'history-filter':body=>go('historico?'+new URLSearchParams(Object.entries(body).filter(([,value])=>value))),
      async 'calendar-entry'(body) {await api('/calendar','POST',body);await render();toast('Compromisso adicionado.');},
      async 'intensive-start'(body) {
        const {id}=await api('/intensive','POST',{...body,minutes:body.minutes==='custom'?body.custom:body.minutes});
        go('intensivao/'+id);
      },
      async 'cup-start'(body) {const {id}=await api('/bot-cups','POST',body);go('torneio-ia/'+id);}
    },
    actions:{
      async 'product-sign-in'() {if(await ensureSession()) await render();},
      'journey-start'() {
        document.getElementById('journey-goal')?.querySelector('input[name="title"]')?.focus();
      },
      'calendar-remove'(target) {
        showDialog('Remover compromisso?','<p>O compromisso será retirado do seu calendário pessoal.</p>'+
          button('calendar-remove-confirm','Remover','close','btn destructive',attribute(target.dataset.id)));
      },
      async 'calendar-remove-confirm'(target) {await api('/calendar/'+target.dataset.id,'DELETE');closeDialog();await render();},
      async 'intensive-advance'(target) {
        const {assessment}=await api('/intensive/'+target.dataset.id+'/advance','POST',{stage:Number(target.dataset.stage)});
        if(assessment) go('sessao/'+assessment);
        else await render();
      },
      async 'cup-advance'(target) {
        const {battle}=await api('/bot-cups/'+target.dataset.id+'/advance','POST',{stage:Number(target.dataset.stage)});
        if(battle) go('duelo/'+battle);
        else await render();
      },
      async 'review-mastered'(target) {
        await api('/studies/review/'+target.dataset.id,'PUT',{mastered:target.dataset.value==='true'});
        await render();
      },
      async 'review-favorite'(target) {
        await api('/questions/'+target.dataset.id+'/favorite','PUT',{favorite:target.dataset.value==='true'});
        await render();
      }
    }
  };
}
