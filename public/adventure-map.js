import { aprovinho } from './aprovinho.js';
import { icon } from './icons.js';
import { esc,link } from './views.js';

const assets='/assets/adventure/';
const width=1200,height=900;
const paths={
  vila:[[442,804],[635,684],[669,586],[541,497],[294,481],[232,388],[411,377],[664,312]],
  floresta:[[204,749],[369,652],[425,570],[633,595],[821,502],[635,427],[448,462],[569,323],[451,278]],
  montanhas:[[239,782],[434,693],[619,645],[823,689],[943,574],[822,455],[667,495],[532,383],[706,262],[904,271]],
  constituicao:[[835,818],[690,750],[605,670],[414,593],[448,513],[670,529],[838,447],[717,362],[551,333]],
  cidade:[[253,751],[385,686],[470,588],[594,518],[758,534],[889,491],[806,403],[706,360]],
  deserto:[[358,809],[501,734],[780,720],[942,625],[809,542],[577,553],[484,443],[724,370],[900,324]],
  ilhas:[[298,786],[366,688],[449,578],[624,543],[801,478],[729,369],[593,391],[494,303],[394,266]],
  fortaleza:[[889,786],[768,724],[614,658],[588,571],[800,524],[835,436],[550,372],[479,315]],
  planicie:[[615,815],[457,716],[500,628],[735,603],[882,505],[735,446],[590,366],[771,341],[901,303]],
  castelo:[[470,792],[684,731],[828,638],[726,562],[638,457],[647,361],[610,292]],
  biblioteca:[[894,790],[955,702],[927,587],[861,488],[744,378],[873,312]],
  bancas:[[256,740],[376,686],[328,563],[544,520],[697,621],[882,544],[828,417],[718,334]],
  templo:[[804,801],[656,720],[489,683],[561,567],[700,519],[683,418],[574,331]],
  torre:[[1001,788],[797,727],[886,660],[727,571],[587,557],[438,437],[506,373],[342,309]]
};
const atlasPoints=[[245,597],[224,395],[250,209],[609,160],[609,400],[874,327],[886,705],[1002,463],[570,568],[1013,140],
  [73,473],[365,171],[1070,678],[1129,317]];
const secretPoints={floresta:[1080,662],montanhas:[1058,470],ilhas:[1066,618],castelo:[260,523]};
const portraits={biblioteca:'floresta',templo:'montanhas',bancas:'ilhas',lendarios:'castelo'};
const waters={
  vila:[990,655],floresta:[903,420],montanhas:[394,407],constituicao:[204,635],cidade:[891,702],ilhas:[600,468],
  castelo:[355,703],biblioteca:[729,716],bancas:[654,511],templo:[740,627],torre:[484,771]
};
const status={locked:'Bloqueada',ready:'Disponível',active:'Em andamento',done:'Concluída',perfect:'Perfeita',unavailable:'Aguardando questões'};
const glyph=(name,x,y,size)=>'<use href="'+assets+'props.svg#'+name+'" x="'+x+'" y="'+y+'" width="'+size+'" height="'+size+'"/>';
const mapHref=(id,world)=>'caminho'+(id?'/'+encodeURIComponent(id):'')+'?modo=mapa'+(world?'&mundo='+encodeURIComponent(world):'');
const starIcon=()=>icon('star',16);
const startLabel=phase=>phase.active?'Retomar fase':phase.stars?'Jogar novamente':'Jogar fase';
const number=index=>String(index+1).padStart(2,'0');
export const isAdventureMode=(params,settings)=>{
  const mode=params.get('modo');
  return mode==='mapa'||(mode!=='painel'&&settings?.journey!=='summary');
};
const cameraButton=(action,label,face)=>'<button type="button" class="adventure-control" data-camera="'+action+
  '" aria-label="'+label+'" title="'+label+'">'+face+'</button>';
