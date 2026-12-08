import { options, shell, state } from './views.js';
import { activityPicker, assessment, journey, mistakes, notices, sources, studyCards } from './expansion.js';
import { bindBattle } from './battle.js';
import { bindSocial, socialSections } from './social-controller.js';
import { bindArena } from './arena.js';
import { bindLearning,learningRoutes } from './learning-controller.js';
import { bindHub,hubPrivate,hubSections } from './hub-controller.js';
import { bindAdventure,isAdventureMode } from './adventure-map.js';
import { createStudyNotes } from './study-notes.js';

const lobby = {banca:'board',simulados:'exam',sobrevivencia:'survival'};
const activations = {banca:'jogar',simulados:'jogar',sobrevivencia:'jogar',sessao:'jogar',
  raiox:'concursos',caminho:'perfil',caderno:'perfil',fontes:'concursos',batalha:'jogar',duelo:'jogar',arena:'jogar',...socialSections,...hubSections,...learningRoutes};
const isPrivate = value => hubPrivate(value) || ['sessao','raiox','caminho','caderno','duelo','usuarios','moderacao'].includes(value);
const topicsToText = items => items.map(item => [item.subject,item.topic,item.subtopic].filter(Boolean).join(' | ')).join('\n');

async function readPdf(file) {
  if (!(file instanceof File) || !file.size) return '';
  if (file.size > 5_242_880) throw new Error('O PDF pode ter no máximo 5 MB.');
  const data = new Uint8Array(await file.arrayBuffer());
  const segments = [];
  for (let index = 0; index < data.length; index += 32768) segments.push(String.fromCharCode(...data.subarray(index,index+32768)));
  return btoa(segments.join(''));
}

