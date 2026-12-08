import { activeNav, button, careerView, community, contests, empty, esc, home, link, performance, play, ranking, shell, state } from './views.js';
import { admin, auth, contestChoices, profile, training } from './forms.js';
import { bindExpansion } from './expansion-controller.js';
import { bindNimbo } from './nimbo-float.js';
import { socialTabs } from './community.js';
import { bindProduct } from './product.js';

const element = document.querySelector('#app');
const dialog = document.querySelector('#dialog');
const toastBox = document.querySelector('#toast');
let renderId = 0;
let toastTimer;
let authLoading;
const authScreens = ['entrar','cadastro','recuperar','nova-senha','confirmar-email'];
const getRoute = () => {
  const [path, query = ''] = location.hash.slice(1).replace(/^\//,'').split('?');
  return { path: path || 'inicio', params: new URLSearchParams(query) };
};
const go = path => {
  const hash = '#/' + path;
  if (location.hash === hash) return render();
  location.hash = hash;
};
const expansion = bindExpansion({api,go,getRoute,render,ensureSession,currentQuestion,toast,element,showDialog,closeDialog:() => dialog.close()});
const nimbo=bindNimbo({api,getRoute,ensureSession,currentQuestion,toast});
const product=bindProduct({api,go,render,ensureSession,toast,showDialog,closeDialog:()=>dialog.close()});

async function api(path, method = 'GET', body = {}, options = {}) {
  let response;
  try {
    response=await fetch('/api' + path, method === 'GET' ? {} : {
      method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), ...options
    });
  } catch {
    throw new Error('Não foi possível conectar ao serviço. Tente novamente.');
  }
  const type=response.headers.get('Content-Type')??'';
  if(!type.includes('application/json')) throw new Error('O serviço devolveu uma resposta inesperada.');
  const data = await response.json();
  if (!response.ok) throw new Error(data.error??'Não foi possível concluir a operação.');
  return data;
}

function toast(message) {
  toastBox.textContent = message;
  toastBox.classList.add('open');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastBox.classList.remove('open'), 4500);
}

function showDialog(title, body) {
  dialog.innerHTML = '<div class="dialog-head"><h2 id="dialog-title">' + title + '</h2>' +
    button('close-dialog','', 'close', 'icon-button','aria-label="Fechar"') + '</div>' + body;
  if (!dialog.open) dialog.showModal();
}

async function ensureSession() {
  if (state.user) return true;
  if (!state.demoEnabled) {
    go('entrar');
    return false;
  }
  authLoading ??= api('/auth/demo','POST').then(result => { state.user = result.user; }).finally(() => { authLoading = null; });
  await authLoading;
  return true;
}