function trail(points) {
  return 'M'+points[0].join(' ')+points.slice(1).map(([x,y],i)=>{
    const [a,b]=points[i];
    const [p,q]=points[i-1]??points[i];
    const [r,s]=points[i+2]??[x,y];
    return ' C'+[a+(x-p)/6,b+(y-q)/6,x-(r-a)/6,y-(s-b)/6,x,y].join(' ');
  }).join('');
}
function stageMarker(phase,index) {
  const prop=phase.kind==='boss'?'gate':phase.status==='locked'||phase.status==='unavailable'?'stone-node':'waystone';
  const mark=phase.kind==='boss'?'':phase.status==='locked'||phase.status==='unavailable'?
    '<path d="M-6 -17v-5a6 6 0 0 1 12 0v5 M-8 -17h16v12H-8Z" class="adventure-lock"/>':
    '<text y="-23" class="adventure-marker-number">'+(index+1)+'</text>';
  const badge=phase.stars?Array.from({length:phase.stars},(_,i)=>glyph('star',i*16-8*phase.stars,-52,18)).join(''):'';
  return '<a class="adventure-marker is-'+phase.status+(phase.kind==='boss'?' is-boss':'')+'" href="#phase-'+esc(phase.id)+
    '" data-adventure-phase="'+esc(phase.id)+'" aria-label="'+esc(phase.title+' · '+status[phase.status])+'"><title>'+esc(phase.title)+'</title>'+
    '<ellipse class="adventure-marker-ring" cy="5" rx="35" ry="15"/>'+glyph(prop,-43,-66,86)+mark+
    '<g class="adventure-earned">'+badge+'</g></a>';
}
function portalMarker(secret,point) {
  return '<a href="#passagem" class="adventure-portal" transform="translate('+point.join(' ')+')" data-adventure-secret="'+esc(secret.id)+
    '" aria-label="'+esc(secret.discovered?secret.name:'Passagem secreta')+'">'+
    '<title>'+esc(secret.discovered?secret.name:'Passagem secreta')+'</title><ellipse cy="8" rx="36" ry="15"/>'+
    glyph(secret.discovered?'portal':'treasure',-42,-67,84)+'</a>';
}
function phaseDetails(phase,world) {
  const blocked=!world.unlocked||Boolean(phase.requirement)||!phase.count;
  const summary=phase.kind==='boss'?'Enfrente '+world.boss+' respondendo às questões da região.':
    phase.kind==='rival'?'Vença Luma em um duelo com questões de Língua Portuguesa.':
    phase.kind==='intensive'?'Conclua as seis atividades do Intensivão com o aproveitamento indicado.':
    phase.kind==='review'?'Refaça questões da trilha. O jogo dá prioridade aos seus erros registrados.':
    phase.kind==='survival'?'Avance enquanto acertar. Um erro encerra a sequência.':
    phase.kind==='speed'?'Responda antes que o relógio termine.':
    'Supere o objetivo de acertos para avançar na trilha.';
  return '<template data-phase-detail="'+esc(phase.id)+'"><div class="adventure-dialog-head">'+
    '<div><p class="adventure-tag">'+esc(phase.label)+'</p><h2 id="adventure-dialog-title">'+esc(phase.title)+'</h2></div>'+
    aprovinho(phase.stars===3?'win':phase.stars?'celebrate':phase.kind==='boss'?'surprised':'concentrate','Aprovinho')+'</div>'+
    (phase.kind==='boss'?'<figure class="adventure-guardian"><img src="'+assets+'guardiao-'+(portraits[world.id]??world.id)+
      '.webp" alt="" width="380" height="380"><figcaption>'+esc(world.boss)+'</figcaption></figure>':'')+
    '<p>'+esc(summary)+'</p>'+
    (phase.fallback?'<p>Este guardião aplica a prova de formação comum enquanto o banco da região recebe conteúdo.</p>':'')+
    '<dl class="adventure-phase-facts">'+
    [['Disciplina',phase.subjects.join(', ')||'Multidisciplinar'],['Assunto',phase.topics.length?phase.title:'Banco da disciplina'],
      ['Questões',(phase.special==='intensive'?'Sequência adaptativa':phase.count)+' · '+phase.minutes+' min'],['Dificuldade',phase.difficulty],['Meta',phase.pass+'% de acertos'],
      ['Melhor resultado',phase.best===null?'Sem tentativa':phase.best+'% de acertos'],['Estado',status[phase.status]]]
      .map(([name,value])=>'<div><dt>'+esc(name)+'</dt><dd>'+esc(value)+'</dd></div>').join('')+'</dl>'+
    '<p class="adventure-reward">'+starIcon()+' Até 3 estrelas · '+phase.xp+' XP · '+phase.coins+' moedas na primeira vitória'+
    (phase.kind==='boss'?' · Medalha do guardião':'')+'</p>'+
    (phase.requirement?'<p>'+esc(phase.requirement)+'</p>':'')+
    (!phase.count?'<p>O banco ainda não tem questões publicadas para este conteúdo.</p>':'')+
    '<button type="button" class="adventure-play" data-adventure-play="'+esc(phase.id)+'"'+(blocked?' disabled':'')+'>'
    +icon('play',19)+startLabel(phase)+'</button></template>';
}
function secretDetails(secret,map,id) {
  const eligible=map.stars>=secret.secret.stars;
  return '<template data-secret-detail="'+esc(secret.id)+'"><div class="adventure-dialog-head"><div><p class="adventure-tag">Caminho alternativo</p>'+
    '<h2 id="adventure-dialog-title">'+(secret.discovered?esc(secret.name):'Passagem secreta')+'</h2></div>'+aprovinho('surprised','Aprovinho')+'</div>'+
    '<p>'+(secret.discovered?esc(secret.guide):'Aprovinho encontrou um baú perto da trilha. Reúna '+secret.secret.stars+
    ' estrelas nos mundos principais para descobrir a entrada.')+'</p>'+
    (secret.discovered?link(mapHref(id,secret.id),'Atravessar portal','arrow','adventure-play'):'<button type="button" class="adventure-play"'+
    ' data-adventure-discover="'+esc(secret.id)+'"'+(eligible?'':' disabled')+'>Abrir baú</button>')+'</template>';
}
function ambientScene(world) {
  const water=waters[world.scene];
  const gate=paths[world.scene].at(-1);
  const flag=world.id==='castelo'||world.id==='fortaleza'||world.id==='planicie';
  return '<g aria-hidden="true" class="adventure-ambient">'+
    (water?'<g transform="translate('+water.join(' ')+')"><path class="adventure-water" d="M-60 53q24 14 53 0m-65 10q23 16 57 2M-32 9q-2 30-35 48m15-57q1 29-17 48"/></g>':'')+
    '<g transform="translate('+gate.join(' ')+')"><g class="adventure-lantern"><ellipse cx="25" cy="-42" rx="9" ry="13"/>'+
    '<circle cx="25" cy="-42" r="2.7"/></g>'+
    (flag?'<path class="adventure-banner-pole" d="M24-55v-47"/><path class="adventure-banner" d="M24-100q15-9 29 0l-8 8 8 10q-16-8-29 1Z"/>':'')+
    '</g></g>';
}
function svgWorld(map,world,id) {
  if (!world) return '<svg class="adventure-svg" viewBox="0 0 1200 900" aria-label="Continente do Mundo Aprovados">'+
    '<image href="'+assets+'atlas.webp" width="1200" height="900" preserveAspectRatio="none"/>'+
    '<g class="adventure-atlas-links">'+map.worlds.map((region,index)=>{
      if(!region.discovered) return '';
      const [x,y]=atlasPoints[index];
      return '<a href="#/'+esc(mapHref(id,region.id))+'" transform="translate('+x+' '+y+')"'+
        (region.id===map.current?' data-adventure-atlas-current=""':'')+' class="adventure-atlas-link '+
        (region.unlocked?'':'is-locked')+'" aria-label="'+esc(region.name)+'">'+glyph(region.secret?'portal':region.unlocked?'waystone':'stone-node',-34,-50,68)+
        '<text y="29" class="adventure-atlas-label">'+esc(region.short)+'</text></a>';
    }).join('')+'</g></svg>';
  const secret=map.worlds.find(item=>item.secret?.from===world.id);
  const points=paths[world.scene];
  const route=trail(points);
  const place=map.worlds.indexOf(world);
  const next=!world.secret?map.worlds[place+1]:null;
  const portal=next&&!next.secret&&world.cleared?'<a class="adventure-portal" href="#/'+esc(mapHref(id,next.id))+
    '" transform="translate('+(points.at(-1)[0]+85)+' '+(points.at(-1)[1]-35)+')" aria-label="'+esc('Portal para '+next.name)+'">'+
    '<ellipse cy="8" rx="35" ry="13"/>'+glyph('portal',-43,-66,86)+'</a>':'';
  const pathFrom=points[Math.floor(points.length/2)];
  const hiddenTrail=secret?.discovered?'<path class="adventure-secret-trail" d="'+trail([pathFrom,
    [(pathFrom[0]+secretPoints[world.id][0])/2,pathFrom[1]+70],secretPoints[world.id]])+'"/>':'';
  return '<svg class="adventure-svg" viewBox="0 0 1200 900" aria-label="'+esc(world.name)+'">'+
    '<image href="'+assets+world.scene+'.webp" width="1200" height="900" preserveAspectRatio="none"/>'+
    '<g class="adventure-weather" aria-hidden="true"><path d="M990 190q35 -16 61 0m-930 552q23-6 47-1m856 40q32-6 54 0"/>'+
    '<circle cx="1083" cy="781" r="3"/><circle cx="961" cy="420" r="2"/><circle cx="204" cy="330" r="2.5"/></g>'+
    '<g class="adventure-birds" aria-hidden="true"><path d="M829 212q8-6 15 2 8-8 15-3m-64 22q8-5 14 3 7-8 14-4m41-25q6-4 11 2 6-6 12-3"/></g>'+
    ambientScene(world)+
    (world.id==='castelo'?'<text x="641" y="212" class="adventure-posse">POSSE</text>':'')+
    '<g class="adventure-road" aria-hidden="true"><path d="'+route+'"/><path d="'+route+'"/><path d="'+route+'" data-adventure-route=""/></g>'+hiddenTrail+
    '<g class="adventure-pins">'+world.stages.map(stageMarker).join('')+'</g>'+
    (secret&&world.unlocked?portalMarker(secret,secretPoints[world.id]):'')+portal+
    '<g class="adventure-current-pin" aria-hidden="true" data-adventure-location=""><path d="M0 -7-9-22H9Z"/>'+
    '<path d="m0 -50 5 8 8 2-6 6 1 9-8-4-8 4 1-9-6-6 8-2Z"/></g></svg>';
}
export function adventureMap(map,id,params) {
  if(!map) return '';
  const current=map.worlds.find(world=>world.id===map.current);
  const selected=params.get('mundo');
  const world=selected==='atlas'?null:map.worlds.find(item=>item.id===selected&&item.discovered)??current;
  const active=world?.stages.find(item=>item.status==='active'||item.status==='ready');
  const done=world?.stages.filter(item=>item.stars).length??0;
  const total=world?.stages.filter(item=>item.count).length??0;
  const worlds=map.worlds.filter(item=>!item.secret);
  const finishedWorlds=worlds.filter(item=>item.cleared).length;
  const worldStars=world?.stages.reduce((sum,item)=>sum+item.stars,0);
  const secret=world?map.worlds.find(item=>item.secret?.from===world.id):null;
  const ordinal=worlds.indexOf(world);
  const localGoal=map.goal?.id??id??'';
  const panelHref='caminho'+(id?'/'+encodeURIComponent(id):'')+'?modo=painel&editar=1';
  const previous=ordinal>0?worlds[ordinal-1]:null;
  const next=ordinal>=0?worlds[ordinal+1]:null;
  return '<section class="adventure tone-'+esc(world?.tone??'atlas')+'" data-adventure="" data-world="'+esc(world?.id??'')+'" data-goal="'+esc(localGoal)+
    '"'+(map.event&&map.event.world===world?.id?' data-adventure-event="active"':'')+
    ' data-current-stage="'+esc(active?.id??'')+'"><div class="adventure-header"><div><p class="adventure-tag">Mundo Aprovados</p>'+
    '<h2>'+esc(world?.name??'Mapa do continente')+'</h2></div><div class="adventure-totals">'+
    '<span title="'+map.totalStars+' estrelas">'+starIcon()+' <strong>'+map.totalStars+'</strong><span class="adventure-stat-label"> estrelas</span></span>'+
    '<span title="'+finishedWorlds+' de '+worlds.length+' mundos vencidos">'+icon('flag',17)+' <strong>'+finishedWorlds+'/'+worlds.length+'</strong>'+
    '<span class="adventure-stat-label"> mundos vencidos</span></span>'+
    '</div></div><div class="adventure-frame"><div class="adventure-stage" tabindex="0" aria-label="Explore o mapa com as setas, mais e menos">'+svgWorld(map,world,id)+'</div>'+
    '<div class="adventure-top"><div class="adventure-place"><span>'+icon(world?.secret?'lock':'flag',16)+
    esc(world?.secret?'Região secreta':world?'Mundo '+number(ordinal):'Visão geral')+'</span><strong>'+esc(world?.landmark??'A jornada até a posse')+'</strong></div>'+
    '<div class="adventure-tools" aria-label="Câmera do mapa">'+
    cameraButton('zoom-in','Ampliar','+')+cameraButton('zoom-out','Reduzir','−')+
    cameraButton('current','Centralizar na fase atual',icon('target',19))+
    cameraButton('start','Centralizar no início',icon('flag',19))+
    cameraButton('fit','Enquadrar mapa',icon('exam',19))+
    (world?'<a class="adventure-control" href="#/'+esc(mapHref(id,'atlas'))+'" title="Mapa do continente" aria-label="Mapa do continente">'+
      icon('home',19)+'</a>':'')+'</div></div>'+
    '<div class="adventure-frame-foot"><div class="adventure-status"><small>'+esc(world?(world.unlocked?'Próximo objetivo':'Região bloqueada'):'Sua localização')+'</small>'+
    '<strong>'+esc(world?(active?.title??(world.cleared?'Guardião vencido':world.unlocked?'Explore as fases':'Vença o guardião anterior')):current.name)+'</strong>'+
    (world?'<div class="adventure-world-progress"><progress aria-label="Fases concluídas" value="'+done+'" max="'+Math.max(1,total)+
      '"></progress><span>'+done+'/'+total+' fases · '+worldStars+' '+starIcon()+'<span class="arena-sr-only"> estrelas</span></span></div>':'')+'</div>'+
    '<button type="button" class="adventure-guide" data-adventure-guide="" title="Falar com Aprovinho">'+aprovinho(world?.cleared?'win':'curious')+
    '<span>Aprovinho</span></button></div></div>'+
    '<div class="adventure-footer"><div class="adventure-worldnav">'+
    (world?link(mapHref(id,'atlas'),'Todos os mundos','arrow','adventure-world-link'):link(mapHref(id,map.current),'Minha região','target','adventure-world-link'))+
    (previous?link(mapHref(id,previous.id),'Anterior','back','adventure-world-link'):'')+
    (next?link(mapHref(id,next.id),'Próximo','arrow','adventure-world-link'):'')+
    '<label class="adventure-world-select"><span>Ir para</span><select data-adventure-world-picker="" aria-label="Ir para mundo">'+
    '<option value="">Escolha um mundo</option>'+map.worlds.filter(item=>item.discovered).map(item=>'<option value="'+esc(mapHref(id,item.id))+'"'+
    (item.id===world?.id?' selected':'')+'>'+esc(item.short)+'</option>').join('')+'</select></label></div>'+
    (active?'<button type="button" class="adventure-play" data-adventure-open="'+esc(active.id)+'">'+icon('play',16)+' Fase atual</button>':
      !map.goal?link(panelHref,'Criar objetivo','target','adventure-world-link'):'')+'</div>'+
    (map.event&&map.event.world===world?.id?'<aside class="adventure-event">'+icon('zap',17)+' <strong>'+esc(map.event.title)+
    '</strong> · Evento até '+esc(map.event.ends.split('-').reverse().join('/'))+'</aside>':'')+
    '<template data-adventure-guide-detail=""><div class="adventure-dialog-head"><div><p class="adventure-tag">Guia da aventura</p>'+
    '<h2 id="adventure-dialog-title">Aprovinho</h2></div>'+aprovinho('excited','Aprovinho')+'</div><p>'+
    esc(world?.guide??'Seu próximo desafio está em '+current.name+'. Escolha uma região para explorar o continente.')+'</p>'+
    (active?'<p>Seu próximo objetivo é '+esc(active.title)+'.</p>':'')+
    (world?.id==='castelo'?'<p>Registre os marcos pessoais no Painel conforme eles acontecerem.</p>':'')+
    link(panelHref,map.goal?'Ver meu objetivo':'Criar um objetivo','target','adventure-world-link')+'</template>'+
    (world?world.stages.map(phase=>phaseDetails(phase,world)).join(''):'')+
    (secret&&world.unlocked?secretDetails(secret,map,id):'')+
    '<dialog class="adventure-dialog" aria-labelledby="adventure-dialog-title"><div class="adventure-dialog-content"></div>'+
    '<p class="adventure-dialog-error" role="alert" hidden></p><form method="dialog"><button class="adventure-close" aria-label="Fechar">'+icon('close',20)+
    '</button></form></dialog></section>';
}

