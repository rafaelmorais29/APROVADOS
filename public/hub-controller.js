import { activity,companion,mascot,privacyView,publicProfile,roomList,roomView } from './social-hub.js';
import { eventView,eventsView,groupDetail,seasonView } from './social-events.js';
import { button,empty,esc,heading,state } from './views.js';

export const hubSections={notificacoes:'perfil',atividades:'perfil',privacidade:'perfil',jogador:'comunidade',mascote:'perfil',
  salas:'jogar',sala:'jogar','desafios-amigos':'comunidade',desafio:'comunidade',grupo:'comunidade',temporadas:'ranking'};
const categories=['friend','match','group','challenge','achievement','comment','reaction','league','season'];
const routeId=path=>path.split('/')[1] ?? '';
export const hubPrivate=section=>['atividades','notificacoes','privacidade','desafio','grupo','sala'].includes(section);

export function bindHub({api,go,render,ensureSession,getRoute,toast,showDialog,closeDialog}) {
  let interval;
  let focusClock;
  let lobby;
  let pending=false;
  let lastPresence=0;
  const stop=()=>{clearInterval(interval);clearInterval(focusClock);};
  async function presence() {
    if (!state.user || document.visibilityState==='hidden' || Date.now()-lastPresence<35000) return;
    lastPresence=Date.now();
    try { await api('/social/presence','POST'); } catch {}
  }
  setInterval(presence,45000);
  document.addEventListener('visibilitychange',presence);
  function start() {
    void presence();
    const path=getRoute().path;
    const focus=document.querySelector('[data-group-focus-clock]');
    if(path.startsWith('grupo/')&&focus) {
      const end=Number(focus.dataset.groupFocusClock);
      const offset=Date.now()-Number(focus.dataset.serverNow);
      const tick=()=>{
        const remaining=Math.max(0,Math.ceil((end-Date.now()+offset)/1000));
        focus.textContent=remaining?Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0'):'Encerrada';
      };
      tick();
      focusClock=setInterval(tick,1000);
      interval=setInterval(async()=>{
        try {
          const {focus:room}=await api('/groups/'+encodeURIComponent(routeId(path))+'/focus');
          if(getRoute().path!==path||!room) return;
          const count=document.querySelector('[data-group-focus-count]');
          if(count) count.textContent=room.participants;
        } catch {}
      },8000);
      return;
    }
    if (!path.startsWith('sala/') || !lobby?.member || lobby.room.battle) return;
    const code=routeId(path);
    interval=setInterval(async ()=>{
      if (pending || getRoute().path!==path) return;
      pending=true;
      try {
        const result=await api('/rooms/'+encodeURIComponent(code));
        if (getRoute().path!==path) return;
        if (result.room.battle) go('duelo/'+result.room.battle);
        else if (result.members.length!==lobby.members.length || result.host!==lobby.host) await render();
      } catch {}
      finally {pending=false;}
    },1800);
  }
  const actions={
    'group-focus-refresh':()=>render(),
    async 'group-focus-join'(target) {
      await api('/groups/'+target.dataset.value+'/focus/'+target.dataset.id+'/join','POST');
      await render();
    },
    'share-result'(target) {
      showDialog('Compartilhar resultado','<form data-form="share-result"><p class="form-error" role="alert" hidden></p>'+
        '<input type="hidden" name="id" value="'+esc(target.dataset.id)+'"><input type="hidden" name="type" value="'+esc(target.dataset.type)+'">'+
        '<label>Visibilidade<select name="audience"><option value="friends">Apenas amigos</option><option value="private">Só eu</option>'+
        '<option value="public">Comunidade</option></select></label><button class="btn primary">Publicar resultado</button></form>');
    },
    async 'hub-enter'() { if (await ensureSession()) await render(); },
    async 'activity-read'(target) {
      await api('/notifications/read','PUT',target.dataset.id==='all'?{all:true}:{id:target.dataset.id});
      await render();
    },
    async 'mascot-buy'(target) {
      if (!await ensureSession()) return;
      await api('/mascot/shop/'+target.dataset.id,'POST');
      toast('Novo item no inventário do Aprovinho.');
      await render();
    },
    async 'mascot-equip'(target) {
      if (!await ensureSession()) return;
      await api('/mascot/equip/'+target.dataset.slot,'PUT',{item:target.dataset.id});
      toast('Personalização atualizada.');
      await render();
    },
    async 'mascot-mute'(target) {
      await api('/mascot/preferences','PUT',{muted:target.dataset.value==='1'});
      await render();
    },
    async 'room-copy'(target) {
      const url=new URL(location.pathname+'#/sala/'+target.dataset.id,location.origin).href;
      try {
        await navigator.clipboard.writeText(url);
        toast('Link da sala copiado.');
      } catch {
        showDialog('Link da sala','<label>Copie o link<input readonly value="'+esc(url)+'"></label>');
      }
    },
    async 'room-join'(target) {
      if (!await ensureSession()) return;
      await api('/rooms/'+target.dataset.id+'/join','POST');
      await render();
    },
    async 'room-start'(target) {
      const result=await api('/rooms/'+target.dataset.id+'/start','POST');
      go('duelo/'+result.id);
    },
    async 'room-leave'(target) {
      await api('/rooms/'+target.dataset.id,'DELETE');
      go('salas');
    },
    async 'event-answer'(target) {
      await api('/events/'+target.dataset.id,'PUT',{accept:target.dataset.value==='1'});
      await render();
    },
    async 'event-play'(target) {
      const {id}=await api('/events/'+target.dataset.id+'/play','POST');
      go('sessao/'+id);
    },
    async 'group-join-detail'(target) {
      if (!await ensureSession()) return;
      const response=await api('/groups/'+target.dataset.id,'PUT',{joined:target.dataset.value!=='remove'});
      if (response.pending) toast('Solicitação enviada.');
      await render();
    },
    async 'group-member-action'(target) {
      await api('/groups/'+target.dataset.group+'/members/'+target.dataset.id,'PUT',{action:target.dataset.value});
      await render();
    },
    'group-report'(target) {
      showDialog('Denunciar mensagem','<form data-form="group-report"><p class="form-error" role="alert" hidden></p>'+
        '<input type="hidden" name="id" value="'+esc(target.dataset.value)+'"><input type="hidden" name="message" value="'+esc(target.dataset.id)+
        '"><label>Motivo<textarea name="reason" required minlength="8" maxlength="500"></textarea></label><button class="btn primary">Enviar denúncia</button></form>');
    },
    'group-remove-message'(target) {
      showDialog('Remover mensagem?','<p>A mensagem será removida da discussão.</p><form data-form="group-remove-message">'+
        '<p class="form-error" role="alert" hidden></p><input type="hidden" name="id" value="'+esc(target.dataset.value)+
        '"><input type="hidden" name="message" value="'+esc(target.dataset.id)+'"><button class="btn destructive">Remover</button></form>');
    }
  };
  const forms={
    async 'group-focus'(body) {await api('/groups/'+body.id+'/focus','POST',body);await render();},
    async 'group-goal'(body) {await api('/groups/'+body.id+'/goal','PATCH',body);await render();},
    async 'share-result'(body) {
      await api('/social/share','POST',body);
      closeDialog();
      toast('Resultado compartilhado conforme a visibilidade escolhida.');
      go('feed');
    },
    async privacy(body) {
      await api('/social/privacy','PUT',{...body,ranking:body.ranking==='on',autoShare:body.autoShare==='on'});
      toast('Privacidade atualizada.');
      await render();
    },
    async 'notification-prefs'(body) {
      const old=await api('/social/privacy');
      await api('/social/privacy','PUT',{...old,notificationOff:categories.filter(key=>body[key]!=='on')});
      toast('Preferências atualizadas.');
      await render();
    },
    async 'room-create'(body) {
      if (!await ensureSession()) return;
      const response=await api('/rooms','POST',body);
      go('sala/'+response.code);
    },
    'room-code'(body) {
      if (!/^[a-f0-9]{10}$/i.test(body.code)) throw new Error('Informe um código de sala válido.');
      go('sala/'+body.code.toLowerCase());
    },
    async 'room-invite'(body) {
      await api('/rooms/'+body.code+'/invite','POST',{target:body.target});
      toast('Convite enviado.');
    },
    async 'event-create'(body,values) {
      if (!await ensureSession()) return;
      const end=new Date(body.endsAt);
      if (!Number.isFinite(end.getTime())) throw new Error('Informe um prazo válido.');
      const result=await api('/events','POST',{...body,endsAt:end.toISOString(),players:values.getAll('players'),
        share:body.share==='on',medal:body.medal==='on'});
      go('desafio/'+result.id);
    },
    async 'event-code'(body) {
      if(!await ensureSession()) return;
      const {id}=await api('/events/join','POST',body);
      go('desafio/'+id);
    },
    async 'group-message'(body) {
      await api('/groups/'+body.id+'/messages','POST',{content:body.content});
      await render();
    },
    async 'group-invite'(body) {
      await api('/groups/'+body.id+'/invite','POST',{target:body.target});
      toast('Convite enviado.');
    },
    async 'group-report'(body) {
      await api('/groups/'+body.id+'/messages/'+body.message+'/report','POST',{reason:body.reason});
      closeDialog();
      toast('Denúncia enviada.');
    },
    async 'group-remove-message'(body) {
      await api('/groups/'+body.id+'/messages/'+body.message,'DELETE');
      closeDialog();
      await render();
    }
  };
  async function view(section,path,params) {
    const id=encodeURIComponent(routeId(path));
    if (section==='mascote') {
      state.mascot=await api('/mascot');
      return mascot(state.mascot);
    }
    if (section==='salas') return roomList(state.user ? await api('/rooms') : {rooms:[]});
    if (section==='jogador') return publicProfile(await api('/social/profiles/'+id+'?'+params));
    if (!state.user) return heading('APROVADOS','Abra uma sessão para continuar.')+
      '<section class="panel">'+empty('lock','Acesse sua arena','Entre para usar esta atividade.',
        button('hub-enter',state.demoEnabled?'Entrar em demonstração':'Entrar','user'))+'</section>';
    if (section==='privacidade') return privacyView(await api('/social/privacy'));
    if (section==='atividades' || section==='notificacoes') {
      const [data,privacy]=await Promise.all([api('/notifications?'+params),api('/social/privacy')]);
      return activity(data,privacy);
    }
    if (section==='sala') {
      lobby=await api('/rooms/'+id);
      return roomView(lobby);
    }
    if (section==='grupo') return groupDetail(await api('/groups/'+id+'?'+params));
    if (section==='desafio') return eventView(await api('/events/'+id));
    if (section==='temporadas') return seasonView(await api('/seasons'));
    const group=params.get('group');
    const [events,data]=await Promise.all([api('/events'),group ? api('/groups/'+encodeURIComponent(group)) : null]);
    return eventsView({...events,code:params.get('codigo')??''},data);
  }
  return {actions,forms,view,stop,start,companion};
}
