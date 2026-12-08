import { icon } from './icons.js';
import { badge,button,esc,link,num,select,shell,state } from './views.js';
import { modes } from './social-hub.js';
import { animateWheel,arenaBanner,battleScreen,standings } from './arena-presentation.js';
import { arenaAudio } from './arena-audio.js';

const lobbyPath='batalha';
const routes=['batalha','duelo'];
function lobby(data) {
  return arenaBanner('Entre na disputa','Gire a roleta e dispute cada rodada contra amigos, outros estudantes ou a IA.',
    link('treino-ia','Treinar contra IA','zap','arena-button')+link('salas','Salas privadas','users','arena-text-button')+
    link('arena','Torneios e convites','trophy','arena-text-button'))+
    '<div class="home-columns"><section class="panel simple-block"><h2>'+(data.waiting?'Buscando adversário':'Jogar multiplayer')+
    '</h2><p>Acertos mais rápidos podem render pontos extras.</p>'+
    (data.waiting?'<div class="battle-status" role="status">'+badge('users','violet')+' Buscando um jogador compatível</div>'+
      button('leave-battle','Sair da fila','close','btn secondary'):
      '<form data-form="battle-queue" class="profile-form"><p class="form-error" role="alert" hidden></p>'+
      select('mode','Modo',modes)+select('subject','Disciplina',state.catalog.subjects,'','Banco completo')+
      '<button class="btn primary" type="submit">'+icon('swords',18)+' Buscar partida</button></form>')+
    '</section><aside class="panel simple-block"><h2>Histórico de batalhas</h2>'+
    (data.history.length?'<div class="line-list">'+data.history.map(item=>'<div><strong>'+esc(item.rival)+'</strong><p>'+
      num(item.own_score)+' pontos · '+(item.place ?? '—')+'º · '+item.player_count+' jogadores</p>'+
      link('duelo/'+item.id,'Ver resultado')+'</div>').join('')+'</div>':'<p>Partidas concluídas aparecem aqui.</p>')+'</aside></div>';
}
const visibleStage={ready:0,spinning:1,answer:2,reveal:3,finished:4};
const position=data=>data.round*5+visibleStage[data.phase];
export function bindBattle({api,go,getRoute,ensureSession,element,toast,showDialog,closeDialog,render}) {
  const audio=arenaAudio();
  const setMotion=()=>document.documentElement.classList.toggle('arena-reduced-motion',!audio.settings.motion);
  setMotion();
  let status;
  let connection;
  let timer;
  let clock;
  let reconnect;
  let tickPhase;
  let offset=0;
  let busy=false;
  let requestVersion=0;
  const on=section=>routes.includes(section);
  const currentPath=()=>getRoute().path;
  const inMatch=()=>currentPath().split('/')[0]==='duelo';
  const inArena=()=>inMatch() || Boolean(element.querySelector('[data-arena-study]'));
  const routeFor=()=>'/battles/'+encodeURIComponent(currentPath().split('/')[1]);
  const duel=data=>battleScreen(data,data.bot?'Treino contra '+data.bot.name:modes.find(([id])=>id===data.mode)?.[1]??'Batalha',
    audio.settings.mascot && !state.mascot?.muted);
  document.addEventListener('pointerdown',()=>{if(inArena()) audio.unlock();},{capture:true});
  document.addEventListener('keydown',()=>{if(inArena()) audio.unlock();},{capture:true});
  document.addEventListener('aprovados:study-cue',event=>audio.cue(event.detail));
  document.addEventListener('change',event=>{
    if (inMatch() && event.target.matches('[data-form="battle-answer"] input[name="selection"]')) audio.cue('click');
  });
  function disconnect() {
    ++requestVersion;
    clearInterval(timer);
    clearInterval(clock);
    clearTimeout(reconnect);
    clearTimeout(tickPhase);
    if (connection) connection.close();
    connection=null;
  }
  function stop() {
    disconnect();
    audio.pause();
  }
  async function view(section,path) {
    if (section===lobbyPath) {
      const data=state.user ? await api('/battles') : {waiting:false,history:[]};
      if (currentPath()!==path) return '';
      status=data;
      if (data.id) go('duelo/'+data.id);
      return lobby(data);
    }
    const data=await api('/battles/'+encodeURIComponent(path.split('/')[1]));
    if (currentPath()!==path) return '';
    status=data;
    offset=Date.now()-data.serverNow;
    if (!state.mascot) state.mascot=await api('/mascot');
    return duel(data);
  }
  function updateClock() {
    if (!status?.deadline || status.finished) return;
    const remaining=Math.max(0,status.deadline-Date.now()+offset);
    const seconds=Math.ceil(remaining/1000);
    const target=element.querySelector('[data-battle-clock]');
    if (target && target.textContent!==seconds+' s') target.textContent=seconds+' s';
    const bar=element.querySelector('[data-arena-clock]');
    if (bar) {
      bar.value=remaining;
      bar.classList.toggle('urgent',seconds<=4 && status.phase==='answer');
    }
    const caption=element.querySelector('[data-arena-spin-copy]');
    if (caption && remaining<=320 && !caption.classList.contains('is-selected')) {
      caption.textContent=status.category;
      caption.classList.add('is-selected');
      element.querySelector('.arena-pointer')?.classList.add('is-landing');
    }
  }
  function schedulePhase() {
    clearTimeout(tickPhase);
    if (!status?.finished && status?.deadline) {
      const remaining=status.deadline-Date.now()+offset;
      if (remaining>=0) tickPhase=setTimeout(reload,Math.max(70,remaining+65));
    }
  }
  function updateConnection() {
    const target=element.querySelector('[data-arena-connection]');
    if (!target) return;
    const live=connection?.readyState===WebSocket.OPEN;
    const label=live?'Conexão ao vivo':navigator.onLine?'Sincronizando pela rede…':'Reconectando…';
    if (target.textContent!==label) target.textContent=label;
    target.classList.toggle('is-live',live);
  }
  function renderMatch(focus=false,previous=null) {
    const active=element.querySelector('[data-form="battle-answer"] input:checked')?.value;
    element.innerHTML=shell('jogar',duel(status));
    if (active!=null && previous?.id===status.id && previous.round===status.round && previous.phase===status.phase) {
      const input=element.querySelectorAll('[data-form="battle-answer"] input[name="selection"]')[Number(active)];
      if(input) input.checked=true;
    }
    if (focus) element.querySelector('[data-arena-focus]')?.focus({preventScroll:true});
    animateWheel(element,status,Date.now()-offset);
    updateClock();
    updateConnection();
  }
  function applyMatch(result) {
    if (currentPath()!=='duelo/'+result.id || status?.id!==result.id) return;
    if (position(result)<position(status) || result.serverNow<status.serverNow ||
        position(result)===position(status) && status.waiting && !result.waiting) return;
    const previous=status;
    const entered=result.phase!==previous.phase || result.round!==previous.round;
    status=result;
    offset=Date.now()-result.serverNow;
    if (entered || result.waiting!==previous.waiting || result.left!==previous.left) {
      const active=document.activeElement;
      renderMatch(entered && (element.contains(active)||active===document.body),previous);
    } else if (JSON.stringify(result.ranking)!==JSON.stringify(previous.ranking)) {
      const board=element.querySelector('[data-arena-standings]');
      if (board) board.innerHTML=standings(result);
    }
    if (entered) {
      if (result.phase==='spinning') audio.cue('spin');
      if (result.phase==='answer' && previous.phase==='spinning') audio.cue('category');
      if (result.feedback) {
        audio.cue(result.feedback.correct?'right':result.feedback.own===null?'timeout':'wrong');
        if (result.feedback.points) audio.cue('score');
      }
    }
    const board=element.querySelector('[data-arena-standings]');
    if (board && result.score>previous.score) board.classList.add('arena-score-rise');
    if (board && result.ranking[0]?.id!==previous.ranking[0]?.id) board.classList.add('arena-new-lead');
    updateClock();
    updateConnection();
    if (result.deadline!==previous.deadline || entered) schedulePhase();
    if (!previous.finished && result.finished) {
      audio.cue(({Vitória:'win',Derrota:'lose',Empate:'tie'})[result.outcome]);
      if (result.unlocks?.length) audio.cue('unlock');
      disconnect();
      if(result.reward) void api('/session').then(session=>{
        if (session.user?.id!==state.user?.id) return;
        state.user=session.user;
        const xp=element.querySelector('[data-profile-xp]');
        if (xp) xp.textContent=num(session.user.xp)+' XP';
      }).catch(()=>{});
      document.dispatchEvent(new CustomEvent('aprovados:battle-finished',{detail:result.outcome}));
    }
  }
  async function reload() {
    const path=currentPath();
    const section=path.split('/')[0];
    if (busy || !on(section)) return;
    const version=requestVersion;
    busy=true;
    try {
      const result=await api(section===lobbyPath?'/battles':routeFor());
      if (version!==requestVersion || currentPath()!==path) return;
      if (section===lobbyPath) {
        if (result.id) go('duelo/'+result.id);
        else if (status.waiting!==result.waiting) {status=result;element.innerHTML=shell('jogar',lobby(result));}
      } else applyMatch(result);
    } catch (error) {
      if (navigator.onLine && /sessão|conta|não encontrada|indisponível/i.test(error.message)) {
        stop();
        toast(error.message);
      }
    } finally {busy=false;}
  }
  function start() {
    const section=currentPath().split('/')[0];
    disconnect();
    if (!state.user || !on(section) || section===lobbyPath&&!status?.waiting || status?.finished) return;
    timer=setInterval(reload,1250);
    if (section==='duelo') {
      clock=setInterval(updateClock,130);
      animateWheel(element,status,Date.now()-offset);
      updateClock();
      schedulePhase();
    }
    const version=requestVersion;
    function connect() {
      if (version!==requestVersion) return;
      try {
        const url=new URL('/api/battles/socket',location.href);
        url.protocol=url.protocol==='https:'?'wss:':'ws:';
        connection=new WebSocket(url);
        connection.addEventListener('open',updateConnection);
        connection.addEventListener('message',()=>void reload());
        connection.addEventListener('close',()=>{
          if (version!==requestVersion) return;
          updateConnection();
          reconnect=setTimeout(connect,2500);
        });
      } catch {}
    }
    connect();
  }
  const inputCheck=(key,label)=>'<label class="check-chip"><input name="'+key+'" type="checkbox"'+
    (audio.settings[key]?' checked':'')+'> '+label+'</label>';
  return {on,stop,start,view,
    forms:{
      async 'battle-queue'(body) {
        if (!await ensureSession()) return;
        const result=await api('/battles/queue','POST',body);
        go(result.id?'duelo/'+result.id:lobbyPath);
      },
      async 'battle-answer'(body) {
        audio.cue('click');
        const result=await api(routeFor()+'/answer','POST',{round:status.round,selection:Number(body.selection)});
        applyMatch(result);
      },
      async 'arena-settings'(body) {
        audio.save(body);
        setMotion();
        audio.cue('click');
        closeDialog();
        if (inMatch() && status) {
          renderMatch(false,status);
          element.querySelector('[data-action="arena-settings"]')?.focus();
        } else if (inArena()) await render();
      }
    },
    actions:{
      'arena-settings'() {
        showDialog('Áudio e mascote','<form class="arena-settings-form" data-form="arena-settings">'+
          inputCheck('effects','Efeitos sonoros')+inputCheck('music','Música de fundo')+
          '<label>Volume<input name="volume" type="range" min="0" max="100" step="5" value="'+audio.settings.volume+'"></label>'+
          inputCheck('mascot','Mostrar Aprovinho durante as partidas')+inputCheck('motion','Animações')+
          '<button type="submit" class="btn primary">Salvar</button></form>');
      },
      async 'battle-spin'() {
        const result=await api(routeFor()+'/spin','POST',{round:status.round});
        applyMatch(result);
      },
      async 'battle-hint'() {
        const id=status.question?.id;
        if (!status.bot || status.phase!=='answer' || !id) return;
        const hint=await api('/study-guide/hint/'+encodeURIComponent(id));
        const target=element.querySelector('[data-arena-hint]');
        if (!target || status.question?.id!==id) return;
        target.textContent=hint.strategy;
        target.hidden=false;
      },
      'battle-quit'() {
        showDialog('Sair da partida?','<p>Sua saída será registrada como abandono. Os demais jogadores podem continuar.</p>'+
          '<div class="pill-row">'+button('close-dialog','Continuar jogando',null,'btn secondary')+
          button('battle-quit-confirm','Sair da partida','logout','btn destructive')+'</div>');
      },
      async 'battle-quit-confirm'() {
        closeDialog();
        if (inMatch()) applyMatch(await api(routeFor()+'/leave','POST'));
      },
      async 'battle-rematch'() {
        await api('/arena/challenges','POST',{target:status.rematchTarget,subject:status.subject});
        toast('Pedido de revanche enviado.');
      },
      'battle-review'() {
        const review=element.querySelector('[data-arena-review]');
        review?.focus({preventScroll:true});
        review?.scrollIntoView({behavior:'instant',block:'start'});
      },
      async 'leave-battle'() {
        await api('/battles/queue','DELETE');
        go(lobbyPath);
      }
    }
  };
}