function adventureCamera(root) {
  const viewport=root.querySelector('.adventure-stage');
  const svg=viewport.querySelector('svg');
  const path=svg.querySelector('[data-adventure-route]');
  const markers=Array.from(svg.querySelectorAll('[data-adventure-phase]'));
  const locate=svg.querySelector('[data-adventure-location]');
  const active=markers.find(marker=>marker.dataset.adventurePhase===root.dataset.currentStage);
  function position() {
    if(!path) return;
    const length=path.getTotalLength();
    markers.forEach((marker,index)=>{
      const point=path.getPointAtLength(length*index/Math.max(markers.length-1,1));
      marker.setAttribute('transform','translate('+point.x+' '+point.y+')');
      if(marker===active) locate.setAttribute('transform',marker.getAttribute('transform'));
    });
    locate.classList.toggle('is-visible',Boolean(active));
  }
  position();
  const pointed=(active??markers[0]??svg.querySelector('[data-adventure-atlas-current]'))?.transform.baseVal.getItem(0).matrix;
  const first=markers[0]?.transform.baseVal.getItem(0).matrix;
  const centerPoint=pointed?[pointed.e,pointed.f]:[600,450];
  const startPoint=first?[first.e,first.f]:centerPoint;
  let box={x:0,y:0,w:width,h:height},frame=0,fitScale=1,scale=1;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
  function dimensions() {
    const w=viewport.clientWidth,h=viewport.clientHeight;
    fitScale=Math.min(w/width,h/height)||1;
    return {w,h};
  }
  function paint(view=box) {
    svg.setAttribute('viewBox',[view.x,view.y,view.w,view.h].join(' '));
  }
  function move(x,y,zoom=scale,animate=false) {
    const {w,h}=dimensions();
    if(!w||!h) return;
    const viewW=w/zoom,viewH=h/zoom;
    const target={
      x:viewW>=width?(width-viewW)/2:clamp(x,0,width-viewW),
      y:viewH>=height?(height-viewH)/2:clamp(y,0,height-viewH),
      w:viewW,h:viewH
    };
    scale=zoom;
    cancelAnimationFrame(frame);
    if(!animate||motion.matches) { box=target;paint();return; }
    const from=box,start=performance.now();
    const tick=now=>{
      const t=1-Math.pow(1-Math.min(1,(now-start)/220),3);
      box={x:from.x+(target.x-from.x)*t,y:from.y+(target.y-from.y)*t,w:from.w+(target.w-from.w)*t,h:from.h+(target.h-from.h)*t};
      paint();
      if(t<1) frame=requestAnimationFrame(tick);
    };
    frame=requestAnimationFrame(tick);
  }
  const mid=()=>({x:box.x+box.w/2,y:box.y+box.h/2});
  function center(point,zoom,animate=true) {
    move(point[0]-viewport.clientWidth/zoom/2,point[1]-viewport.clientHeight/zoom/2,zoom,animate);
  }
  function fit(animate) {
    dimensions();
    center([600,450],fitScale,animate);
  }
  function region(point,animate) {
    const {w,h}=dimensions();
    const preferred=Math.max(fitScale,Math.min(w/540,h/650),w/width,h/height);
    center(point,preferred,animate);
  }
  function zoom(factor,x=viewport.clientWidth/2,y=viewport.clientHeight/2,animate=false) {
    dimensions();
    const shown=viewport.clientWidth/box.w;
    const next=clamp(shown*factor,fitScale,Math.max(fitScale*3.5,1.4));
    move(box.x+x/shown-x/next,box.y+y/shown-y/next,next,animate);
  }
  if(path) region(centerPoint,false);
  else fit(false);
  const resize=new ResizeObserver(()=>{
    const point=mid();
    const zoom=Math.max(scale,fitScale);
    if(path) center([point.x,point.y],zoom,false);
    else fit(false);
  });
  resize.observe(viewport);
  const pointers=new Map();
  let dragged=false,dragStarted=false,origin;
  const pair=()=>{
    const [a,b]=pointers.values();
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)};
  };
  viewport.addEventListener('pointerdown',event=>{
    if(event.button!==0) return;
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(pointers.size===1) {dragged=false;dragStarted=false;origin={x:event.clientX,y:event.clientY};}
    if(pointers.size>1) {dragged=true;dragStarted=true;}
  });
  viewport.addEventListener('pointermove',event=>{
    if(!pointers.has(event.pointerId)) return;
    const old=pointers.get(event.pointerId);
    const pinch=pointers.size===2?pair():null;
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(pointers.size>2) return;
    if(pinch) {
      const current=pair(),bounds=viewport.getBoundingClientRect();
      if(pinch.d&&current.d) zoom(current.d/pinch.d,current.x-bounds.left,current.y-bounds.top);
      move(box.x+(pinch.x-current.x)/scale,box.y+(pinch.y-current.y)/scale);
    } else if(dragStarted||Math.hypot(origin.x-event.clientX,origin.y-event.clientY)>5) {
      if(!dragStarted) viewport.setPointerCapture(event.pointerId);
      dragged=true;dragStarted=true;
      move(box.x+(old.x-event.clientX)/scale,box.y+(old.y-event.clientY)/scale);
    }
    viewport.classList.toggle('is-dragging',dragStarted);
  });
  function release(event) {
    pointers.delete(event.pointerId);
    if(!pointers.size) viewport.classList.remove('is-dragging');
  }
  viewport.addEventListener('pointerup',release);
  viewport.addEventListener('pointercancel',release);
  viewport.addEventListener('pointerleave',event=>{if(!viewport.hasPointerCapture(event.pointerId)) release(event);});
  viewport.addEventListener('click',event=>{
    if(!dragged||event.detail===0) return;
    event.preventDefault();
    event.stopPropagation();
    dragged=false;
  },true);
  viewport.addEventListener('wheel',event=>{
    event.preventDefault();
    const bounds=viewport.getBoundingClientRect();
    zoom(Math.exp(-clamp(event.deltaY,-120,120)*.003),event.clientX-bounds.left,event.clientY-bounds.top);
  },{passive:false});
  viewport.addEventListener('keydown',event=>{
    const direction={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];
    if(direction) move(box.x+direction[0]*80/scale,box.y+direction[1]*80/scale);
    else if(event.key==='+'||event.key==='=') zoom(1.18);
    else if(event.key==='-') zoom(1/1.18);
    else return;
    event.preventDefault();
  });
  viewport.addEventListener('focusin',event=>{
    const marker=event.target.closest('.adventure-marker,.adventure-atlas-link,.adventure-portal');
    if(!marker?.matches(':focus-visible')) return;
    const surface=viewport.getBoundingClientRect();
    const bounds=marker.getBoundingClientRect();
    if(bounds.left>=surface.left&&bounds.right<=surface.right&&bounds.top>=surface.top&&bounds.bottom<=surface.bottom) return;
    const coordinate=marker.transform.baseVal.getItem(0).matrix;
    center([coordinate.e,coordinate.f],scale);
  });
  const controls={
    'zoom-in':()=>zoom(1.25,undefined,undefined,true),'zoom-out':()=>zoom(.8,undefined,undefined,true),
    current:()=>region(centerPoint,true),start:()=>path?region(startPoint,true):fit(true),fit:()=>fit(true)
  };
  return {controls,stop(){resize.disconnect();cancelAnimationFrame(frame);}};
}

