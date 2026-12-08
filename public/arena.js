import { button, esc, heading, input, link, select, state } from './views.js';
import { arenaBanner } from './arena-presentation.js';

const attrs = (id,extra = '') => 'data-id="' + esc(id) + '" ' + extra;
const labels = {open:'Inscrições abertas',running:'Em andamento',complete:'Encerrado'};
const problem = '<p class="form-error" role="alert" hidden></p>';

export function arena(data,detail) {
  const title = arenaBanner('Torneios e convites','Reúna amigos e dispute a chave eliminatória.',
    link('batalha','Entrar na Arena','swords','arena-button'));
  if (detail) {
    const event = detail.event;
    const full = detail.participants.length >= event.capacity;
    const ready = detail.fixtures.find(item => item.round === event.round && !item.resolved && (item.a === detail.actor || item.b === detail.actor));
    return link('arena','Todos os torneios','back','back-link') + heading(esc(event.name),labels[event.phase] +
      ' · ' + esc(event.subject || 'Banco completo')) +
      '<div class="home-columns"><section class="panel simple-block"><h2>Chave eliminatória</h2>' +
      (detail.fixtures.length ? '<div class="line-list">' + detail.fixtures.map(item =>
        '<div class="topic-row"><div><strong>' + esc(item.name_a || 'Vaga livre') + ' × ' + esc(item.name_b || 'Vaga livre') +
        '</strong><p>Rodada ' + item.round + (item.winner_name ? ' · Venceu ' + esc(item.winner_name) : item.battle_id ? ' · Partida criada' : '') +
        '</p></div>' + (item.battle_id && (item.a === detail.actor || item.b === detail.actor) ?
          link('duelo/' + item.battle_id,item.resolved ? 'Ver resultado' : 'Abrir partida') : '') + '</div>').join('') + '</div>' :
        '<p>A chave aparece quando o organizador inicia o torneio.</p>') +
      (ready && !ready.battle_id ? button('arena-play','Abrir minha partida','swords','btn primary',attrs(event.id)) : '') +
      (event.phase === 'running' ? button('arena-refresh','Atualizar chave','refresh','btn secondary') : '') +
      '</section><aside class="panel simple-block"><h2>Participantes</h2><p>' + detail.participants.length + '/' + event.capacity + ' inscritos</p>' +
      '<div class="line-list">' + detail.participants.map(item => '<div>' + esc(item.name) + '</div>').join('') + '</div>' +
      (event.code ? '<p>Código do torneio: <strong>' + esc(event.code) + '</strong></p>' : '') +
      (event.phase === 'open' && !detail.member && !full ? button('arena-join','Inscrever-se','users','btn primary',attrs(event.id)) : '') +
      (event.phase === 'open' && detail.actor === event.host && full ? button('arena-start','Iniciar torneio','play','btn primary',attrs(event.id)) : '') +
      '</aside></div>';
  }
  return title + '<div class="home-columns"><div><section class="panel simple-block"><h2>Torneios</h2><div class="line-list">' +
    (data.tournaments.length ? data.tournaments.map(row => '<div><strong>' + esc(row.name) + '</strong><p>' + labels[row.phase] + ' · ' +
      row.members + '/' + row.capacity + ' vagas ocupadas</p>' + link('arena/' + row.id,'Abrir torneio') + '</div>').join('') : '<p>Crie um torneio ou entre com um código.</p>') +
    '</div></section><section class="panel simple-block"><h2>Desafios entre amigos</h2><div class="line-list">' +
    (data.invites.length ? data.invites.map(row => '<div><strong>' + esc(row.name) + '</strong><p>' +
      (row.phase === 'accepted' ? 'Convite aceito' : row.phase === 'declined' ? 'Convite recusado' : row.sender === data.actor ? 'Convite enviado' : 'Convite recebido') +
      '</p>' + (row.phase === 'open' && row.recipient === data.actor ?
        button('friendly-answer','Aceitar convite','check','btn secondary',attrs(row.id,'data-accept="yes"')) +
        button('friendly-answer','Recusar','close','text-link',attrs(row.id)) : '') +
      (row.battle_id ? link('duelo/' + row.battle_id,'Abrir partida') : '') + '</div>').join('') :
      '<p>Abra o perfil de um amigo no feed para enviar um desafio.</p>') + '</div>' +
    link('feed','Encontrar amigos','users') + '</section></div><aside><section class="panel simple-block"><h2>Criar torneio</h2>' +
    '<form class="profile-form" data-form="create-tournament">' + problem + input('name','Nome','text','required minlength="3" maxlength="90"') +
    select('subject','Disciplina',state.catalog.subjects,'','Banco completo') +
    select('career','Carreira',state.catalog.careers.map(item => [item.id,item.name]),'','Todas') +
    select('capacity','Vagas',[[2,'2 jogadores'],[4,'4 jogadores'],[8,'8 jogadores']],4) +
    '<label class="check-chip"><input type="checkbox" name="private"> Torneio privado com código</label><button class="btn primary" type="submit">Criar torneio</button></form>' +
    '</section><section class="panel simple-block"><h2>Entrar com código</h2><form class="profile-form" data-form="arena-code">' + problem +
    input('code','Código do torneio','text','required minlength="10" maxlength="10"') +
    '<button class="btn secondary" type="submit">Entrar</button></form></section></aside></div>';
}
export function bindArena({api,go,ensureSession,render,toast}) {
  return {
    async view(id) {
      const data = state.user ? await api('/arena') : {tournaments:[],invites:[]};
      return arena(data,id && state.user ? await api('/arena/' + encodeURIComponent(id)) : null);
    },
    actions:{
      'arena-refresh':() => render(),
      async 'arena-join'(target) { await api('/arena/' + target.dataset.id + '/join','POST'); await render(); },
      async 'arena-start'(target) { await api('/arena/' + target.dataset.id + '/start','POST'); await render(); },
      async 'arena-play'(target) {
        const result = await api('/arena/' + target.dataset.id + '/play','POST');
        go('duelo/' + result.id);
      },
      async 'friendly-invite'(target) {
        await api('/arena/challenges','POST',{target:target.dataset.id});
        toast('Desafio enviado. Acompanhe na Arena.');
      },
      async 'friendly-answer'(target) {
        const result = await api('/arena/challenges/' + target.dataset.id,'POST',{accept:target.dataset.accept === 'yes'});
        if (result.id) go('duelo/' + result.id);
        else await render();
      }
    },
    forms:{
      async 'create-tournament'(body) {
        if (!await ensureSession()) return;
        const result = await api('/arena','POST',{...body,private:body.private === 'on'});
        go('arena/' + result.id);
      },
      async 'arena-code'(body) {
        if (!await ensureSession()) return;
        const result = await api('/arena/join-code','POST',body);
        go('arena/' + result.id);
      }
    }
  };
}
