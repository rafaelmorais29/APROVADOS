import { aprovinho } from './aprovinho.js';
import { icon } from './icons.js';
import { arenaBanner } from './arena-presentation.js';
import { achievement,avatar,badge,button,empty,esc,heading,input,insignia,link,num,progress,select,state } from './views.js';

export const modes = [['standard','Duelo clássico'],['lightning','Desafio relâmpago'],['survival','Sobrevivência em grupo']];
const date = stamp => stamp ? new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short'}).format(Number(stamp)) : '';
const err = '<p class="form-error" role="alert" hidden></p>';
const hide = (name,val) => '<input type="hidden" name="'+name+'" value="'+esc(val)+'">';
const submit = title => '<button class="btn primary" type="submit">'+title+icon('chevron',16)+'</button>';
const checked=(name,label,value)=>'<label class="check-chip"><input type="checkbox" name="'+name+'"'+(value?' checked':'')+'>'+label+'</label>';
const attr=(id,extra='')=>'data-id="'+esc(id)+'" '+extra;
const category = {friend:'Amizades',match:'Partidas',group:'Grupos',challenge:'Desafios',achievement:'Conquistas',comment:'Comentários',reaction:'Reações',league:'Ligas',season:'Temporadas'};
const privacyOptions = [['public','Público'],['friends','Apenas amigos'],['private','Só eu']];
const moods = {
  hello:['sparkles','Vamos separar alguns minutos para estudar?'],
  streak:['flame','Você encontrou um ritmo. Escolha a próxima questão.'],
  returning:['moon','Que bom ter você de volta. Uma questão já é um começo.'],
  improving:['trend','Seus últimos acertos mostram evolução.'],
  review:['refresh','Que tal rever uma das questões que mais desafiou você?'],
  correct:['check','Boa leitura! Mais uma questão dominada.'],
  wrong:['book','A explicação pode ajudar na próxima tentativa.'],
  win:['trophy','Boa partida! Você chegou ao topo da classificação.'],
  lose:['heart','Vale conferir a correção antes da próxima partida.']
};
const equipment = {starter:'shirt',aurora:'moon',visor:'glasses',cadet:'hat',cheer:'smile',orbit:'orbit',eclipse:'shirt',nova:'sparkles',crown:'crown'};
export function character(mood='hello',equipped={},size='') {
  const face = moods[mood] ?? moods.hello;
  const classes = [equipped.background==='aurora'?'aurora':'',equipped.suit==='eclipse'?'eclipse':'',equipped.animation==='orbit'?'orbit':'',mood,size].join(' ');
  return '<div class="nimbo-stage '+esc(classes)+'">'+aprovinho(equipped.expression==='cheer'&&mood==='hello'?'happy':mood,'Aprovinho') +
    '<span class="nimbo-mood" aria-hidden="true">' + icon(face[0],16) + '</span>' +
    [equipped.head,equipped.accessory,equipped.expression,equipped.effect].filter(key=>Object.hasOwn(equipment,key)).map(key=>
      '<i class="nimbo-gear '+key+'" aria-hidden="true">'+icon(equipment[key],16)+'</i>').join('') + '</div>';
}
export function companion(data,mood) {
  if (!data || data.muted) return '';
  const key=mood ?? data.mood ?? 'hello';
  return '<div class="nimbo-companion '+(mood?'inline':'panel')+'">'+character(key,data.equipped,mood?'mini':'')+
    '<div><strong>Aprovinho</strong><p>'+moods[key][1]+'</p>'+(mood?'':link(key==='review'?'caderno':'mascote',key==='review'?'Abrir minha revisão':'Personalizar companheiro'))+'</div></div>';
}
export function mascot(data) {
  const slots={suit:'Trajes',background:'Fundos',accessory:'Acessórios e visores',head:'Chapéus',expression:'Expressões',animation:'Animações',effect:'Efeitos'};
  return heading('Oficina do Aprovinho','Personalize seu companheiro e resgate recompensas.', '<span class="counter amber">'+icon('coins',18)+num(data.coins)+' moedas</span>')+
    '<section class="nimbo-feature panel">'+character(data.mood,data.equipped,'featured')+'<div><span class="pill violet">'+esc(data.stage ?? 'Cadete')+
    '</span><h2>Seu companheiro de estudos</h2><p>Nível '+data.level+' · '+data.correct+' questões diferentes acertadas</p>'+
    '<p>'+moods[data.mood][1]+'</p>'+(state.user?button('mascot-mute',data.muted?'Mostrar dicas':'Silenciar dicas',null,'text-link',
      'data-value="'+Number(!data.muted)+'"'):'')+'</div></section>'+
    '<div class="card-grid challenges-grid">'+data.items.map(item=>{
      const equipped=data.equipped[item.slot]===item.id;
      return '<section class="panel catalog-card wardrobe-card">'+insignia(equipment[item.id]??'sparkles','amber',23)+'<small>'+slots[item.slot]+
        '</small><h2>'+item.label+'</h2><p>Nível '+item.level+' · '+item.correct+' acertos distintos'+(item.achievement?' · Vitória multiplayer':'')+'</p>'+
        (equipped?'<span class="pill green">Equipado</span>':item.owned?button('mascot-equip','Equipar','check','btn secondary',attr(item.id,'data-slot="'+item.slot+'"')):
          item.eligible?button('mascot-buy','Resgatar por '+item.cost+' moedas','star','btn primary',attr(item.id)):
            '<span class="pill">'+item.cost+' moedas · A desbloquear</span>')+
        (equipped && item.id!=='starter'?button('mascot-equip','Remover item','close','text-link',attr('','data-slot="'+item.slot+'"')):'')+'</section>';
    }).join('')+'</div>';
}
export function roomList(data) {
  return arenaBanner('Salas multiplayer','Crie uma sala de 2 a 6 jogadores ou entre com um código.',
    link('batalha','Voltar à Arena','back','arena-text-button'))+
    '<div class="home-columns"><div><section class="panel simple-block"><h2>Criar sala privada</h2><form class="profile-form" data-form="room-create">'+err+
    input('name','Nome da sala','text','required minlength="3" maxlength="80"')+select('mode','Modo',modes)+
    select('subject','Disciplina',state.catalog.subjects,'','Banco completo')+
    select('capacity','Vagas',[2,3,4,5,6],4)+submit('Criar sala')+'</form></section><section class="panel simple-block"><h2>Minhas salas</h2>'+
    '<div class="line-list">'+(data.rooms.length?data.rooms.map(row=>'<div><strong>'+esc(row.name)+'</strong><p>'+row.members+
    ' participante(s)</p>'+link(row.battle_id?'duelo/'+row.battle_id:'sala/'+row.code,row.battle_id?'Abrir partida':'Abrir sala')+'</div>').join(''):'<p>Suas salas aparecem aqui.</p>')+
    '</div></section></div><aside class="panel simple-block"><h2>Entrar com código</h2><form class="profile-form" data-form="room-code">'+err+
    input('code','Código da sala','text','required minlength="10" maxlength="10"')+submit('Abrir sala')+'</form>'+link('batalha','Buscar partida aleatória','swords')+'</aside></div>';
}
export function roomView(data) {
  const room=data.room;
  return link('salas','Minhas salas','back','back-link')+
    heading(esc(room.name),modes.find(([id])=>id===room.mode)?.[1]+' · '+esc(room.subject||'Banco completo'))+
    '<div class="home-columns"><section class="panel simple-block"><h2>Participantes</h2><p>'+
    (data.member ? data.members.length+'/'+room.capacity+' na sala' : 'Sala privada · '+room.capacity+' vagas')+'</p>'+
    (data.member?'<div class="line-list">'+data.members.map(row=>'<div class="member-line">'+avatar(row)+'<strong>'+esc(row.name)+'</strong></div>').join('')+'</div>':'')+
    '<div class="pill-row room-controls">'+(room.battle?link('duelo/'+room.battle,'Abrir partida','play','btn primary'):
      data.member?(data.host && data.members.length>=2?button('room-start','Iniciar partida','play','btn primary',attr(room.code)):'')+
        button('room-leave','Sair da sala','logout','btn secondary',attr(room.code)):
        room.started?'<span class="pill">Partida em andamento</span>':button('room-join','Entrar na sala','users','btn primary',attr(room.code)))+
    '</div></section><aside class="panel simple-block"><h2>Convites</h2><p>Código da sala</p><strong class="room-code">'+esc(room.code)+'</strong>'+
    button('room-copy','Copiar link','arrow','btn secondary',attr(room.code))+
    (data.friends.length?'<form class="profile-form" data-form="room-invite">'+err+hide('code',room.code)+
      select('target','Amigo',data.friends.map(row=>[row.id,row.name]))+submit('Convidar')+'</form>':'')+'</aside></div>';
}
export function publicProfile(data) {
  const p=data.profile;
  const stats=p.stats;
  return heading(esc(p.name),'@'+esc(p.username))+
    '<div class="home-columns"><section class="panel simple-block"><div class="profile-header">'+avatar(p,'large')+
    '<div><h2>'+esc(p.name)+'</h2><p>'+esc(p.bio)+'</p><p>'+ (p.presence?.online?'Online':p.presence?.lastSeen?'Atividade em '+date(p.presence.lastSeen):'')+
    '</p></div></div><div class="pill-row">'+p.subjects.map(subject=>'<span class="pill">'+esc(subject)+'</span>').join('')+
    '</div><p>'+esc(state.catalog.contests.find(item=>item.id===p.contest)?.name??state.catalog.careers.find(item=>item.id===p.career)?.name??'')+'</p>'+
    (stats?'<div class="stat-grid profile-stats">'+[['Nível',stats.level],['Experiência',num(stats.xp)+' XP'],['Liga',stats.league],
      ['Aproveitamento',stats.accuracy===null?'—':stats.accuracy+'%'],['Sequência',stats.streak+' dia(s)'],['Vitórias',stats.wins+'/'+stats.matches]].map(([label,value])=>
      '<div><small>'+label+'</small><strong>'+value+'</strong></div>').join('')+'</div><h2>Atividade nos últimos sete dias</h2><div class="pill-row">'+
      stats.week.map(row=>'<span class="pill" title="'+row.date+'">'+row.date.slice(-2)+' · '+row.count+'</span>').join('')+'</div>'+
      '<h2>Conquistas</h2><div class="achievement-list">'+stats.achievements.map(achievement).join('')+'</div>'+
      (data.comparison?'<h2>Seu desempenho na comparação</h2><p>'+(data.comparison.accuracy ?? '—')+'% de aproveitamento · '+data.comparison.wins+
      ' vitória(s) · '+data.comparison.streak+' dia(s) de sequência</p>':p.friend?link('jogador/'+p.username+'?compare=1','Comparar evolução','chart'):''):
      '<p>Estatísticas limitadas pela privacidade deste perfil.</p>')+'</section><aside class="panel simple-block">'+character('hello',
      {suit:p.mascot==='eclipse'?'eclipse':'starter',head:p.mascot==='crown'?'crown':''})+'<h2>Aprovinho</h2><p>Companheiro de '+esc(p.name.split(' ')[0])+'.</p></aside></div>';
}
export function activity(data,preferences) {
  return heading('Central de atividades',data.unread+' notificação(ões) não lida(s).',button('activity-read','Marcar todas como lidas','check','btn secondary',attr('all')))+
    '<div class="home-columns"><section class="panel simple-block"><h2>Notificações</h2><div class="line-list">'+
    (data.items.length?data.items.map(item=>'<div><div class="section-head"><strong>'+esc(item.title)+'</strong>'+
      (!item.read_at?'<span class="pill violet">Nova</span>':'')+'</div><p>'+esc(category[item.category])+' · '+date(item.created_at)+'</p>'+
      '<div class="pill-row">'+link(esc(item.path),'Abrir atividade')+
      (!item.read_at?button('activity-read','Marcar como lida','check','text-link',attr(item.id)):'')+'</div></div>').join(''):'<p>Novas atividades chegam aqui.</p>')+
    '</div>'+(data.next!==null?link('atividades?offset='+data.next,'Atividades anteriores'):'')+'</section>'+
    '<aside class="panel simple-block"><h2>Preferências de notificações</h2><form class="profile-form" data-form="notification-prefs">'+err+
    data.categories.map(key=>checked(key,category[key],!preferences.notificationOff.includes(key))).join('')+submit('Salvar preferências')+'</form></aside></div>';
}
export function privacyView(data) {
  return heading('Privacidade','Controle quem pode ver seu perfil, sua presença e seu desempenho.')+
    '<section class="panel simple-block"><form class="profile-form" data-form="privacy">'+err+
    select('profile','Visibilidade do perfil',privacyOptions,data.profile)+select('presence','Presença e última atividade',privacyOptions,data.presence)+
    select('stats','Estatísticas, conquistas e preferências de estudo',privacyOptions,data.stats)+checked('ranking','Participar dos rankings',data.ranking)+
    checked('autoShare','Compartilhar automaticamente novas conquistas com os amigos',data.autoShare)+submit('Salvar privacidade')+'</form></section>';
}