async function render() {
  expansion.stop();
  const id = ++renderId;
  const { path, params } = getRoute();
  const journeyFocus=document.activeElement?.dataset.journeyView && document.activeElement.hash===location.hash;
  const section = path.split('/')[0];
  const active=activeNav(section,expansion.activations[section]??section);
  element.setAttribute('aria-busy','true');
  let html;
  try {
    const [session,catalog] = await Promise.all([api('/session'),state.catalog ?? api('/catalog')]);
    if (id !== renderId) return;
    Object.assign(state,{user:session.user,demoEnabled:session.demoEnabled,catalog});
    product.hydrate(session);
    if (!state.user && (['perfil','onboarding','admin','desempenho','sessao','duelo'].includes(section) || expansion.isPrivate(section) && !state.demoEnabled)) {
      go('entrar?retorno=' + encodeURIComponent(path));
      return;
    }
    const data=path==='inicio'||path==='desempenho'||!state.dashboard||state.dashboardOwner!==state.user?.id
      ? await api('/dashboard') : state.dashboard;
    if (id !== renderId) return;
    state.dashboard = data;
    state.dashboardOwner=state.user?.id;
    if (path === 'inicio') {
      if (!state.user) html = home();
      else {
        const [rank,spotlight,adventure,insights,assessments,events] = await Promise.allSettled([
          api('/ranking'),expansion.spotlight(),api('/adventure'),api('/study-insights?days=30'),
          api('/assessments?mode=exam'),api('/events')
        ]);
        if (id !== renderId) return;
        state.ranking = rank.value;
        html = home(spotlight.value,expansion.homeCards(),{
          adventure:adventure.value,insights:insights.value,assessments:assessments.value,events:events.value
        });
      }
    } else if (path === 'jogar') html = play(expansion.gameSpotlight());
    else if (path === 'concursos') html = contests();
    else if (path === 'desempenho') html = performance(await api('/study-insights?days='+encodeURIComponent(params.get('dias')??'30')));
    else if (section === 'carreira') html = careerView(await api('/careers/' + encodeURIComponent(path.split('/')[1])));
    else if (path === 'ranking') {
      html = ranking(await api('/ranking?' + params),Object.fromEntries(params));
    } else if (path === 'comunidade') html = community(await api('/groups'),expansion.groups(),socialTabs('comunidade'));
    else if (path === 'perfil' || path === 'onboarding') html = profile(path === 'onboarding');
    else if (path === 'treino') {
      if (!state.mascot) state.mascot = await api('/mascot');
      const filters = Object.fromEntries(params);
      if (filters.modo) { filters.mode = filters.modo; delete filters.modo; }
      state.filters = filters;
      state.questions = !state.user && ['favorites','errors','resolved'].includes(filters.mode)
        ? { questions: [], next: null } : await api('/questions?' + new URLSearchParams(filters));
      if (id !== renderId) return;
      expansion.restoreNotes(state.questions.questions);
      resetQuestion(0);
      html = training();
    } else if (path === 'admin') {
      html = ['admin','editor'].includes(state.user?.role) ? admin(await api('/admin?' + params),params.get('q')) :
        empty('lock','Acesso restrito','Entre com a conta de administração.',link('entrar','Entrar','arrow','btn primary'));
    } else if (product.on(section)) html=await product.view(section,path,params);
    else if (expansion.activations[section]) html = await expansion.view(section,path,params);
    else if (authScreens.includes(path)) html = auth(path);
    else html = empty('book','Página não encontrada','Escolha uma seção no menu.',link('inicio','Voltar ao início','home','btn primary'));
  } catch (error) {
    html = empty('refresh',navigator.onLine?'Não foi possível carregar':'Sem conexão',
      navigator.onLine?esc(error.message):'Verifique sua conexão para retomar de onde parou.',button('reload','Tentar novamente','refresh'));
  }
  if (id !== renderId) return;
  element.innerHTML = shell(active,html);
  element.removeAttribute('aria-busy');
  if(journeyFocus) element.querySelector('[data-journey-view][aria-current]')?.focus({preventScroll:true});
  expansion.pageReady(section);
  nimbo.visit(path);
  window.scrollTo(0,0);
}
function resetQuestion(index) {
  state.questionIndex = index;
  state.selected = -1;
  state.result = null;
  state.answering = false;
  state.attempt = globalThis.crypto?.randomUUID?.();
}
function redrawTraining(action, index) {
  if (getRoute().path !== 'treino') return;
  element.innerHTML = shell('treino',training());
  if (action) {
    const parts = '[data-action="' + action + '"]' + (index !== undefined ? '[data-index="' + index + '"]' : '');
    element.querySelector(parts)?.focus({ preventScroll: true });
  }
}
function currentQuestion() { return state.questions?.questions[state.questionIndex]; }