export function bindAdventure({api,go,ensureSession}) {
  let camera;
  return {
    stop(){camera?.stop();camera=null;},
    mount(root){
      if(!root) return;
      camera=adventureCamera(root);
      const dialog=root.querySelector('.adventure-dialog');
      const content=dialog.querySelector('.adventure-dialog-content');
      const error=dialog.querySelector('.adventure-dialog-error');
      let trigger;
      function open(template,source) {
        if(!template) return;
        trigger=source;
        error.hidden=true;
        content.replaceChildren(template.content.cloneNode(true));
        if(!dialog.open) dialog.showModal();
        dialog.querySelector('.adventure-close').focus();
      }
      dialog.addEventListener('close',()=>trigger?.focus());
      root.querySelector('[data-adventure-world-picker]').addEventListener('change',event=>{
        if(event.target.value) go(event.target.value);
      });
      root.addEventListener('click',async event=>{
        const target=event.target.closest('[data-camera],[data-adventure-phase],[data-adventure-open],[data-adventure-secret],[data-adventure-guide],[data-adventure-play],[data-adventure-discover]');
        if(!target) return;
        event.preventDefault();
        const {camera:control,adventurePhase:pin,adventureOpen:action,adventureSecret:secret,adventureGuide:guide,
          adventurePlay:play,adventureDiscover:discover}=target.dataset;
        const phase=pin??action;
        if(control) {camera.controls[control]();return;}
        if(phase) {open(root.querySelector('[data-phase-detail="'+CSS.escape(phase)+'"]'),target);return;}
        if(secret) {open(root.querySelector('[data-secret-detail="'+CSS.escape(secret)+'"]'),target);return;}
        if(guide!==undefined) {open(root.querySelector('[data-adventure-guide-detail]'),target);return;}
        if(target.disabled) return;
        target.disabled=true;
        error.hidden=true;
        try {
          if(!await ensureSession()) return;
          const goal=root.dataset.goal;
          if(discover) {
            const result=await api('/adventure/'+encodeURIComponent(discover)+'/discover','POST',{goal});
            go(mapHref(goal,result.world));
          } else {
            const result=await api('/adventure/'+encodeURIComponent(root.dataset.world)+'/start','POST',{goal,stage:play});
            go(result.route+'/'+result.id);
          }
        } catch(failure) {
          error.textContent=failure.message;
          error.hidden=false;
        } finally {
          target.disabled=false;
        }
      });
    }
  };
}
