import { aprovinho } from './aprovinho.js';
import { button,esc,input,link,select,state } from './views.js';

const lines={
  hello:['Quer planejar a próxima sessão?','Vamos decidir o que vale estudar agora?'],
  start:['Leia o enunciado com calma e marque o que ele pede.','Uma rodada curta já ajuda a escolher o próximo tema.'],
  correct:['Acertou! Veja se sua justificativa bate com a correção.','Boa leitura. Guarde a ideia que levou ao acerto.'],
  wrong:['A correção pode mostrar um caminho diferente.','Vale comparar a sua escolha com a explicação.'],
  streak:['Cinco acertos seguidos! Confira o que mais ajudou nesses itens.','Bela sequência. Busque agora uma questão de nível médio.'],
  returning:['Que bom ter você de volta. Quer começar com cinco minutos?','Uma rodada curta pode ajudar a retomar o ritmo.'],
  review:['Há um ponto de revisão nas suas respostas recentes. Posso mostrar qual.','Quer ver qual assunto concentrou mais erros?'],
  improving:['Seu aproveitamento recente subiu. Vale observar o que ajudou.','Você está acertando mais nas últimas questões. Quer planejar o próximo treino?'],
  mission:['Missão concluída! Escolha uma nova atividade para manter o ritmo.','Recompensa resgatada. Quer planejar a próxima etapa?'],
  win:['Boa partida! Veja onde você ganhou mais pontos.','Vitória! Confira os assuntos em que você foi mais preciso.'],
  lose:['Vamos ver juntos onde vale revisar antes da revanche?','O resultado mostra quais assuntos merecem a próxima sessão.']
};

