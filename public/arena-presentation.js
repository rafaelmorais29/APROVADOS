import { aprovinho } from './aprovinho.js';
import { icon } from './icons.js';
import { avatar,button,esc,link,num,outcomeLabel } from './views.js';

const subjectFamilies=[
  [/portugu|redação|comunicação/i,'book','violet','#a7c9f0'],
  [/direito|constitui|legisla/i,'scale','pink','#e9a9be'],
  [/informática|tecnologia|programação/i,'terminal','blue','#9dd7e0'],
  [/matemática|lógico|estatística/i,'chart','amber','#ffce86'],
  [/administra|gestão|contabili|economia|finanças/i,'briefcase','green','#a7d5bd'],
  [/ética|segurança|policial/i,'shield','violet','#c0c8ee'],
  [/arquivo|documento/i,'file','amber','#edd4a8']
];
function categoryInfo(subject) {
  return subjectFamilies.find(([match])=>match.test(subject))?.slice(1)??['compass','violet','#b6c8df'];
}
export function categoryLabel(subject) {
  const [glyph,tone]=categoryInfo(subject);
  return '<span class="arena-category"><span class="category-glyph '+tone+'">'+icon(glyph,15)+'</span>'+esc(subject)+'</span>';
}
export function arenaBanner(title,copy,actions='') {
  return '<section class="arena-banner"><div class="arena-orbit" aria-hidden="true"><img src="/mark.svg" width="76" height="76" alt=""></div>'+
    '<div class="arena-banner-body"><p class="arena-eyebrow">ARENA APROVADOS</p><h1>'+esc(title)+'</h1><p>'+esc(copy)+'</p>'+
    (actions?'<div class="arena-controls">'+actions+'</div>':'')+'</div></section>';
}
function polar(radius,degrees) {
  const radians=degrees*Math.PI/180;
  return [160+radius*Math.sin(radians),160-radius*Math.cos(radians)].map(value=>value.toFixed(2)).join(' ');
}
function wheel(data) {
  const step=360/data.categories.length;
  const disks=data.categories.map((subject,index)=>{
    const [glyph,,color]=categoryInfo(subject);
    const center=index*step;
    const path='M 160 160 L '+polar(147,center-step/2)+' A 147 147 0 0 1 '+polar(147,center+step/2)+' Z';
    const [x,y]=polar(110,center).split(' ').map(Number);
    return '<path d="'+path+'" fill="'+color+'" stroke="#19283c" stroke-width="2"/>'+
      '<g transform="translate('+(x-11)+' '+(y-11)+')" color="#14253a">'+icon(glyph,22)+'</g>';
  }).join('');
  const spinning=data.phase==='spinning';
  return '<section class="arena-stage arena-wheel-stage"><div class="arena-wheel-instruction"><p class="arena-eyebrow">CATEGORIAS DA PARTIDA</p>'+
    '<h2 tabindex="-1" data-arena-focus>'+ (spinning?'Sorteando categoria…':'A sorte está lançada')+'</h2></div>'+
    '<div class="arena-wheel-wrap"><div class="arena-pointer"></div><div class="arena-wheel" data-arena-wheel aria-hidden="true">'+
    '<svg viewBox="0 0 320 320"><circle cx="160" cy="160" r="156" fill="#132137" stroke="#a9c1df" stroke-width="2"/>'+
    disks+'<circle cx="160" cy="160" r="145" fill="none" stroke="#fff" stroke-opacity=".2" stroke-width="5"/>'+
    '<circle cx="160" cy="160" r="118" fill="none" stroke="#19283c" stroke-opacity=".3" stroke-dasharray="2 7"/></svg></div>'+
    '<div class="arena-hub"><img src="/mark.svg" width="52" height="52" alt=""></div></div>'+
    (spinning?'<p class="arena-spin-copy" data-arena-spin-copy role="status">Mesmo sorteio para todos.</p>':data.left||data.eliminated?
      '<p class="arena-spin-copy">Acompanhe o sorteio.</p>':button('battle-spin','Girar roleta','refresh','arena-button arena-spin-button'))+
    '<ul class="arena-legend" aria-label="Categorias disponíveis">'+data.categories.map(subject=>'<li>'+categoryLabel(subject)+'</li>').join('')+'</ul></section>';
}