export function bindExpansion({api,go,getRoute,render,ensureSession,currentQuestion,toast,element,showDialog,closeDialog}) {
  const battle = bindBattle({api,go,getRoute,ensureSession,toast,element,showDialog,closeDialog,render});
  const social = bindSocial({api,go,render,ensureSession,toast,showDialog,closeDialog});
  const arena = bindArena({api,go,render,ensureSession,toast});
  const hub = bindHub({api,go,render,ensureSession,getRoute,toast,showDialog,closeDialog});
  const learning=bindLearning({api,go,ensureSession,render,toast});
  const adventure=bindAdventure({api,go,ensureSession});
  const notes=createStudyNotes({
    storage:{getItem:key=>sessionStorage.getItem(key),setItem:(key,value)=>sessionStorage.setItem(key,value)},
    save:({owner,id,note})=>api('/studies/notes/'+encodeURIComponent(id),'PUT',{owner,note},
      {keepalive:true,signal:AbortSignal.timeout(5000)}),
    changed:({owner,id},message)=>{
      const status=element.querySelector('[data-note-status]');
      if(status&&state.user?.id===owner&&currentQuestion()?.id===id) status.textContent=message;
    }
  });
  const flushNotes=()=>notes.flush(state.user?.id);
  function restoreNotes(questions) {
    const owner=state.user?.id;
    if(!owner) return;
    for(const question of questions) question.note=notes.draft(owner,question.id)??question.note;
    void flushNotes();
  }
  window.addEventListener('pagehide',()=>void flushNotes());
  let interval;
  let submitting = false;
  const stop = () => { clearInterval(interval); battle.stop(); hub.stop(); adventure.stop(); };
  function pageReady(section) {
    hub.start();
    if(section==='caminho') {
      adventure.mount(element.querySelector('[data-adventure]'));
      if(getRoute().params.get('editar')==='1') requestAnimationFrame(()=>{
        element.querySelector('#journey-goal input[name="title"]')?.focus();
      });
    }
    if (['sessao','batalha','duelo'].includes(section)) start();
  }
  function start() {
    if (battle.on(getRoute().path.split('/')[0])) { battle.start(); return; }
    clearInterval(interval);
    const clock = element.querySelector('[data-clock]');
    if (!clock) return;
    const tick = () => {
      const remaining=Math.max(0,state.assessment.dueAt-Date.now());
      const seconds = Math.ceil(remaining / 1000);
      clock.textContent = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2,'0');
      const track=element.querySelector('[data-arena-study-clock]');
      if (track) {track.value=remaining;track.classList.toggle('urgent',seconds<=10);}
      if (!seconds) {
        stop();
        element.querySelectorAll('[data-form="assessment-answer"] button[type="submit"],[data-action="skip-assessment"]')
          .forEach(button => { button.disabled = true; });
      }
    };
    tick();
    interval = setInterval(tick,500);
  }
  async function update(action, selection) {
    if (submitting) return;
    const run = state.assessment;
    submitting = true;
    try {
      const result = await api('/assessments/' + run.id + '/' + action,'POST',{selection,index:run.index});
      if (getRoute().path !== 'sessao/' + run.id) return;
      state.assessment = result;
      if (result.finished) {
        const [session,dashboard] = await Promise.all([api('/session'),api('/dashboard')]);
        if (getRoute().path !== 'sessao/' + run.id) return;
        state.user = session.user;
        state.dashboard = dashboard;
      }
      element.innerHTML = shell('estudar',assessment(result));
      element.querySelector('[data-arena-focus]')?.focus({preventScroll:true});
      if (element.querySelector('[data-arena-study]')) {
        const effect=result.feedback?(result.feedback.correct?'right':'wrong'):
          result.finished?(result.expired?'timeout':result.result.correct===result.total?'win':'score'):'click';
        document.dispatchEvent(new CustomEvent('aprovados:study-cue',{detail:effect}));
      }
      start();
    } finally { submitting = false; }
  }
  const actions = {
    ...learning.actions,
    ...hub.actions,
    ...battle.actions,
    ...social.actions,
    ...arena.actions,
    'finish-assessment': () => update('finish',null),
    async 'exam-submit'() {closeDialog();await update('finish',null);},
    'skip-assessment': () => update('answer',null),
    async 'review-topic'(target) {
      await api('/studies/review','PUT',{subject:target.dataset.subject,topic:target.dataset.topic});
      toast('Revisão registrada.');
      await render();
    }
  };
  const forms = {
    ...learning.forms,
    ...hub.forms,
    ...battle.forms,
    ...social.forms,
    ...arena.forms,
    async 'start-assessment'(body) {
      if (!await ensureSession()) return;
      const distribution=body.distribution?.trim()?body.distribution.trim().split(/\r?\n/).map(row=>{
        const [topic,count]=row.split('|').map(value=>value.trim());return {topic,count:Number(count)};
      }):null;
      const result=await api('/assessments','POST',{...body,navigator:body.mode==='exam',distribution,penalty:body.penalty==='on'});
      go('sessao/' + result.id);
    },
    'assessment-answer': body => update('answer',Number(body.selection)),
    async 'exam-draft'(body) {
      if(submitting) return;
      const run=state.assessment;
      submitting=true;
      try {
        const result=await api('/assessments/'+run.id+'/draft','PUT',{index:run.index,selection:body.selection===''||body.selection==null?null:Number(body.selection),
          marked:body.marked==='on',next:body.next==='review'||body.next==null?run.index:Number(body.next)});
        if(getRoute().path!=='sessao/'+run.id) return;
        state.assessment=result;
        element.innerHTML=shell('estudar',assessment(result));
        start();
        if(body.next==='review' && !result.finished) {
          const registered=result.drafts.filter(row=>row.selection!==null).length;
          const marked=result.drafts.filter(row=>row.marked).map(row=>row.item+1);
          showDialog('Entregar simulado?','<p>'+registered+' respondidas · '+(result.total-registered)+' em branco.</p>'+
            (marked.length?'<p>Marcadas para revisão · '+marked.join(', ')+'.</p>':'')+
            '<div class="pill-row"><button type="button" class="btn secondary" data-action="close-dialog">Revisar mais</button>'+
            '<button type="button" class="btn primary" data-action="exam-submit">Confirmar entrega</button></div>');
        } else element.querySelector('[data-arena-focus]')?.focus({preventScroll:true});
      } finally {submitting=false;}
    },
    async note(body) {
      await api('/studies/notes/'+encodeURIComponent(body.id),'PUT',{note:body.note});
      toast('Observações salvas.');
      await render();
    },
    async 'notice-preview'(body) {
      if (!await ensureSession()) return;
      const pdf = await readPdf(body.file);
      const template = body.template && !pdf && !body.text.trim();
      const result = template ? await api('/studies/notices/template?' + new URLSearchParams({contest:body.template})) :
        await api('/studies/notices/preview','POST',{pdf,text:body.text});
      const form = document.querySelector('[data-form="notice-save"]');
      if (!form) return;
      form.elements.origin.value = result.origin;
      form.elements.hash.value = result.hash ?? '';
      if (body.template) form.elements.contest.value = body.template;
      if (result.title) form.elements.title.value = result.title;
      for(const [key,value] of Object.entries(result.metadata??{})) if(value&&form.elements[key]&&!form.elements[key].value) form.elements[key].value=value;
      if (result.items.length) {
        form.elements.syllabus.value = topicsToText(result.items);
        toast('Confira o conteúdo antes de salvar.');
      } else {
        document.querySelector('[data-form="notice-preview"]').elements.text.value = result.excerpt;
        toast('Revise o trecho extraído e organize as linhas de conteúdo.');
      }
    },
    async 'notice-save'(body) {
      if (!await ensureSession()) return;
      const result = await api('/studies/notices' + (body.id ? '/' + body.id : ''),body.id ? 'PUT' : 'POST',body);
      toast('Edital salvo. O mapa foi atualizado.');
      go('raiox/' + result.id);
    },
    async goal(body,values) {
      const mode=getRoute().params.get('modo');
      if (!await ensureSession()) return;
      const result = await api('/studies/goals' + (body.id ? '/' + body.id : ''),body.id ? 'PUT' : 'POST',
        {...body,known:values.getAll('known'),primary:body.primary==='on',examTaken:body.examTaken==='on'});
      toast('Objetivo salvo.');
      go('caminho/' + result.id + (['mapa','painel'].includes(mode)?'?modo='+mode:''));
    },
    'review-filters'(body) {
      go('caderno?' + new URLSearchParams(Object.entries(body).filter(([,value]) => value)));
    },
    async 'pdf-import'(body) {
      const pdf = await readPdf(body.file);
      const parsed = await api('/admin/content/preview-pdf','POST',{pdf,key:body.key,authorized:body.authorized === 'on'});
      if (!parsed.items.length) throw new Error('Nenhum item com alternativas e gabarito correspondente foi reconhecido.');
      const area = document.querySelector('[data-form="import-questions"] textarea');
      if (!area) return;
      area.value = JSON.stringify(parsed.items.map(({number,...item}) => ({
        ...item,subject:body.subject,topic:body.topic,board:body.board,source:body.source,sourceUrl:body.sourceUrl,
        license:body.license,difficulty:'Média',kind:'multiple',origin:'official',explanation:''
      })),null,2);
      area.focus();
      toast('Revise a extração e complete os comentários antes de importar.');
    }
  };
  document.addEventListener('input',event => {
    if (!event.target.matches('[data-question-note]')) return;
    const question = currentQuestion();
    const owner=state.user?.id;
    if (!question||!owner) return;
    const {value} = event.target;
    question.note = value;
    notes.stage(owner,question.id,value);
  });
  document.addEventListener('focusout',event=>{
    if(event.target.matches('[data-question-note]')) void flushNotes();
  });
  window.addEventListener('online',()=>void flushNotes());
  function change(target) {
    if (target.form?.dataset.form==='event-create' && target.name==='format') {
      target.form.querySelector('[data-event-workbook]').hidden=target.value!=='workbook';
    }
    learning.change(target);
    social.change(target);
    if (target.name === 'board' && target.form?.dataset.form === 'start-assessment' && getRoute().path === 'banca') {
      go('banca?board=' + encodeURIComponent(target.value));
    }
    if (target.name === 'contest' && target.form?.dataset.form === 'start-assessment') {
      target.form.elements.position.innerHTML = options(state.catalog.contests.find(item => item.id === target.value)?.positions ?? [],'','Todos os cargos');
    }
    if (target.name === 'notice-version') go(getRoute().path + '?version=' + encodeURIComponent(target.value));
  }
  async function view(section,path,params) {
    const id = path.split('/')[1];
    if (Object.hasOwn(learningRoutes,section)) return learning.view(section,path,params);
    if (Object.hasOwn(hubSections,section)) return hub.view(section,path,params);
    if (section === 'arena') return arena.view(id);
    if (Object.hasOwn(socialSections,section)) return social.view(section,params);
    if (battle.on(section)) return battle.view(section,path);
    if (Object.hasOwn(lobby,section)) {
      const board = params.get('board') ?? (section === 'banca' ? 'Cebraspe' : '');
      const data = state.user ? await api('/assessments?' + new URLSearchParams({mode:lobby[section],board})) :
        {attempts:[],leaderboard:[],stats:{count:0,hits:0,meanMs:0,topics:[]}};
      return activityPicker(section,data,board);
    }
    if (section === 'sessao') {
      state.assessment = await api('/assessments/' + encodeURIComponent(id));
      return assessment(state.assessment);
    }
    if (section === 'raiox') {
      const data = state.user ? await api('/studies/notices') : {notices:[]};
      const detail = id && state.user ? await api('/studies/notices/' + encodeURIComponent(id) + '?' + params) : null;
      return notices(data,detail);
    }
    if (section === 'caminho') {
      const map=isAdventureMode(params,state.settings);
      const data=map ? await api('/adventure'+(id?'?goal='+encodeURIComponent(id):'')) :
        state.user ? await api('/studies/goals') : {goals:[],notices:[]};
      return journey(map?{goals:[],notices:[]}:data,id,params,map?data:null);
    }
    if (section === 'caderno') {
      const data=state.user?await api('/studies/review'):{items:[]};
      const detail=id&&state.user?{...await api('/studies/review/'+encodeURIComponent(id)),row:data.items.find(item=>item.id===id)}:null;
      return mistakes(data,Object.fromEntries(params),detail);
    }
    return sources(await api('/content/references'));
  }
  return {activations,isPrivate,stop,pageReady,actions,forms,homeCards:studyCards,view,change,flushNotes,restoreNotes,groups:social.groups,companion:hub.companion,
    spotlight:learning.spotlight,gameSpotlight:learning.gameSpotlight};
}