export function bindNimbo({api,getRoute,ensureSession,currentQuestion,toast}) {
  const shell=document.createElement('aside');
  shell.className='nimbo-float';
  shell.setAttribute('aria-label','Aprovinho, guia de estudos');
  document.body.append(shell);
  let opened=false;
  let panelRequest=0;
  let data;
  let tutor=false;
  let suggestion='';
  let face='hello';
  let waiting;
  let currentPath='';
  let recent=new Map();
  let conversation=[];
  let profileId=state.user?.id;
  let slot=0;
  const hideMessage=()=>{suggestion=''; clearTimeout(waiting);};
  function draw() {
    const path=getRoute().path;
    shell.hidden=['entrar','cadastro','recuperar','nova-senha','confirmar-email','duelo'].includes(path.split('/')[0]);
    shell.classList.toggle('is-open',opened);
    shell.innerHTML=(opened?'<section class="nimbo-popup" id="nimbo-panel" aria-label="Painel do Aprovinho"><div class="nimbo-popup-head">'+
      aprovinho('concentrate')+'<div><h2>Aprovinho</h2><p>Guia de estudos</p></div>'+
      button('nimbo-close','Minimizar',null,'text-link')+'</div><div class="nimbo-popup-body">'+
      '<form data-form="nimbo-plan" class="nimbo-inline-form">'+select('minutes','Tempo disponível',[5,10,20,40].map(n=>[n,n+' minutos']),data?.minutes??20)+
      '<button type="submit" class="btn secondary">Ver sugestão</button></form>'+
      (data?.plan.map(item=>'<div class="nimbo-plan"><strong>'+esc(item.label)+'</strong><p>'+esc(item.reason)+'</p>'+
        link(item.route,'Abrir atividade')+'</div>').join('')??'')+
      (path==='treino'&&currentQuestion()?button('nimbo-hint','Pedir uma dica da questão','star','text-link'):'')+
      '<div data-nimbo-output class="nimbo-answer" aria-live="polite"></div>'+
      (tutor?'<div class="nimbo-chat" aria-live="polite">'+conversation.map(item=>'<p><strong>'+
        (item.role==='user'?'Você':'Aprovinho')+'</strong> '+esc(item.text)+'</p>').join('')+'</div>'+
        '<form class="profile-form" data-form="nimbo-ask"><p class="form-error" role="alert" hidden></p>'+
        '<label>Sua dúvida<textarea name="question" rows="2" minlength="4" maxlength="1500" required placeholder="Qual assunto preciso revisar?"></textarea></label>'+
        '<label class="check-chip"><input name="personalize" type="checkbox"> Usar meu desempenho resumido</label>'+
        '<small>A pergunta e o contexto selecionado vão ao provedor do tutor.</small><button class="btn primary" type="submit">Perguntar</button></form>':
        '<small>Ative um provedor de IA no servidor para conversar com o tutor.</small>')+
      '<form class="nimbo-inline-form" data-form="nimbo-frequency"><p class="form-error" role="alert" hidden></p>'+
      select('frequency','Sugestões espontâneas',[['balanced','Contextuais'],['rare','Raras'],['on-demand','Só quando eu pedir']],state.mascot?.frequency??'balanced')+
      '<button class="btn secondary" type="submit">Salvar</button></form></div></section>':
      suggestion?'<div class="nimbo-nudge" role="status"><p>'+esc(suggestion)+'</p>'+
        button('nimbo-dismiss','Dispensar',null,'text-link')+'</div>':'')+
      '<button type="button" data-action="nimbo-toggle" class="nimbo-launch" aria-expanded="'+opened+'" aria-label="'+(opened?'Minimizar Aprovinho':'Abrir guia do Aprovinho')+
      '"'+(opened?' aria-controls="nimbo-panel"':'')+'>'+aprovinho(face)+'</button>';
  }
  function nudge(kind,priority=false) {
    if (opened || shell.hidden || state.mascot?.muted || state.mascot?.frequency==='on-demand') return;
    const frequency=state.mascot?.frequency ?? 'balanced';
    const now=Date.now();
    const gap=frequency==='rare'?480000:120000;
    const global=recent.get('last')??0;
    if ((!priority && now-global<gap) || (priority && now-global<20000) || now-(recent.get(kind)??0)<gap) return;
    if (!lines[kind]) return;
    recent.set('last',now);
    recent.set(kind,now);
    face=kind;
    suggestion=lines[kind][slot++%lines[kind].length];
    clearTimeout(waiting);
    waiting=setTimeout(()=>{hideMessage();if(!opened)draw();},9500);
    draw();
  }
  async function toggle(open) {
    opened=open;
    hideMessage();
    const version=++panelRequest;
    draw();
    if (!open) {shell.querySelector('.nimbo-launch')?.focus();return;}
    shell.querySelector('select')?.focus();
    try {
      const [info,plan]=await Promise.all([api('/tutor'),api('/study-guide')]);
      if (version!==panelRequest || !opened) return;
      tutor=info.configured;data=plan;draw();
      shell.querySelector('select')?.focus();
    } catch (e) {toast(e.message);}
  }
  document.addEventListener('keydown',event=>{
    if (event.key==='Escape' && opened && shell.contains(document.activeElement)) void toggle(false);
  });
  document.addEventListener('aprovados:battle-finished',event=>{
    if (event.detail==='Vitória') nudge('win',true);
    if (event.detail==='Derrota') nudge('lose',true);
  });
  document.addEventListener('aprovados:mission-claimed',()=>nudge('mission',true));
  function syncProfile() {
    const id=state.user?.id;
    if (profileId===id) return;
    profileId=id;
    conversation=[];
    data=undefined;
    state.mascot=null;
    recent.clear();
    hideMessage();
    ++panelRequest;
  }
  const actions={
    'nimbo-toggle':()=>toggle(!opened),
    'nimbo-close':()=>toggle(false),
    'nimbo-dismiss'(){hideMessage();draw();shell.querySelector('.nimbo-launch')?.focus();},
    async 'nimbo-hint'() {
      const question=currentQuestion();
      if (!question || getRoute().path!=='treino') return;
      const response=await api('/study-guide/hint/'+question.id);
      const output=shell.querySelector('[data-nimbo-output]');
      if (output && currentQuestion()?.id===question.id) output.textContent=response.topic+' · '+response.strategy;
    },
    async 'nimbo-question-hint'() {
      if (!opened) await toggle(true);
      await actions['nimbo-hint']();
    }
  };
  const forms={
    async 'nimbo-plan'(form) {
      data=await api('/study-guide?'+new URLSearchParams({minutes:form.minutes}));
      if (opened) draw();
    },
    async 'nimbo-frequency'(form) {
      if (!await ensureSession()) return;
      syncProfile();
      const owner=profileId;
      const mascot=state.mascot ?? await api('/mascot');
      if (owner!==state.user?.id) return;
      await api('/mascot/preferences','PUT',{muted:mascot.muted,frequency:form.frequency});
      if (owner!==state.user?.id) return;
      state.mascot={...mascot,frequency:form.frequency};
      toast('Frequência de sugestões atualizada.');
      if (opened) draw();
    },
    async 'nimbo-ask'(form) {
      if (!await ensureSession()) return;
      syncProfile();
      const owner=profileId;
      const history=conversation.slice(-6).map(({role,text})=>({role,text:text.slice(0,1800)}));
      const question=getRoute().path==='treino' && state.result?currentQuestion():null;
      const response=await api('/tutor/ask','POST',{question:form.question,subject:question?.subject??'',questionId:question?.id,
        personalize:form.personalize==='on',history});
      if (owner!==state.user?.id) return;
      conversation.push({role:'user',text:form.question},{role:'assistant',text:response.answer});
      if (conversation.length>16) conversation=conversation.slice(-16);
      if (opened) {
        draw();
        const result=shell.querySelector('[data-nimbo-output]');
        for (const item of response.references) {
          const source=document.createElement('a');
          source.href=item.url;
          source.textContent=item.label+' · '+item.reference;
          source.className='text-link';
          source.target='_blank';source.rel='noopener noreferrer';result.append(source);
        }
        shell.querySelector('textarea')?.focus();
      }
    }
  };
  function visit(path) {
    syncProfile();
    if (currentPath!==path) {
      currentPath=path;
      opened=false;
      ++panelRequest;
      hideMessage();
    }
    draw();
    const owner=profileId;
    if (!state.mascot) void api('/mascot').then(result=>{
      if (owner!==state.user?.id) return;
      state.mascot=result;
      if (getRoute().path===path && path==='inicio') nudge(result.mood??'hello');
    }).catch(()=>{});
    if (path==='inicio' && state.mascot) nudge(state.mascot.mood??'hello');
    if (path==='treino') nudge('start');
  }
  function answered(result) {
    const history=state.dashboard?.history?.slice(0,5)??[];
    const unique=new Set(history.map(item=>item.question_id));
    nudge(result.correct?(unique.size===5&&history.every(item=>item.correct)?'streak':'correct'):'wrong');
  }
  return {actions,forms,visit,answered,nudge};
}