const actions = {
  ...nimbo.actions,
  ...expansion.actions,
  ...product.actions,
  reload: () => render(),
  'close-dialog': () => dialog.close(),
  async logout() {
    await expansion.flushNotes();
    await api('/auth/logout','POST');
    state.user = null;
    toast('Você saiu da sua conta.');
    go('inicio');
  },
  async resend() {
    await api('/auth/resend','POST');
    toast('Confirmação enviada. Confira seu e-mail.');
  },
  'delete-profile'() {
    showDialog('Excluir conta?', '<p>O perfil e o histórico desta conta serão excluídos permanentemente.</p>' +
      '<form data-form="delete-profile"><p class="form-error" role="alert" hidden></p>' +
      (state.user.demo ? '' : '<label>Confirme sua senha<input name="password" type="password" required autocomplete="current-password"></label>') +
      '<button type="submit" class="btn destructive">Excluir conta</button></form>');
  },
  'select-answer'(target) {
    if(state.answering) return;
    state.selected = Number(target.dataset.index);
    redrawTraining('select-answer',state.selected);
  },
  async answer() {
    const question = currentQuestion();
    const { selected, attempt } = state;
    if (!question || selected < 0 || state.result || state.answering) return;
    state.answering=true;
    redrawTraining('answer');
    const current=()=>getRoute().path==='treino'&&attempt===state.attempt&&currentQuestion()===question;
    try {
      if(!await ensureSession()||!current()) return;
      const owner=state.user.id;
      const result=await api('/questions/' + question.id + '/answer','POST',{selection:selected,attempt});
      if(!current()||state.user?.id!==owner) return;
      state.user=result.user;
      state.result = result;
      nimbo.answered(result);
      redrawTraining('next');
      void api('/dashboard').then(dashboard=>{
        if(current()&&state.user?.id===owner) state.dashboard=dashboard;
      }).catch(()=>{});
    } finally {
      if(current()) {
        state.answering=false;
        if(!state.result) redrawTraining('answer');
      }
    }
  },
  next() {
    if (state.questionIndex + 1 < state.questions.questions.length) {
      resetQuestion(state.questionIndex + 1);
      redrawTraining('select-answer',0);
    } else if (state.questions.next !== null) {
      const params = getRoute().params;
      params.set('offset',state.questions.next);
      go('treino?' + params);
    } else {
      const linkTarget = getRoute().params.get('modo') === 'diario' ? 'treino' : 'desempenho';
      showDialog('Sessão revisada', '<p>Você chegou ao fim das questões desta seleção.</p><div class="dialog-actions">' +
        link(linkTarget,'Continuar estudos','arrow','btn primary') + '</div>');
    }
  },
  async favorite() {
    const question = currentQuestion();
    if (!question || !await ensureSession()) return;
    const result = await api('/questions/' + question.id + '/favorite','PUT',{favorite:!question.favorite});
    question.favorite = result.favorite;
    redrawTraining('favorite');
    toast(result.favorite ? 'Questão salva nas favoritas.' : 'Questão removida das favoritas.');
  },
  report() {
    showDialog('Reportar questão','<form data-form="report"><p class="form-error" role="alert" hidden></p>' +
      '<label>Descreva o problema<textarea name="reason" required minlength="8" maxlength="500" rows="4"></textarea></label>' +
      '<button class="btn primary" type="submit">Enviar denúncia</button></form>');
  },
  async group(target) {
    if (!await ensureSession()) return;
    const joined = target.dataset.joined !== '1';
    await api('/groups/' + target.dataset.id,'PUT',{joined});
    toast(joined ? 'Você entrou no grupo.' : 'Você saiu do grupo.');
    await render();
  },
  async 'resolve-report'(target) {
    await api('/admin/reports/' + target.dataset.id,'DELETE');
    toast('Denúncia encerrada.');
    await render();
  }
};

const forms = {
  ...nimbo.forms,
  ...expansion.forms,
  ...product.forms,
  'ranking-filters'(body) {
    if (['wins','exam'].includes(body.metric)) { delete body.subject; delete body.board; }
    go('ranking?' + new URLSearchParams(Object.entries(body).filter(([,value]) => value)));
  },
  async entrar(body) {
    state.user = (await api('/auth/login','POST',body)).user;
    toast('Bem-vindo de volta!');
    const next = getRoute().params.get('retorno');
    const returnTo = next && /^[a-z0-9/-]+$/i.test(next) && (['perfil','desempenho','admin'].includes(next) || expansion.isPrivate(next.split('/')[0])) ? next : 'inicio';
    go(!state.user.onboardingComplete ? 'onboarding' : returnTo);
  },
  async cadastro(body) {
    const response = await api('/auth/register','POST',{...body,accepted:body.accepted === 'on',policyVersion:'2026-12-07'});
    state.user = response.user;
    toast(response.mailSent ? 'Conta criada. Confira seu e-mail.' : 'Conta criada. Reenvie a confirmação no seu perfil.');
    go('onboarding');
  },
  async recuperar(body) {
    await api('/auth/forgot','POST',body);
    toast('Se houver uma conta com esse e-mail, enviaremos um link.');
    go('entrar');
  },
  async 'nova-senha'(body) {
    await api('/auth/reset','POST',{...body,token:getRoute().params.get('token')});
    state.user = null;
    toast('Senha atualizada. Entre com sua nova senha.');
    go('entrar');
  },
  async 'confirmar-email'() {
    await api('/auth/verify','POST',{token:getRoute().params.get('token')});
    state.user = (await api('/session')).user;
    toast('Endereço de e-mail confirmado.');
    go(state.user ? 'perfil' : 'entrar');
  },
  async profile(body, values) {
    state.user = (await api('/profile','PATCH',{...body,subjects:values.getAll('subjects'),contests:values.getAll('contests')})).user;
    toast('Perfil salvo.');
    go(getRoute().path === 'onboarding' ? 'inicio' : 'perfil');
  },
  async 'delete-profile'(body) {
    await api('/profile','DELETE',body);
    state.user = null;
    dialog.close();
    toast('Sua conta foi excluída.');
    go('inicio');
  },
  async report(body) {
    const question = currentQuestion();
    if (!question || !await ensureSession()) { dialog.close(); return; }
    await api('/questions/' + question.id + '/report','POST',body);
    dialog.close();
    toast('Denúncia enviada para revisão.');
  },
  filters(body) {
    const params = new URLSearchParams(Object.entries(body).filter(([,value]) => value));
    const mode = getRoute().params.get('modo');
    if (mode) params.set('modo',mode);
    go('treino?' + params);
  },
  async 'admin-question'(body) {
    const result = await api('/admin/questions/' + body.id,'PUT',{...body,validated:body.validated === 'on',year:Number(body.year) || null,
      solution:Number(body.solution) - 1,alternatives:body.alternatives.split(/\r?\n/).map(line => line.trim()).filter(Boolean)});
    state.catalog = await api('/catalog');
    toast('Questão salva.');
    go('admin?q=' + result.id);
  },
  async 'import-questions'(body) {
    let questions;
    try { questions = JSON.parse(body.questions); }
    catch { throw new Error('Informe uma lista JSON válida.'); }
    const result = await api('/admin/questions/import','POST',{questions});
    toast(result.ids.length + ' rascunho(s) importado(s).');
    go('admin?q=' + result.ids[0]);
  }
};