const robots = {
  ico:['#50dba5','#113942','M19 11h26v7H19z','M19 47l5 8h16l5-8z'],
  luma:['#ed79c6','#4a215b','M16 20l8-13 8 9 8-9 8 13z','M16 51h32l-9 7H25z'],
  ravi:['#68a6ff','#172a61','M13 19l19-12 19 12v6H13z','M13 46h38l-9 11H22z'],
  maia:['#ffc160','#633844','M12 22l5-12 10 7 5-9 5 9 10-7 5 12z','M18 45h28l-3 13H21z'],
  atlas:['#c49afa','#33225d','M15 20L25 8h14l10 12z','M14 46h36l-8 12H22z']
};
export function botAvatar(id,mood='') {
  const [bright,dark,top,base]=robots[id] ?? robots.ico;
  const eyes={waiting:'M19 33h9m8 0h9',wrong:'M19 29l8 4m10 0 8-4'}[mood] ?? 'M20 34l3-4 3 4m12 0 3-4 3 4';
  const mouth=mood==='wrong'?'M29 40q3-4 6 0':'M29 38q3 4 6 0';
  return '<svg class="arena-robot" viewBox="0 0 64 64" width="54" height="54" aria-hidden="true">'+
    '<rect x="2" y="2" width="60" height="60" rx="18" fill="'+dark+'"/><path d="'+top+' '+base+'" fill="'+bright+'"/>'+
    '<rect x="9" y="24" width="8" height="14" rx="4" fill="'+bright+'"/><rect x="47" y="24" width="8" height="14" rx="4" fill="'+bright+'"/>'+
    '<rect x="13" y="19" width="38" height="31" rx="13" fill="'+bright+'"/><rect x="16" y="25" width="32" height="19" rx="7" fill="'+dark+'"/>'+
    '<path d="'+eyes+'" fill="none" stroke="'+bright+'" stroke-width="2.5" stroke-linecap="round"/>'+
    '<path d="'+mouth+'" fill="none" stroke="'+bright+'" stroke-width="1.5" stroke-linecap="round"/></svg>';
}
const moodCopy = {
  ready:['target','Qual tema vem aí?'],spinning:['orbit','Está quase!'],right:['check','Boa resposta!'],
  wrong:['book','Vale conferir a explicação.'],timeout:['clock','Respire. A próxima é sua.'],
  streak:['flame','Mais um acerto na sequência!'],hard:['zap','Essa era difícil!'],
  win:['trophy','Vitória merecida!'],lose:['heart','Cada rodada ensina algo.'],tie:['swords','Uma disputa até o fim!']
};
export function mascot(mood,enabled) {
  if (!enabled || !moodCopy[mood]) return '';
  const [symbol,message]=moodCopy[mood];
  return '<div class="arena-nimbo mood-'+mood+'"><div aria-hidden="true">'+aprovinho(mood)+'<i class="aprovinho-reaction">'+icon(symbol,15)+
    '</i></div><p><strong>Aprovinho</strong><small>'+message+'</small></p></div>';
}
function particles() {
  return '<div class="arena-particles" aria-hidden="true">'+Array.from({length:12},(_,index)=>'<i class="particle-'+index+'"></i>').join('')+'</div>';
}
function feedbackKind(item) {
  return item.correct?'right':item.own===null?'timeout':'wrong';
}
export function answers(item,selection,feedback,active) {
  return '<div class="arena-answers">'+item.alternatives.map((text,index)=>{
    const accepted=feedback?.accepted.includes(index);
    const wrong=feedback && selection===index && !accepted;
    const letter='ABCDEF'[index];
    return active
      ? '<label class="arena-choice"><input type="radio" name="selection" value="'+index+'" required><b>'+letter+'</b><span>'+esc(text)+'</span></label>'
      : '<div class="arena-choice '+(accepted?'is-right':wrong?'is-wrong':selection===index?'is-locked':'')+'"><b>'+letter+'</b><span>'+
        esc(text)+'</span>'+(accepted?icon('check',20)+'<span class="arena-sr-only">Alternativa correta</span>':
          wrong?icon('close',20)+'<span class="arena-sr-only">Sua resposta incorreta</span>':
          selection===index?icon('target',20)+'<span class="arena-sr-only">Sua resposta</span>':'')+'</div>';
  }).join('')+'</div>';
}
function question(data,showMascot) {
  const item=data.question;
  const result=data.feedback;
  const reaction=result?feedbackKind(result):'';
  const active=!data.waiting && !result;
  const mood=result?.correct?(data.ranking.find(row=>row.self)?.streak>=3?'streak':item.difficulty==='Difícil'?'hard':'right'):reaction;
  const feedback=result?'<div class="arena-feedback '+reaction+'" role="status"><span class="arena-impact" aria-hidden="true">'+
    icon(({right:'check',wrong:'close',timeout:'clock'})[reaction],23)+'</span><div><strong>'+
    ({right:'Resposta certa!',wrong:'Quase!',timeout:'Tempo esgotado'})[reaction]+'</strong><small>'+ (result.points?'+'+result.points+' pontos':'0 pontos')+
    '</small></div>'+(reaction==='right'?particles():'')+'</div>':'';
  return '<section class="arena-stage arena-question '+reaction+'"><div class="arena-question-top">'+categoryLabel(item.subject)+
    '<span>'+esc(item.difficulty)+'</span></div>'+feedback+'<h2 tabindex="-1" data-arena-focus>'+esc(item.prompt)+'</h2>'+
    (active?'<form data-form="battle-answer" class="arena-answer-form"><p class="form-error" role="alert" hidden></p>'+
      answers(item,null,null,true)+'<div class="arena-controls"><button type="submit" class="arena-button">Confirmar resposta '+icon('arrow',17)+'</button>'+
      (data.bot?button('battle-hint','Pedir dica','star','arena-text-button'):'')+'</div><p data-arena-hint class="arena-hint" role="status" hidden></p></form>':
      answers(item,data.selection,result,false))+
    (result?'<details class="arena-explanation"><summary>Por que essa é a resposta?</summary><p>'+esc(result.explanation)+'</p></details>':
      data.waiting?'<p class="arena-wait" role="status">'+(data.left?'Você saiu da partida.':
        data.eliminated?'Você foi eliminado. Acompanhe as rodadas restantes.':'Resposta registrada. Aguardando a rodada terminar.')+'</p>':'')+
    mascot(mood,showMascot)+'</section>';
}
export function standings(data) {
  const highest=data.ranking[0];
  const second=data.ranking[1];
  const tied=highest && (data.finished ? second?.place===highest.place : highest.score===second?.score && data.closed>0);
  const mine=data.ranking.find(row=>row.self);
  const gap=(highest?.score??0)-(second?.score??0);
  const leader=tied?'Empate no placar':data.finished?'Placar final':
    gap>0 ? (highest.self?'Você lidera':esc(highest.name)+' lidera')+' · +'+gap+' pts':'A disputa vai começar';
  return '<div class="arena-standings-head"><h2>Placar</h2><span class="'+(tied?'arena-tie':'')+'">'+leader+'</span></div>'+
    '<ol class="arena-players">'+data.ranking.map(row=>{
      const rival=data.bot && !row.self;
      const leading=!tied && highest.id===row.id && row.score>0;
      const acting=!data.finished && !row.left && !row.eliminated && !row.answered && data.phase==='answer';
      const activity=row.left?'Saiu':row.eliminated?'Eliminado':data.finished?row.place+'º lugar':
        data.phase==='reveal'?(row.answered?(row.roundCorrect?'Acertou':'Errou'):'Sem resposta'):
          data.phase==='answer'?(row.answered?'Respondeu':acting?'Respondendo':'Aguardando'):'Aguardando';
      const robotMood=data.phase==='reveal' && !row.roundCorrect?'wrong':row.answered?'':'waiting';
      return '<li class="arena-player '+(row.self?'is-self ':'')+(leading?'is-leading ':'')+(acting?'is-acting':'')+'">'+
        (rival?botAvatar(data.bot.id,robotMood):avatar(row))+'<div class="arena-player-name"><strong>'+esc(row.name)+
        (row.self?' <small>Você</small>':'')+'</strong><small>'+esc(rival?'IA · '+row.level:'Nível '+row.level)+' · '+activity+'</small></div>'+
        '<div class="arena-player-score"><strong>'+num(row.score)+'</strong><small>pts</small></div>'+
        '<span class="arena-player-meta">'+row.hits+' '+(row.hits===1?'acerto':'acertos')+
        (row.streak>=2?' <b>'+icon('flame',13)+' '+row.streak+' seguidos</b>':'')+'</span></li>';
    }).join('')+'</ol>'+
    (mine && gap>0 && !highest.self && !data.finished?'<p class="arena-gap">'+(highest.score-mine.score)+' pts até a liderança</p>':'')+
    (data.total-data.closed===1 && !data.finished?'<p class="arena-final-round">Rodada decisiva</p>':'');
}
function matchResult(data,showMascot) {
  const mood=({Vitória:'win',Derrota:'lose',Empate:'tie'})[data.outcome] ?? 'lose';
  const title=({win:'Vitória!',tie:'Empate!',lose:data.outcome==='Derrota'?'Fim de jogo':'Partida encerrada'})[mood];
  const own=data.ranking.find(row=>row.self);
  const comparison=data.ranking.filter(row=>row.meanMs!==null).map(row=>esc(row.self?'Você':row.name)+' · '+
    (row.meanMs/1000).toLocaleString('pt-BR',{maximumFractionDigits:1})+' s por resposta');
  return '<section class="arena-stage arena-result result-'+mood+'">'+(mood==='win'?particles():'')+
    '<div class="arena-result-emblem" aria-hidden="true">'+icon(mood==='win'?'trophy':mood==='tie'?'swords':'shield',56)+'</div>'+
    '<h2 tabindex="-1" data-arena-focus>'+title+'</h2><p>'+
    (data.reason==='forfeit'?'Resultado por abandono.':mood==='win'?'Você chegou ao topo do placar.':mood==='tie'?
      'A disputa terminou com a mesma pontuação.':'Confira a correção e leve o aprendizado para a próxima partida.')+'</p>'+
    '<div class="arena-totals"><div><strong>'+num(own.score)+'</strong><span>Pontos</span></div><div><strong>'+own.hits+'/'+data.closed+
    '</strong><span>Acertos</span></div><div><strong>'+own.bestStreak+'</strong><span>Melhor sequência</span></div>'+
    (data.reward?'<div class="arena-reward"><strong>+'+data.reward+'</strong><span>XP conquistado</span></div>':'')+
    (data.coins?'<div class="arena-reward"><strong>+'+data.coins+'</strong><span>Moedas</span></div>':'')+'</div>'+
    (comparison.length?'<p>'+comparison.join(' · ')+'</p>':'')+
    (data.personalBest?'<p class="arena-unlock">'+icon('trend',16)+' Novo recorde no modo</p>':'')+
    data.unlocks.map(item=>'<p class="arena-unlock">'+icon('medal',16)+esc(item.label)+'</p>').join('')+
    (data.adventure?'<p class="adventure-session-result">'+icon('star',19)+' '+data.adventure.stars+' de 3 estrelas na fase</p>':'')+
    '<div class="arena-controls">'+(data.adventure?link(data.adventure.route,'Voltar ao mapa','back','arena-button'):
      data.cup?link('torneio-ia/'+data.cup,'Voltar ao torneio','trophy','arena-button'):
      data.bot?button('bot-rematch','Revanche','refresh','arena-button','data-id="'+esc(data.id)+'"'):
      data.rematchTarget?button('battle-rematch','Pedir revanche','refresh','arena-button'):'')+
    (data.review?.length?button('battle-review','Revisar questões','book','arena-text-button'):'')+
    link('batalha','Voltar à Arena','back',data.bot||data.rematchTarget?'arena-text-button':'arena-button')+
    button('share-result','Compartilhar','star','arena-text-button','data-type="battle" data-id="'+esc(data.id)+'"')+'</div>'+mascot(mood,showMascot)+'</section>';
}
function matchReview(data) {
  if (!data.review?.length) return '';
  return '<section class="panel simple-block arena-review"><h2 tabindex="-1" data-arena-review>Revisão da partida</h2><div class="line-list">'+data.review.map(item=>
    '<details class="result-item"><summary>'+outcomeLabel(item.own===null?null:item.correct)+' · '+esc(item.prompt)+
    '</summary><p>'+esc(item.subject)+' · '+esc(item.topic)+'</p><p>Sua resposta: '+esc(item.own===null?'em branco':item.alternatives[item.own])+
    (data.bot?' · '+esc(data.bot.name)+': '+esc(item.rival===null?'em branco':item.alternatives[item.rival]):'')+'</p>'+
    '<p>Gabarito: '+item.accepted.map(index=>esc(item.alternatives[index])).join(' / ')+'</p><p>'+esc(item.explanation)+'</p>'+
    link('treino?'+new URLSearchParams({subject:item.subject,topic:item.topic}),'Praticar este assunto')+'</details>').join('')+'</div></section>';
}
export function battleScreen(data,title,showMascot) {
  const rolling=data.phase==='ready'||data.phase==='spinning';
  return '<div class="arena-game"><header class="arena-game-header"><div><p class="arena-eyebrow">ARENA APROVADOS</p><h1>'+esc(title)+'</h1>'+
    (data.format?'<small>'+esc(data.format)+'</small>':'')+'</div>'+
    '<div class="arena-controls">'+button('arena-settings','Áudio e mascote','settings','arena-text-button')+
    (!data.finished?button('battle-quit','Sair','logout','arena-text-button'):'')+'</div></header>'+
    '<div class="arena-game-body"><div class="arena-primary"><div class="arena-timeline"><span>'+
    (data.finished?'Resultado':'Rodada '+(data.round+1)+' de '+data.total)+'</span><progress aria-label="Progresso da partida" max="'+data.total+
    '" value="'+data.closed+'"></progress>'+(!data.finished?'<strong data-battle-clock aria-label="Tempo restante">—</strong>':'')+'</div>'+
    (!data.finished?'<progress class="arena-clock-track" aria-label="Tempo restante da fase" data-arena-clock max="'+data.phaseTime+
    '" value="'+data.phaseTime+'"></progress>':'')+
    (data.finished?matchResult(data,showMascot):rolling?wheel(data)+mascot(data.phase,showMascot):question(data,showMascot))+
    '</div><aside class="arena-sidebar" aria-label="Competição"><div data-arena-standings>'+standings(data)+'</div>'+
    (!data.finished&&!data.bot?'<p class="arena-connection" data-arena-connection role="status">Conectando…</p>':'')+'</aside></div></div>'+
    matchReview(data);
}

export function animateWheel(element,data,now) {
  if (data.phase!=='spinning') return;
  const disk=element.querySelector('[data-arena-wheel]');
  if (!disk) return;
  const landing=(360-data.categories.indexOf(data.category)*360/data.categories.length)%360;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('arena-reduced-motion') || !disk.animate) {
    disk.style.transform='rotate('+landing+'deg)';
    return;
  }
  const animation=disk.animate([
    { transform:'rotate(0deg)',easing:'cubic-bezier(.50,.05,.80,.35)',offset:0 },
    { transform:'rotate(365deg)',easing:'cubic-bezier(.10,.45,.19,1)',offset:.25 },
    { transform:'rotate('+(1440+landing)+'deg)',offset:.88 },
    { transform:'rotate('+(1440+landing)+'deg)',offset:1 }
  ],{duration:data.phaseTime,fill:'forwards'});
  animation.currentTime=Math.max(0,Math.min(data.phaseTime,now-(data.deadline-data.phaseTime)));
}
