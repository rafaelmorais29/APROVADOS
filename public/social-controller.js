import { competitions, feed, groupForm, groupValues, moderation, tutor, userAdmin } from './community.js';
import { empty, esc, link, options, state } from './views.js';

export const socialSections = {feed:'comunidade',usuarios:'perfil',moderacao:'comunidade',tutor:'jogar',desafios:'jogar'};
export function bindSocial({api,go,render,ensureSession,toast,showDialog,closeDialog}) {
  const actions = {
    async 'social-open'() { if (await ensureSession()) await render(); },
    async 'open-challenges'() { if (await ensureSession()) await render(); },
    async 'social-link'(item) {
      await api('/social/links/' + item.dataset.id,'PUT',{kind:item.dataset.kind,active:item.dataset.active === '1'});
      await render();
    },
    async 'social-like'(item) {
      await api('/social/posts/' + item.dataset.id + '/like','PUT',{liked:item.dataset.active === '1'});
      await render();
    },
    async 'social-react'(item) {
      await api('/social/posts/'+item.dataset.id+'/reaction','PUT',{emoji:item.dataset.kind});
      await render();
    },
    'social-report'(item) {
      showDialog('Denunciar publicação','<form data-form="social-report"><p class="form-error" role="alert" hidden></p>' +
        '<input type="hidden" name="id" value="' + esc(item.dataset.id) + '"><label>Motivo<textarea name="reason" minlength="8" maxlength="500" required></textarea></label>' +
        '<button class="btn primary" type="submit">Enviar denúncia</button></form>');
    },
    'social-remove'(item) {
      showDialog('Remover publicação?','<p>A publicação e seus comentários serão excluídos.</p><form data-form="social-remove">' +
        '<p class="form-error" role="alert" hidden></p><input type="hidden" name="id" value="' + esc(item.dataset.id) +
        '"><button class="btn destructive" type="submit">Remover publicação</button></form>');
    },
    async 'moderation-close'(item) {
      await api('/social/moderation/' + item.dataset.id,'DELETE');
      await render();
    },
    async 'claim-challenge'(item) {
      await api('/challenges/' + item.dataset.id + '/claim','POST');
      toast('Recompensa resgatada.');
      await render();
      document.dispatchEvent(new Event('aprovados:mission-claimed'));
    }
  };
  const forms = {
    async 'create-group'(body) {
      if (!await ensureSession()) return;
      await api('/groups','POST',body);
      toast('Grupo criado.');
      await render();
    },
    'people-search': body => go('feed?' + new URLSearchParams({q:body.q})),
    async 'social-post'(body) {
      await api('/social/posts','POST',body);
      toast('Publicação enviada.');
      await render();
    },
    async 'social-comment'(body) {
      await api('/social/posts/' + body.id + '/comments','POST',{content:body.content});
      await render();
    },
    async 'social-report'(body) {
      await api('/social/posts/' + body.id + '/report','POST',{reason:body.reason});
      closeDialog();
      toast('Denúncia enviada.');
    },
    async 'social-remove'(body) {
      await api('/social/posts/' + body.id,'DELETE');
      closeDialog();
      toast('Publicação removida.');
      await render();
    },
    'admin-user-search': body => go('usuarios?' + new URLSearchParams({q:body.q})),
    async 'admin-user'(body) {
      await api('/admin/users/' + body.id,'PATCH',{...body,suspended:body.suspended === 'on'});
      toast('Acesso atualizado.');
      await render();
    },
    async 'admin-contest'(body) {
      const result = await api('/admin/contests' + (body.id ? '/' + body.id : ''),body.id ? 'PUT' : 'POST',
        {...body,positions:body.positions.split(/\r?\n/).map(item => item.trim()).filter(Boolean)});
      state.catalog = await api('/catalog');
      toast('Concurso atualizado.');
      go('usuarios?contest=' + result.id);
    },
    async 'tutor-ask'(body) {
      if (!await ensureSession()) return;
      const result = await api('/tutor/ask','POST',body);
      const output = document.querySelector('[data-tutor-result]');
      if (!output) return;
      output.innerHTML = '<h2>Explicação</h2><p>' + esc(result.answer) + '</p>' +
        result.references.map(item => '<a class="text-link" href="' + esc(item.url) + '" target="_blank" rel="noopener noreferrer">' +
          esc(item.label) + ' · ' + esc(item.reference) + '</a>').join('');
    },
    async 'tutor-draft'(body) {
      const result = await api('/tutor/draft','POST',body);
      const area = document.querySelector('[data-form="import-questions"] textarea');
      if (!area) return;
      area.value = JSON.stringify([result.draft],null,2);
      area.focus();
      toast('Rascunho gerado para revisão.');
    }
  };
  function change(target) {
    if (target.name === 'specialty' && target.form?.dataset.form === 'create-group') {
      if (target.value==='notice' && state.user) {
        void api('/studies/notices').then(result=>{
          if (target.value==='notice' && target.form) target.form.elements.value.innerHTML=
            options(result.notices.map(item=>[item.id,item.title]),'','Escolha um edital');
        }).catch(error=>toast(error.message));
        return;
      }
      target.form.elements.value.innerHTML = options(groupValues(target.value),'','Selecione a categoria');
    }
    if (target.name === 'admin-contest') go('usuarios?' + new URLSearchParams({contest:target.value}));
  }
  async function view(section,params) {
    const restricted = empty('lock','Acesso restrito','Entre com a conta da equipe.',link('entrar','Entrar','arrow','btn primary'));
    if (section === 'feed') return feed(state.user ? await api('/social?' + params) : null,params.get('q') ?? '',params);
    if (section === 'usuarios') return state.user?.role === 'admin' ?
      userAdmin(await api('/admin/users?' + params),params.get('q') ?? '',params.get('contest') ?? '') : restricted;
    if (section === 'moderacao') return ['admin','moderator'].includes(state.user?.role) ? moderation(await api('/social/moderation')) : restricted;
    if (section === 'tutor') return tutor(await api('/tutor'),params.get('id'));
    return competitions(state.user ? await api('/challenges') : null);
  }
  return {actions,forms,change,view,groups:groupForm};
}