document.addEventListener('click', async event => {
  const journeyLink=event.target.closest('a[data-journey-view]');
  if(journeyLink&&!event.defaultPrevented&&event.button===0&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey) {
    product.rememberJourney(journeyLink.dataset.journeyView);
  }
  const target = event.target.closest('button[data-action]');
  const action = target && actions[target.dataset.action];
  if (!action || target.disabled) return;
  target.disabled = true;
  try { await action(target); }
  catch (error) { toast(error.message); }
  finally { target.disabled = false; }
});
document.addEventListener('submit', async event => {
  const form = event.target;
  const submit = forms[form.dataset.form];
  if (!submit) return;
  event.preventDefault();
  const fields = event.submitter ? new FormData(form,event.submitter) : new FormData(form);
  const errorBox = form.querySelector('.form-error');
  const submitButton = event.submitter;
  if (submitButton) submitButton.disabled = true;
  if (errorBox) errorBox.hidden = true;
  try { await submit(Object.fromEntries(fields),fields); }
  catch (error) {
    if (!errorBox) toast(error.message);
    else { errorBox.textContent = error.message; errorBox.hidden = false; }
  }
  finally { if (submitButton) submitButton.disabled = false; }
});
document.addEventListener('change', event => {
  const { target } = event;
  if (target.name === 'ranking-career') go('ranking' + (target.value ? '?career=' + target.value : ''));
  if (target.name === 'admin-question') {
    const params = getRoute().params;
    params.set('q',target.value);
    go('admin?' + params);
  }
  if (target.name === 'career' && target.form?.dataset.form === 'profile') {
    target.form.querySelector('[data-contest-choices]').innerHTML = contestChoices(target.value,state.user.contests);
    target.form.querySelector('[data-contest-filter]').value = '';
  }
  expansion.change(target);
});
document.addEventListener('input',event => {
  if (!event.target.matches('[data-contest-filter]')) return;
  const text = event.target.value.toLowerCase().trim();
  for (const choice of event.target.form.querySelectorAll('[data-contest-choices] label')) {
    choice.hidden = !choice.textContent.toLowerCase().includes(text);
  }
});
document.addEventListener('focusout', async event => {
  const { target } = event;
  if (target.name !== 'username' || target.form?.dataset.form !== 'cadastro') return;
  const value = target.value.trim();
  const note = target.form.querySelector('[data-username-status]');
  if (!/^[a-z0-9_-]{3,24}$/i.test(value)) {
    note.textContent = 'Use de 3 a 24 letras, números, hífens ou sublinhados.';
    return;
  }
  try {
    const result = await api('/auth/username','POST',{username:value});
    if (target.value.trim() === value) note.textContent = result.available ? 'Nome de usuário disponível.' : 'Este nome de usuário já está em uso.';
  } catch { note.textContent = 'A disponibilidade será verificada ao cadastrar.'; }
});
document.querySelector('.skip').addEventListener('click',event => {
  event.preventDefault();
  document.querySelector('#principal')?.focus();
});
window.addEventListener('hashchange', () => { if (dialog.open) dialog.close(); void render(); });
element.innerHTML='<p class="state-loading" role="status">Carregando APROVADOS…</p>';
void render();
