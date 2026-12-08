import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID, randomBytes } from 'node:crypto';
import net from 'node:net';
import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { once } from 'node:events';
import { test } from 'node:test';
import { createApp } from '../server/index.js';

async function run(dataDir, extra = {}) {
  const app = await createApp({ DATA_DIR:dataDir, SEED_DEMO:'true', APP_ORIGIN:'http://localhost:3000', ...extra });
  app.server.listen(0, '127.0.0.1');
  await once(app.server,'listening');
  const base = 'http://127.0.0.1:' + app.server.address().port;
  const stop = async () => {
    await new Promise(resolve => app.server.close(resolve));
    await app.close();
  };
  const client = () => {
    let cookie = '';
    return async (path, method = 'GET', body = {}, headers = {}) => {
      const response = await fetch(base + path, { method, headers: {
        Cookie:cookie, 'Content-Type':'application/json', ...headers
      }, body: method === 'GET' ? undefined : JSON.stringify(body) });
      if (response.headers.get('Set-Cookie')) cookie = response.headers.get('Set-Cookie').split(';')[0];
      const type = response.headers.get('Content-Type') ?? '';
      return { status:response.status, body: type.startsWith('application/json') ? await response.json() : await response.text(),
        cookie, headers:response.headers };
    };
  };
  return { client, stop, base };
}
async function tokenFromMail(dataDir, action) {
  const outbox = join(dataDir,'outbox');
  for (const file of await readdir(outbox)) {
    const message = await readFile(join(outbox,file),'utf8');
    const marker = '/#/' + action + '?token=';
    if (message.includes(marker)) return message.split(marker)[1].trim();
  }
  assert.fail('E-mail não encontrado para ' + action);
}

function expireArenaPhase(fixture,id) {
  fixture.prepare('UPDATE battles SET closes_at=? WHERE id=?').run(Date.now()-10,id);
}
async function enterArenaRound(request,fixture,id) {
  const route='/api/battles/'+id;
  let state=(await request(route)).body;
  if (state.phase==='ready') state=(await request(route+'/spin','POST',{round:state.round})).body;
  if (state.phase==='spinning') {
    expireArenaPhase(fixture,id);
    state=(await request(route)).body;
  }
  assert.equal(state.phase,'answer');
  return state;
}

test('Fase 1: cadastro, e-mail, perfil, catálogo, treino e persistência', async t => {
  const dataDir = await mkdtemp(join(tmpdir(),'aprovados-'));
  let app = await run(dataDir);
  t.after(async () => { await app.stop(); await rm(dataDir,{recursive:true,force:true}); });
  let request = app.client();
  const anon = app.client();
  const credentials = { email:'candidata@example.test',password:'Senha de teste forte 10!' };

  const staticPage = await request('/');
  assert.equal(staticPage.status,200);
  assert.match(staticPage.body,/APROVADOS/);
  assert.match(staticPage.headers.get('Content-Security-Policy'), /frame-ancestors 'none'/);
  assert.equal((await request('/api/health')).body.ok,true);
  assert.equal((await request('/api/admin')).status,401);
  assert.equal((await request('/api/profile','PATCH',{})).status,401);
  assert.equal((await request('/api/auth/demo','POST',{}, { Origin:'https://origem.example' })).status,403);

  const enrollment = {...credentials,name:'Ana Teste',username:'ana-teste',confirmPassword:credentials.password,accepted:true,policyVersion:'2026-12-07'};
  assert.equal((await request('/api/auth/register','POST',{...enrollment,accepted:false})).status,400);
  assert.equal((await request('/api/auth/register','POST',{...enrollment,confirmPassword:'diferente'})).status,400);
  assert.equal((await request('/api/auth/username','POST',{username:'ana-teste'})).body.available,true);
  const signup = await request('/api/auth/register','POST',enrollment);
  assert.equal(signup.status,200);
  assert.equal(signup.body.user.verified,false);
  assert.match(signup.headers.get('Set-Cookie'), /HttpOnly.*SameSite=Lax/);
  assert.equal(signup.body.mailSent,true);
  assert.equal(signup.body.user.onboardingComplete,false);
  assert.equal((await anon('/api/auth/register','POST',enrollment)).status,409);
  assert.equal((await request('/api/auth/username','POST',{username:'ana-teste'})).body.available,false);
  const token = await tokenFromMail(dataDir,'confirmar-email');
  assert.equal((await request('/api/auth/verify','POST',{token})).status,200);
  assert.equal((await request('/api/auth/verify','POST',{token})).status,400);
  assert.equal((await request('/api/session')).body.user.verified,true);

  const profile = await request('/api/profile','PATCH',{name:'Ana Teste',bio:'Estudando',career:'tribunais',contests:['tribunais-1','tribunais-2'],
    subjects:['Língua Portuguesa'],experience:'Começando agora',avatar:'pink'});
  assert.equal(profile.body.user.bio,'Estudando');
  assert.equal(profile.body.user.contest,'tribunais-1');
  assert.deepEqual(profile.body.user.contests,['tribunais-1','tribunais-2']);
  assert.equal((await request('/api/catalog')).body.careers.length,7);
  assert.ok((await request('/api/careers/tribunais')).body.count > 0);
  const bank = await request('/api/questions?subject=' + encodeURIComponent('Língua Portuguesa') + '&topic=Concord%C3%A2ncia');
  assert.equal(bank.body.questions.length,1);
  const question = bank.body.questions[0];
  assert.equal(question.origin,'authorial');
  assert.equal(question.solution,undefined);
  assert.equal(question.explanation,undefined);
  const url = '/api/questions/' + question.id;
  assert.equal((await request(url+'/answer','POST',{attempt:randomUUID(),selection:12})).status,400);
  const wrong = await request(url+'/answer','POST',{attempt:randomUUID(),selection:0});
  assert.equal(wrong.body.correct,false);
  assert.equal((await request('/api/questions?mode=errors')).body.questions[0].id,question.id);
  const [right,duplicate] = await Promise.all([1,2].map(() => request(url+'/answer','POST',{attempt:randomUUID(),selection:2})));
  assert.equal(right.body.correct,true);
  assert.equal(duplicate.body.correct,true);
  assert.equal(right.body.xp + duplicate.body.xp,15);
  const replayBody = {attempt:randomUUID(),selection:2};
  await request(url+'/answer','POST',replayBody);
  assert.equal((await request(url+'/answer','POST',replayBody)).status,200);
  const stats = (await request('/api/dashboard')).body;
  assert.equal(stats.total,4);
  assert.equal(stats.accuracy,75);
  assert.equal(stats.streak,1);
  assert.equal(stats.daily.current,1);
  assert.equal((await request('/api/questions?mode=errors')).body.questions.length,0);
  assert.equal((await request(url+'/favorite','PUT',{favorite:true})).status,200);
  assert.equal((await request('/api/questions?mode=favorites')).body.questions.length,1);
  assert.equal((await request(url+'/report','POST',{reason:'Verificar o comentário apresentado.'})).status,200);
  assert.equal((await request('/api/groups/tribunais-em-foco','PUT',{joined:true})).status,200);
  assert.equal((await request('/api/groups')).body.groups.find(item => item.id === 'tribunais-em-foco').joined,1);
  assert.equal((await request('/api/ranking')).body.players[0].name,'Ana Teste');
  assert.equal((await anon('/api/ranking')).body.demo,true);
  assert.equal((await request('/api/admin')).status,403);

  await app.stop();
  app = await run(dataDir);
  request = app.client();
  const password = 'Outra senha longa e única.';
  assert.equal((await request('/api/auth/login','POST',credentials)).body.user.xp,15);
  const other = app.client();
  assert.equal((await other('/api/auth/login','POST',{identifier:'ANA-TESTE',password:credentials.password})).body.user.onboardingComplete,true);
  assert.equal((await request('/api/session')).body.user,null);
  request = other;
  assert.equal((await request('/api/questions?mode=favorites')).body.questions.length,1);
  assert.equal((await request('/api/auth/forgot','POST',{email:credentials.email})).status,200);
  const reset = await tokenFromMail(dataDir,'nova-senha');
  assert.equal((await request('/api/auth/reset','POST',{token:reset,password,confirmPassword:password})).status,200);
  assert.equal((await request('/api/session')).body.user,null);
  assert.equal((await request('/api/auth/login','POST',credentials)).status,401);
  assert.equal((await request('/api/auth/login','POST',{...credentials,password})).status,200);
  assert.equal((await request('/api/profile','DELETE',{password})).status,200);
  assert.equal((await request('/api/session')).body.user,null);
});

test('Administração publica questões e protege rascunhos', async t => {
  const dataDir = await mkdtemp(join(tmpdir(),'aprovados-admin-'));
  const email = 'admin@example.test';
  const password = 'Senha exclusiva desta automação!';
  const app = await run(dataDir,{SEED_DEMO:'false',PDF_PYTHON:process.env.TEST_PDF_PYTHON,
    ADMIN_NAME:'Admin de teste',ADMIN_EMAIL:email,ADMIN_USERNAME:'admin-teste',ADMIN_PASSWORD:password});
  t.after(async () => { await app.stop(); await rm(dataDir,{recursive:true,force:true}); });
  const request = app.client();
  assert.equal((await request('/api/auth/demo','POST')).status,404);
  assert.equal((await request('/api/auth/login','POST',{email,password})).body.user.role,'admin');
  const draft = {prompt:'Qual é o dobro de dois?',alternatives:['Dois','Quatro','Oito'],solution:1,explanation:'O dobro de dois é quatro.',
    subject:'Matemática',topic:'Operações',difficulty:'Fácil',kind:'multiple',source:'Material autoral de teste',origin:'authorial',status:'draft'};
  if (process.env.TEST_PDF_PYTHON) {
    const pdf = examplePdf(['1. Quanto vale o dobro de dois?','A. Quatro','B. Seis','C. Oito']);
    assert.equal((await request('/api/admin/content/preview-pdf','POST',{pdf,key:'1 A',authorized:false})).status,400);
    const extraction = await request('/api/admin/content/preview-pdf','POST',{pdf,key:'1 A',authorized:true});
    assert.equal(extraction.status,200);
    assert.deepEqual(extraction.body.items[0].alternatives,['Quatro','Seis','Oito']);
    assert.equal(extraction.body.items[0].solution,0);
  }
  assert.equal((await request('/api/admin/questions/new','PUT',{...draft,origin:'official',status:'published'})).status,400);
  const result = await request('/api/admin/questions/new','PUT',draft);
  assert.equal(result.status,200);
  assert.equal((await request('/api/questions')).body.questions.length,0);
  assert.equal((await request('/api/admin')).body.questions[0].status,'draft');
  const id = result.body.id;
  assert.equal((await request('/api/admin/questions/'+id,'PUT',{...draft,status:'published'})).status,200);
  assert.equal((await request('/api/questions')).body.questions[0].id,id);
  const importPath = '/api/admin/questions/import';
  assert.equal((await request(importPath,'POST',{questions:[draft]})).status,409);
  const distinct = {...draft,prompt:'Qual é a raiz quadrada de dezesseis?'};
  assert.equal((await request(importPath,'POST',{questions:[distinct,{...draft,prompt:''}]})).status,400);
  assert.equal((await request('/api/admin')).body.questions.length,1);
  const imported = await request(importPath,'POST',{questions:[{...distinct,status:'published'}]});
  assert.equal(imported.status,200);
  assert.equal((await request('/api/admin')).body.questions.find(item => item.id === imported.body.ids[0]).status,'draft');
  assert.equal((await request('/api/questions')).body.questions.length,1);
  const formulas={...draft,prompt:'Que referência fixa a coluna e a linha de uma planilha?',
    subject:'Informática',topic:'Planilhas',alternatives:['A1','$A1','A$1','$A$1'],solution:3};
  assert.equal((await request('/api/admin/questions/new','PUT',formulas)).status,200);
  assert.equal((await request('/api/admin/questions/new','PUT',{
    ...formulas,prompt:'Assinale a opção com referência de planilha válida.',
    alternatives:['A1',' A1 ','A$1','$A$1']
  })).status,400);
  assert.equal((await request('/api/auth/logout','POST')).status,200);
  assert.equal((await request('/api/admin')).status,401);
});

test('Modo Banca, simulados e sobrevivência corrigem no servidor', async t => {
  const dataDir = await mkdtemp(join(tmpdir(),'aprovados-assessment-'));
  const app = await run(dataDir);
  t.after(async () => { await app.stop(); await rm(dataDir,{recursive:true,force:true}); });
  const request = app.client();
  const other = app.client();
  const root = '/api/assessments';
  assert.equal((await request(root+'?mode=board')).status,401);
  await request('/api/auth/demo','POST');
  await other('/api/auth/demo','POST');
  const create = await request(root,'POST',{mode:'board',board:'Cebraspe',penalty:true,count:5});
  assert.equal(create.status,200);
  const path = root + '/' + create.body.id;
  let session = (await request(path)).body;
  assert.equal((await other(path)).status,404);
  assert.equal(session.question.kind,'boolean');
  assert.equal(session.question.solution,undefined);
  assert.equal(session.penalty,true);
  const first = await request(path+'/answer','POST',{index:0,selection:0,correct:true,points:1000});
  assert.equal(first.status,200);
  assert.equal(first.body.index,1);
  assert.equal((await request(path+'/answer','POST',{index:0,selection:0})).status,409);
  const expected = first.body.feedback.correct ? 1 : -1;
  const resumed = (await request(path)).body;
  assert.equal(resumed.index,1);
  await request(path+'/answer','POST',{index:1,selection:null});
  const score = await request(path+'/finish','POST');
  assert.equal(score.body.result.score,expected);
  assert.equal(score.body.result.review[1].selection,null);
  assert.equal((await request(path+'/finish','POST')).body.result.score,expected);
  assert.equal((await request(root+'?mode=board&board=Cebraspe')).body.stats.count,1);
  const exam = (await request(root,'POST',{mode:'exam',count:3,minutes:1})).body.id;
  const examPath = root + '/' + exam;
  const answered = await request(examPath + '/answer','POST',{index:0,selection:0});
  assert.equal(answered.body.feedback,null);
  assert.equal((await request(examPath+'/finish','POST')).body.result.review.length,3);
  const survive = (await request(root,'POST',{mode:'survival'})).body.id;
  const ended = await request(root + '/' + survive + '/answer','POST',{index:0,selection:null});
  assert.equal(ended.body.finished,true);
  assert.equal((await request(root+'?mode=survival')).body.leaderboard.length,1);
});

function examplePdf(text) {
  const content = 'BT /F1 12 Tf 40 780 Td 16 TL ' + text.map(line => '(' + line + ') Tj T*').join(' ') + ' ET';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Length ' + Buffer.byteLength(content) + ' >>\nstream\n' + content + '\nendstream'
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = objects.map((item,index) => {
    const offset = Buffer.byteLength(pdf);
    pdf += (index + 1) + ' 0 obj\n' + item + '\nendobj\n';
    return offset;
  });
  const position = Buffer.byteLength(pdf);
  pdf += 'xref\n0 6\n0000000000 65535 f \n' + offsets.map(item => String(item).padStart(10,'0') + ' 00000 n \n').join('') +
    'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + position + '\n%%EOF\n';
  return Buffer.from(pdf).toString('base64');
}

test('Raio-X, revisões, Caminho até a Posse e anotações persistem por conta', async t => {
  const dataDir = await mkdtemp(join(tmpdir(),'aprovados-studies-'));
  const app = await run(dataDir,{PDF_PYTHON:process.env.TEST_PDF_PYTHON});
  t.after(async () => { await app.stop(); await rm(dataDir,{recursive:true,force:true}); });
  const request = app.client();
  const other = app.client();
  await request('/api/auth/demo','POST');
  await other('/api/auth/demo','POST');
  const notices = '/api/studies/notices';
  const text = 'CONTEUDO PROGRAMATICO\nLINGUA PORTUGUESA\n1. Concordância\n1.1 Sujeito composto\n2. Terminologia inédita';
  const preview = await request(notices+'/preview','POST',{text});
  assert.equal(preview.status,200);
  assert.equal(preview.body.items[1].subtopic,'Sujeito composto');
  if (process.env.TEST_PDF_PYTHON) {
    const pdf = examplePdf(['CONTEUDO PROGRAMATICO','LINGUA PORTUGUESA','1. Concordancia']);
    const parsed = await request(notices+'/preview','POST',{pdf});
    assert.equal(parsed.status,200);
    assert.equal(parsed.body.origin,'pdf');
    assert.equal(parsed.body.items[0].topic,'Concordancia');
  }
  const draft = {title:'Tribunal de exemplo',organization:'Órgão de teste',examDate:'2027-03-08',origin:'manual',
    syllabus:'Língua Portuguesa | Concordância\nLíngua Portuguesa | Conteúdo sem itens'};
  const saved = await request(notices,'POST',draft);
  assert.equal(saved.status,200);
  const path = notices+'/'+saved.body.id;
  assert.equal((await other(path)).status,404);
  const detail = (await request(path)).body;
  assert.equal(detail.topics[0].available,1);
  assert.equal(detail.topics[1].available,0);
  await request(path,'PUT',{...draft,syllabus:'Língua Portuguesa | Coesão'});
  assert.equal((await request(path)).body.current,2);
  assert.equal((await request(path+'?version=1')).body.topics.length,2);
  const goal = await request('/api/studies/goals','POST',{title:'Minha trilha',notice:saved.body.id,minutes:90,known:[],primary:true});
  assert.equal(goal.status,200);
  const goals = (await request('/api/studies/goals')).body.goals;
  assert.equal(goals[0].primary,true);
  assert.equal(goals[0].priorities[0].subject,'Língua Portuguesa');
  assert.equal(goals[0].milestones.length,12);
  assert.equal(goals[0].milestones[11].name,'Posse');
  assert.equal(goals[0].milestones[11].complete,false);
  const question = '/api/questions/q1';
  await request(question+'/answer','POST',{attempt:randomUUID(),selection:0});
  assert.equal((await request('/api/studies/review')).body.items[0].errors,1);
  await request('/api/studies/review','PUT',{subject:'Língua Portuguesa',topic:'Concordância'});
  assert.ok(Number((await request('/api/studies/review')).body.items[0].reviewed_at) > 0);
  await request('/api/studies/notes/q1','PUT',{note:'Conferir sujeito plural.'});
  assert.equal((await request('/api/questions?id=q1')).body.questions[0].note,'Conferir sujeito plural.');
  assert.equal((await other('/api/questions?id=q1')).body.questions[0].note,'');
  assert.ok((await request('/api/questions')).body.next > 0);
});

test('A jornada mostra os doze marcos antes de salvar o primeiro objetivo',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'aprovados-mapa-'));
  const app=await run(dir);
  t.after(async()=>{await app.stop();await rm(dir,{recursive:true,force:true});});
  const request=app.client();
  await request('/api/auth/demo','POST');
  const {journey}=await import('../public/expansion.js');
  const {state}=await import('../public/views.js');
  const previous={catalog:state.catalog,settings:state.settings};
  t.after(()=>Object.assign(state,previous));
  state.catalog=(await request('/api/catalog')).body;
  state.settings={theme:'system',journey:'map'};
  const route='/api/studies/goals';
  const empty=(await request(route)).body;
  assert.deepEqual(empty.goals,[]);
  assert.equal(empty.preview.milestones.length,12);
  assert.equal(empty.preview.milestones[0].current,true);
  assert.ok(empty.preview.milestones.every(stage=>!stage.complete));
  const map=(await request('/api/adventure')).body;
  const preview=journey(empty,undefined,new URLSearchParams(),map);
  assert.match(preview,/Vila dos Primeiros Passos/);
  assert.match(preview,/assets\/adventure\/vila\.webp/);
  assert.match(preview,/data-adventure-phase="questao"/);
  assert.match(preview,/data-adventure-phase="chefe"/);
  assert.match(preview,/href="#\/caminho\?modo=painel"/);
  state.settings.journey='summary';
  const panel=journey(empty);
  assert.match(panel,/Marcos da jornada/);
  assert.doesNotMatch(panel,/class="adventure-svg"/);
  const directMap=journey({goals:[],notices:[]},undefined,new URLSearchParams('modo=mapa'),map);
  assert.match(directMap,/class="adventure-svg"/);
  assert.match(directMap,/href="#\/caminho\?modo=mapa" data-journey-view="map" aria-current="page"/);
  const goal=await request(route,'POST',{title:'Preparação para tribunais',minutes:60});
  assert.equal(goal.status,200);
  const saved=(await request(route)).body;
  assert.equal(saved.preview,null);
  assert.equal(saved.goals[0].milestones[0].complete,true);
  assert.equal(saved.goals[0].milestones[1].current,true);
  assert.equal(saved.goals[0].milestones.at(-1).complete,false);
  const tracked=journey(saved,goal.body.id);
  assert.match(tracked,/Preparação para tribunais/);
  assert.match(tracked,/aria-current="step"[^]*Reconhecimento/);
  const directPanel=journey(saved,goal.body.id,new URLSearchParams('modo=painel'));
  assert.match(directPanel,/Marcos da jornada/);
  assert.doesNotMatch(directPanel,/class="adventure-svg"/);
  assert.ok(directPanel.includes('href="#/caminho/'+goal.body.id+'?modo=mapa"'));
});

test('Identidade visual usa SVG local e separa a landing do painel com dados reais',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'aprovados-visual-'));
  const app=await run(dir);
  t.after(async()=>{await app.stop();await rm(dir,{recursive:true,force:true});});
  const {glyphs}=await import('../public/assets/brand/lucide-icons.js');
  const {icon}=await import('../public/icons.js');
  const {home,state}=await import('../public/views.js');
  const previous={user:state.user,catalog:state.catalog,dashboard:state.dashboard,ranking:state.ranking};
  t.after(()=>Object.assign(state,previous));
  const shapes=/^(?:<(?:path|circle|line|polyline|polygon|rect|ellipse)\b[^>]*\/>)+$/;
  for(const [name,fragment] of Object.entries(glyphs)) assert.match(fragment,shapes,name);
  assert.match(icon('flag',17),/<svg [^>]*width="17"[^>]*><path/);
  const request=app.client();
  state.user=null;
  state.catalog=(await request('/api/catalog')).body;
  state.dashboard=(await request('/api/dashboard')).body;
  state.ranking=(await request('/api/ranking')).body;
  const landing=home();
  assert.match(landing,/class="dashboard dashboard-guest editorial-home"/);
  assert.match(landing,/href="#\/cadastro"/);
  assert.match(landing,/href="#\/treino\?subject=L%C3%ADngua%20Portuguesa"/);
  assert.match(landing,/href="#\/caminho\?modo=mapa"/);
  assert.doesNotMatch(landing,/Resumo do desempenho/);
  state.user=(await request('/api/auth/demo','POST')).body.user;
  state.dashboard=(await request('/api/dashboard')).body;
  const adventure=(await request('/api/adventure')).body;
  const insights=(await request('/api/study-insights?days=30')).body;
  const dashboard=home('', '', {adventure,insights});
  assert.match(dashboard,/Continuar jornada/);
  assert.match(dashboard,/aria-label="Regiões conquistadas"/);
  assert.ok(dashboard.includes('modo=mapa&mundo='+adventure.current));
  assert.doesNotMatch(dashboard,/Tempo respondendo/);
  assert.match(dashboard,/Atividade de estudo/);
  assert.equal((dashboard.match(/<meter /g)??[]).length,state.dashboard.week.length);
  for(const [asset,type] of [['manrope.woff2','font/woff2'],['ibm-plex-mono.woff2','font/woff2'],['aprovinho-estudo.webp','image/webp'],['aprovinho-jornada.webp','image/webp']]) {
    const response=await fetch(app.base+'/assets/brand/'+asset,{method:'HEAD'});
    assert.equal(response.status,200);
    assert.equal(response.headers.get('Content-Type'),type);
  }
});

test('Aventura persiste vitórias, derrota, estrelas, medalha, fases e descoberta por conta',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'aprovados-aventura-'));
  const app=await run(dir);
  const fixture=new DatabaseSync(join(dir,'aprovados.sqlite'));
  t.after(async()=>{fixture.close();await app.stop();await rm(dir,{recursive:true,force:true});});
  const request=app.client(),guest=app.client();
  const map=async()=>{const result=await request('/api/adventure');assert.equal(result.status,200);return result.body;};
  const world=async id=>(await map()).worlds.find(item=>item.id===id);
  const start=(region,stage)=>request('/api/adventure/'+region+'/start','POST',{stage});
  const credentials={email:'aventura@example.test',password:'Senha de teste forte 2026!'};
  const enrollment={...credentials,name:'Jogadora de teste',username:'teste-aventura',confirmPassword:credentials.password,
    accepted:true,policyVersion:'2026-12-07'};
  const registered=await request('/api/auth/register','POST',enrollment);
  assert.equal(registered.status,200);
  const uid=registered.body.user.id;
  await request('/api/auth/verify','POST',{token:await tokenFromMail(dir,'confirmar-email')});
  assert.equal((await guest('/api/adventure/vila/start','POST',{stage:'questao'})).status,401);
  assert.equal((await guest('/api/adventure')).body.worlds.length,14);
  assert.equal((await start('floresta','chefe')).status,403);
  assert.equal((await start('vila','aprendiz')).status,403);
  assert.equal((await request('/api/adventure/biblioteca/discover','POST')).status,403);

  const snapshot=fixture.prepare('SELECT items FROM assessments WHERE id=?');
  async function play(region,stage,{win=true}={}) {
    const started=await start(region,stage);
    assert.equal(started.status,200,JSON.stringify(started.body));
    const id=started.body.id;
    const items=JSON.parse(snapshot.get(id).items);
    const route='/api/assessments/'+id;
    assert.equal((await guest(route)).status,401);
    let result=(await request(route)).body;
    assert.equal(result.question.solution,undefined);
    for(const [index,item] of items.entries()) {
      const valid=item.accepted??[item.solution];
      const selection=win?valid[0]:null;
      const response=await request(route+'/answer','POST',{index,selection});
      assert.equal(response.status,200,JSON.stringify(response.body));
      result=response.body;
    }
    assert.equal(result.finished,true);
    assert.equal(result.adventure.stars,win?3:0);
    return id;
  }
  await play('vila','questao',{win:false});
  assert.equal((await world('vila')).stages[1].status,'locked');
  const [left,right]=await Promise.all([start('vila','questao'),start('vila','questao')]);
  assert.equal(left.body.id,right.body.id);
  assert.equal((await world('vila')).stages[0].status,'active');
  await play('vila','questao');
  const reward=fixture.prepare('SELECT xp,coins FROM adventure_rewards WHERE user_id=? AND world=? AND stage=?');
  assert.equal(reward.get(uid,'vila','questao').xp,25);
  const repeat=await play('vila','questao');
  await request('/api/assessments/'+repeat+'/finish','POST');
  assert.equal(fixture.prepare('SELECT COUNT(*) AS n FROM adventure_rewards WHERE user_id=?').get(uid).n,1);
  const stages=(await world('vila')).stages.slice(1).map(item=>item.id);
  for(const stage of stages) await play('vila',stage);
  assert.equal((await world('vila')).cleared,true);
  assert.ok(fixture.prepare('SELECT code FROM earned_achievements WHERE user_id=? AND code=?').get(uid,'adventure-vila'));
  assert.equal((await map()).current,'floresta');
  assert.equal((await world('biblioteca')).discovered,false);
  assert.equal((await request('/api/adventure/biblioteca/discover','POST')).status,200);
  assert.equal((await world('biblioteca')).unlocked,true);
  assert.equal((await request('/api/auth/logout','POST')).status,200);
  assert.equal((await map()).totalStars,0);
  assert.equal((await request('/api/auth/login','POST',credentials)).status,200);
  assert.equal((await map()).totalStars,18);
  assert.equal((await world('biblioteca')).discovered,true);
  const notice=await request('/api/studies/notices','POST',{title:'Edital para o mundo específico',
    syllabus:'Direito Penal | Teoria do crime\nTecnologia da Informação | Banco de dados'});
  assert.equal(notice.status,200);
  const goal=await request('/api/studies/goals','POST',{title:'Objetivo de teste',minutes:60,notice:notice.body.id});
  assert.equal(goal.status,200);
  const custom=(await request('/api/adventure?goal='+goal.body.id)).body;
  assert.equal(custom.worlds.find(item=>item.id==='ilhas').stages[0].title,'Direito Penal');
  assert.ok(custom.worlds.find(item=>item.id==='fortaleza').stages.some(item=>item.title==='Banco de dados'&&item.count>0));
  for(const region of (await map()).worlds.filter(item=>!item.secret)) {
    assert.ok(region.stages.every(item=>item.count>0),region.name);
  }

  // Open distant regions without replaying previously tested progression for every study topic.
  const earlier=['floresta','montanhas','constituicao','cidade','deserto','ilhas','fortaleza','planicie'];
  for(const region of earlier.concat('castelo')) {
    const id=randomUUID();
    const stage=region==='castelo'?'estrategia':'chefe';
    const scope=['ilhas','fortaleza'].includes(region)?goal.body.id:'';
    fixture.prepare(`INSERT INTO assessments (id,user_id,mode,items,start_at,due_at,item_at,finish_at)
      VALUES (?,?,'exam','[]',1,2,1,1)`).run(id,uid);
    fixture.prepare(`INSERT INTO adventure_runs (assessment_id,user_id,scope,goal_id,world,stage,pass_rate,xp,coins,stars,best_rate,created_at)
      VALUES (?,?,?,?,?,?,67,0,0,3,100,1)`).run(id,uid,scope,goal.body.id,region,stage);
  }
  const duel=await start('planicie','duelo-ia');
  assert.equal(duel.status,200,JSON.stringify(duel.body));
  assert.equal(duel.body.route,'duelo');
  const battle='/api/battles/'+duel.body.id;
  const row=fixture.prepare('SELECT items FROM battles WHERE id=?').get(duel.body.id);
  const {opponents,botMove}=await import('../server/opponents.js');
  const luma=opponents.find(item=>item.id==='luma');
  const items=JSON.parse(row.items);
  const seed=Array.from({length:100},(_,index)=>'adventure-'+index).find(candidate=>items.some((item,round)=>
    !item.accepted.includes(botMove(luma,item,candidate,round,22000).selection)));
  assert.ok(seed);
  fixture.prepare('UPDATE battles SET bot_seed=? WHERE id=?').run(seed,duel.body.id);
  for(const [round,item] of items.entries()) {
    fixture.prepare('UPDATE battles SET closes_at=? WHERE id=?').run(Date.now()+600,duel.body.id);
    assert.equal((await request(battle+'/answer','POST',{round,selection:item.accepted[0]})).status,200);
    expireArenaPhase(fixture,duel.body.id);
    await request(battle);
  }
  assert.equal((await request(battle)).body.adventure.stars,3);
  const intensive=await start('castelo','intensivao');
  assert.equal(intensive.status,200,JSON.stringify(intensive.body));
  assert.equal(intensive.body.route,'intensivao');
  const plan='/api/intensive/'+intensive.body.id;
  for(let stage=0;stage<6;stage++) {
    const advance=await request(plan+'/advance','POST',{stage});
    assert.equal(advance.status,200,JSON.stringify(advance.body));
    if(advance.body.assessment) {
      const route='/api/assessments/'+advance.body.assessment;
      for(const [index,item] of JSON.parse(snapshot.get(advance.body.assessment).items).entries()) {
        assert.equal((await request(route+'/answer','POST',{index,selection:item.accepted[0]})).status,200);
      }
      assert.equal((await request(plan+'/advance','POST',{stage})).status,200);
    }
  }
  assert.equal((await request(plan)).body.adventure.stars,3);
  for(const asset of ['atlas','vila','floresta','montanhas','constituicao','cidade','deserto','ilhas','fortaleza','planicie','castelo',
    'biblioteca','templo','bancas','torre','guardiao-vila','guardiao-castelo']) {
    const response=await fetch(app.base+'/assets/adventure/'+asset+'.webp',{method:'HEAD'});
    assert.equal(response.status,200,asset);
    assert.equal(response.headers.get('Content-Type'),'image/webp');
  }
});

test('Batalha 1×1 sincroniza jogadores, controla o tempo e registra o resultado', async t => {
  const dataDir = await mkdtemp(join(tmpdir(),'aprovados-battle-'));
  const app = await run(dataDir);
  const fixtures = new DatabaseSync(join(dataDir,'aprovados.sqlite'));
  t.after(async () => { fixtures.close(); await app.stop(); await rm(dataDir,{recursive:true,force:true}); });
  const one = app.client();
  const two = app.client();
  const spectator = app.client();
  const signup = await one('/api/auth/demo','POST');
  await two('/api/auth/demo','POST');
  await spectator('/api/auth/demo','POST');
  assert.equal((await one('/api/battles/queue','POST')).body.waiting,true);
  const {id} = (await two('/api/battles/queue','POST')).body;
  const match = '/api/battles/' + id;
  assert.ok(id);
  fixtures.prepare('UPDATE battles SET arena_phase=NULL,closes_at=created_at+round_ms WHERE id=?').run(id);
  assert.equal((await spectator(match)).status,404);
  const first = (await one(match)).body;
  assert.equal(first.question.id,(await two(match)).body.question.id);
  assert.equal(first.question.solution,undefined);
  const socket = net.connect(new URL(app.base).port,'127.0.0.1');
  socket.setTimeout(5000,() => socket.destroy());
  t.after(() => socket.destroy());
  await once(socket,'connect');
  socket.write('GET /api/battles/socket HTTP/1.1\r\nHost: localhost\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n' +
    'Origin: http://localhost:3000\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: ' + randomBytes(16).toString('base64') + '\r\nCookie: ' + signup.cookie + '\r\n\r\n');
  const [handshake] = await once(socket,'data');
  assert.match(handshake.toString(),/101 Switching Protocols/);
  const frame = once(socket,'data');
  assert.equal((await one(match+'/answer','POST',{round:0,selection:0,points:99999})).body.waiting,true);
  assert.match((await frame)[0].toString(),/change/);
  socket.destroy();
  assert.equal((await one(match+'/answer','POST',{round:0,selection:0})).status,409);
  assert.equal((await two(match+'/answer','POST',{round:0,selection:0})).body.round,1);
  fixtures.prepare('UPDATE battles SET closes_at=? WHERE id=?').run(Date.now()-20,id);
  assert.equal((await one(match)).body.round,2);
  for (let round = 2; round < 5; round += 1) {
    const current = (await one(match)).body;
    const {solution} = fixtures.prepare('SELECT solution FROM questions WHERE id=?').get(current.question.id);
    const wrong = (solution + 1) % current.question.alternatives.length;
    await two(match+'/answer','POST',{round,selection:wrong});
    await one(match+'/answer','POST',{round,selection:solution});
  }
  const result = (await one(match)).body;
  assert.equal(result.finished,true);
  assert.equal(result.outcome,'Vitória');
  assert.ok(result.score < 100);
  assert.equal((await one('/api/battles')).body.history[0].id,id);
});

test('Roleta sincroniza a categoria e o relógio e preserva a correção antes da rodada seguinte',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'aprovados-roleta-'));
  const app=await run(dir);
  const fixture=new DatabaseSync(join(dir,'aprovados.sqlite'));
  t.after(async()=>{fixture.close();await app.stop();await rm(dir,{recursive:true,force:true});});
  const {battleScreen}=await import('../public/arena-presentation.js');
  const first=app.client(),second=app.client(),outside=app.client();
  for(const client of [first,second,outside]) await client('/api/auth/demo','POST');
  fixture.exec(`UPDATE questions SET status='archived' WHERE id NOT IN (
    SELECT id FROM (SELECT id FROM questions WHERE subject='Língua Portuguesa' ORDER BY id LIMIT 2) p
    UNION ALL SELECT id FROM (SELECT id FROM questions WHERE subject='Matemática' ORDER BY id LIMIT 2) m
  )`);
  const body={mode:'lightning'};
  await first('/api/battles/queue','POST',body);
  const {id}=(await second('/api/battles/queue','POST',body)).body;
  const route='/api/battles/'+id;
  const ready=(await first(route)).body;
  assert.equal(ready.phase,'ready');
  assert.deepEqual(ready.categories,['Língua Portuguesa','Matemática']);
  assert.equal(ready.question,null);
  assert.equal(ready.category,null);
  assert.match(battleScreen(ready,'Duelo',true),/Girar roleta.*Qual tema vem aí/s);
  assert.equal((await outside(route+'/spin','POST',{round:0})).status,404);
  assert.equal((await first(route+'/answer','POST',{round:0,selection:0})).body.selection,null);
  const started=await Promise.all([first,second].map(client=>client(route+'/spin','POST',{round:0,category:'Inválida'})));
  assert.ok(started.every(response=>response.status===200));
  const [one,two]=started.map(response=>response.body);
  assert.equal(one.phase,'spinning');
  assert.equal(one.question,null);
  assert.equal(one.category,two.category);
  assert.equal(one.deadline,two.deadline);
  const q=await enterArenaRound(first,fixture,id);
  assert.equal(q.question.id,(await second(route)).body.question.id);
  assert.equal(q.category,q.question.subject);
  assert.equal(q.category,one.category);
  assert.ok(q.deadline-q.serverNow>=11900);
  assert.equal(q.question.solution,undefined);
  const correct=fixture.prepare('SELECT solution FROM questions WHERE id=?').get(q.question.id).solution;
  const wrong=(correct+1)%q.question.alternatives.length;
  const submitted=(await first(route+'/answer','POST',{round:0,selection:correct,points:9999})).body;
  assert.equal(submitted.waiting,true);
  assert.equal(submitted.score,0);
  assert.equal((await first(route+'/answer','POST',{round:0,selection:correct})).status,409);
  const mistake=(await second(route+'/answer','POST',{round:0,selection:wrong})).body;
  assert.equal(mistake.phase,'reveal');
  assert.equal(mistake.feedback.correct,false);
  assert.equal(mistake.feedback.own,wrong);
  assert.ok(mistake.feedback.accepted.includes(correct));
  assert.match(battleScreen(mistake,'Duelo',true),/Quase!.*is-wrong/s);
  const reveal=(await first(route)).body;
  assert.equal(reveal.phase,'reveal');
  assert.equal(reveal.feedback.correct,true);
  assert.equal(reveal.score,reveal.feedback.points);
  assert.ok(reveal.score>=10 && reveal.score<=14);
  assert.ok(reveal.deadline-reveal.serverNow>3500);
  assert.match(battleScreen(reveal,'Duelo',true),/Resposta certa!/);
  assert.match(battleScreen(reveal,'Duelo',true),/mood-(right|hard)/);
  assert.doesNotMatch(battleScreen(reveal,'Duelo',false),/arena-nimbo/);
  expireArenaPhase(fixture,id);
  assert.equal((await first(route)).body.phase,'ready');
  expireArenaPhase(fixture,id);
  const automatic=(await second(route)).body;
  assert.equal(automatic.phase,'spinning');
  assert.ok(automatic.categories.includes(automatic.category));
  await enterArenaRound(first,fixture,id);
  expireArenaPhase(fixture,id);
  const expired=(await first(route)).body;
  assert.equal(expired.phase,'reveal');
  assert.equal(expired.feedback.own,null);
  assert.ok(expired.feedback.accepted.length);
  assert.match(battleScreen(expired,'Duelo',true),/Tempo esgotado/);
  expireArenaPhase(fixture,id);
  await enterArenaRound(first,fixture,id);
  expireArenaPhase(fixture,id);
  await first(route);
  expireArenaPhase(fixture,id);
  const win=(await first(route)).body;
  const loss=(await second(route)).body;
  assert.equal(win.outcome,'Vitória');
  assert.equal(loss.outcome,'Derrota');
  assert.equal(win.score,reveal.score);
  assert.equal(win.review.length,3);
  assert.match(battleScreen(win,'Duelo',true),/Vitória!/);
  assert.match(battleScreen(loss,'Duelo',true),/Fim de jogo/);
  const training=(await first('/api/bot-games','POST',{opponent:'luma',count:3,seconds:8})).body.id;
  const trainingReady=(await first('/api/battles/'+training)).body;
  assert.equal(trainingReady.phase,'ready');
  const trainingQuestion=await enterArenaRound(first,fixture,training);
  assert.equal(trainingQuestion.category,trainingQuestion.question.subject);
  await first('/api/battles/'+training+'/leave','POST');

  await first('/api/battles/queue','POST',body);
  const tieId=(await second('/api/battles/queue','POST',body)).body.id;
  const tieRoute='/api/battles/'+tieId;
  for (let round=0;round<3;round++) {
    await enterArenaRound(first,fixture,tieId);
    expireArenaPhase(fixture,tieId);
    assert.equal((await first(tieRoute)).body.phase,'reveal');
    expireArenaPhase(fixture,tieId);
  }
  const tie=(await first(tieRoute)).body;
  assert.equal(tie.outcome,'Empate');
  assert.match(battleScreen(tie,'Duelo',true),/Empate!/);
});

test('Feed, moderação e Arena respeitam amizades, bloqueios e inscrições', async t => {
  const dataDir = await mkdtemp(join(tmpdir(),'aprovados-social-'));
  const email = 'staff@example.test';
  const password = 'Senha exclusiva da equipe de teste 2.';
  const app = await run(dataDir,{ADMIN_NAME:'Equipe de teste',ADMIN_EMAIL:email,ADMIN_USERNAME:'equipe',ADMIN_PASSWORD:password});
  t.after(async () => { await app.stop(); await rm(dataDir,{recursive:true,force:true}); });
  const one = app.client();
  const two = app.client();
  const staff = app.client();
  const a = (await one('/api/auth/demo','POST')).body.user;
  const b = (await two('/api/auth/demo','POST')).body.user;
  assert.equal((await staff('/api/auth/login','POST',{email,password})).status,200);
  assert.equal((await two('/api/admin/users')).status,403);
  assert.equal((await staff('/api/admin/users')).body.metrics.total,1);
  assert.equal((await staff('/api/admin/contests','POST',{name:'Concurso de integração',career:'administrativa',
    description:'Trilha criada pelo teste.',positions:['Analista']})).status,200);
  const post = await one('/api/social/posts','POST',{content:'Revisei porcentagem hoje.'});
  assert.equal(post.status,200);
  const postPath = '/api/social/posts/' + post.body.id;
  assert.equal((await two(postPath+'/comments','POST',{content:'Boa revisão!'})).status,200);
  assert.equal((await two(postPath+'/like','PUT',{liked:true})).status,200);
  assert.equal(Number((await one('/api/social')).body.posts[0].likes),1);
  assert.equal((await two(postPath+'/report','POST',{reason:'Revisão administrativa de teste.'})).status,200);
  const reports = await staff('/api/social/moderation');
  assert.equal(reports.body.reports.length,1);
  assert.equal((await staff('/api/social/moderation/'+reports.body.reports[0].id,'DELETE')).status,200);
  const links = '/api/social/links/';
  await one(links + b.id,'PUT',{kind:'friend',active:true});
  assert.equal((await two(links + a.id,'PUT',{kind:'accepted',active:true})).status,200);
  const invite = await one('/api/arena/challenges','POST',{target:b.id});
  assert.equal(invite.status,200);
  assert.equal((await two('/api/arena/challenges/'+invite.body.id,'POST',{accept:false})).status,200);
  const tournament = await one('/api/arena','POST',{name:'Arena privada de teste',capacity:2,private:true});
  assert.equal(tournament.status,200);
  const path = '/api/arena/'+tournament.body.id;
  assert.equal((await two(path)).status,404);
  const code = (await one(path)).body.event.code;
  assert.equal((await two('/api/arena/join-code','POST',{code})).status,200);
  assert.equal((await two(path+'/start','POST')).status,403);
  assert.equal((await one(path+'/start','POST')).status,200);
  const match = (await one(path+'/play','POST')).body.id;
  assert.ok(match);
  assert.equal((await two(path+'/play','POST')).body.id,match);
  const fixtures = new DatabaseSync(join(dataDir,'aprovados.sqlite'));
  for (let round=0;round<5;round+=1) {
    const current = await enterArenaRound(one,fixtures,match);
    const {solution} = fixtures.prepare('SELECT solution FROM questions WHERE id=?').get(current.question.id);
    await two('/api/battles/'+match+'/answer','POST',{round,selection:(solution+1)%current.question.alternatives.length});
    await one('/api/battles/'+match+'/answer','POST',{round,selection:solution});
    expireArenaPhase(fixtures,match);
    await one('/api/battles/'+match);
  }
  fixtures.close();
  assert.equal((await one(path)).body.event.phase,'complete');
  assert.equal((await two(path)).body.fixtures[0].winner,a.id);
  assert.equal((await one('/api/ranking?metric=wins')).body.players[0].score,1);
  assert.equal((await two(links+a.id,'PUT',{kind:'block',active:true})).status,200);
  assert.equal((await two('/api/social')).body.posts.length,0);
  assert.equal((await two(postPath+'/like','PUT',{liked:true})).status,404);
  const group = await one('/api/groups','POST',{name:'Revisão em SP',description:'Estudo em grupo sobre raciocínio.',career:'tribunais',specialty:'region',value:'SP'});
  assert.equal(group.status,200);
  assert.equal((await one('/api/groups')).body.groups.find(row => row.id === group.body.id).joined,1);
  assert.equal((await staff('/api/groups')).body.groups.some(row => row.id === group.body.id),false);
});

test('Recompensas não duplicam e o tutor exige referências e revisão humana', async t => {
  const dataDir = await mkdtemp(join(tmpdir(),'aprovados-rewards-'));
  const calls=[];
  const mock = createServer((req,res) => {
    const chunks = [];
    req.on('data',chunk => chunks.push(chunk));
    req.on('end',() => {
      const body = JSON.parse(Buffer.concat(chunks));
      calls.push(JSON.parse(body.messages[1].content));
      const draft = JSON.stringify({prompt:'Qual é a metade de oitenta?',alternatives:['40','30','20','10'],solution:0,
        explanation:'Oitenta dividido por dois é quarenta.'});
      const content = body.response_format ? draft : 'A média soma os valores e divide pela quantidade.';
      res.end(JSON.stringify({choices:[{message:{content}}]}));
    });
  });
  mock.listen(0,'127.0.0.1');
  await once(mock,'listening');
  const app = await run(dataDir,{TUTOR_API_URL:'http://127.0.0.1:'+mock.address().port,TUTOR_API_KEY:'fixture',TUTOR_MODEL:'teste',
    ADMIN_NAME:'Admin de teste',ADMIN_EMAIL:'admin@example.test',ADMIN_USERNAME:'equipe',ADMIN_PASSWORD:'Senha longa para tutor 123.'});
  t.after(async () => { await app.stop(); await new Promise(resolve => mock.close(resolve)); await rm(dataDir,{recursive:true,force:true}); });
  const request = app.client();
  const staff = app.client();
  await request('/api/auth/demo','POST');
  assert.equal((await request('/api/challenges/daily/claim','POST')).status,400);
  for (const [question,selection] of [['q1',2],['q2',0],['q3',0]]) {
    assert.equal((await request('/api/questions/'+question+'/answer','POST',{attempt:randomUUID(),selection})).body.correct,true);
  }
  assert.equal((await request('/api/challenges/daily/claim','POST')).status,200);
  assert.equal((await request('/api/challenges/daily/claim','POST')).status,409);
  assert.equal((await request('/api/challenges')).body.coins,10);
  assert.equal((await request('/api/session')).body.user.xp,65);
  assert.equal((await request('/api/tutor')).body.configured,true);
  assert.match((await request('/api/tutor/ask','POST',{subject:'Matemática',question:'Como calcular a média?'})).body.answer,/divide/);
  assert.equal((await request('/api/tutor/ask','POST',{questionId:'q19',question:'Como resolver esta questão?'})).status,403);
  assert.match((await request('/api/tutor/ask','POST',{question:'Qual assunto devo revisar?',personalize:true,
    history:[{role:'user',text:'Quero uma revisão.'}]})).body.answer,/divide/);
  assert.ok(calls.at(-1).activity.disciplines.some(row=>row.subject==='Língua Portuguesa'&&row.samples===3));
  assert.equal(calls.at(-1).history[0].text,'Quero uma revisão.');
  assert.equal(calls.at(-1).activity.email,undefined);
  assert.equal((await request('/api/tutor/ask','POST',{subject:'Direito Constitucional',question:'O que diz a Constituição?' })).status,422);
  await staff('/api/auth/login','POST',{email:'admin@example.test',password:'Senha longa para tutor 123.'});
  const generated = await staff('/api/tutor/draft','POST',{subject:'Matemática',topic:'Operações',difficulty:'Fácil',kind:'multiple'});
  assert.equal(generated.body.draft.status,'draft');
  assert.equal((await staff('/api/admin/questions/import','POST',{questions:[generated.body.draft]})).status,200);
  const draft = {prompt:'Quanto vale o triplo de onze?',alternatives:['Onze','Vinte e dois','Trinta e três'],solution:2,explanation:'Três vezes onze é trinta e três.',
    subject:'Matemática',topic:'Operações',difficulty:'Fácil',kind:'multiple',source:'Material autoral de teste',origin:'ai',status:'published'};
  assert.equal((await staff('/api/admin/questions/new','PUT',draft)).status,400);
  assert.equal((await staff('/api/admin/questions/new','PUT',{...draft,validated:true})).status,200);
});

test('Dois cadastros reais de teste concluem o fluxo social, duelo, XP, feed e mascote',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'aprovados-social-real-'));
  const app=await run(dir);
  t.after(async()=>{await app.stop();await rm(dir,{recursive:true,force:true});});
  const a=app.client(), b=app.client(), outsider=app.client();
  const password='Uma senha de teste 365!';
  const register=async (request,username)=>{
    const body={name:'Conta ' + username,username,email:username+'@example.test',password,confirmPassword:password,accepted:true,policyVersion:'2026-12-07'};
    assert.equal((await request('/api/auth/register','POST',body)).status,200);
    await request('/api/auth/logout','POST');
    return (await request('/api/auth/login','POST',{identifier:username,password})).body.user;
  };
  const one=await register(a,'candidato-um');
  const two=await register(b,'candidato-dois');
  const stranger=await register(outsider,'candidato-tres');
  assert.equal((await a('/api/social?q=candidato-dois')).body.search[0].id,two.id);
  assert.equal((await a('/api/social?q='+two.id)).body.search[0].id,two.id);
  const settings={profile:'public',presence:'friends',stats:'friends',ranking:true,autoShare:true};
  await a('/api/profile','PATCH',{name:'Conta candidato-um',bio:'Preferência privada antes da amizade',career:'tribunais',subjects:['Matemática']});
  assert.equal((await a('/api/social/privacy','PUT',settings)).status,200);
  assert.equal((await b('/api/social/profiles/'+one.id)).body.profile.stats,undefined);
  assert.deepEqual((await b('/api/social/profiles/'+one.id)).body.profile.subjects,[]);
  await a('/api/social/links/'+two.id,'PUT',{kind:'friend',active:true});
  const initial=(await b('/api/notifications')).body;
  assert.equal(initial.unread,1);
  assert.equal((await outsider('/api/notifications/read','PUT',{id:initial.items[0].id})).status,200);
  assert.equal((await b('/api/notifications')).body.unread,1);
  await b('/api/notifications/read','PUT',{id:initial.items[0].id});
  await b('/api/social/links/'+one.id,'PUT',{kind:'accepted',active:true});
  await a('/api/social/presence','POST');
  assert.equal((await b('/api/social/profiles/'+one.id+'?compare=1')).body.profile.presence.online,true);
  assert.deepEqual((await b('/api/social/profiles/'+one.id)).body.profile.subjects,['Matemática']);
  assert.equal((await outsider('/api/social/profiles/'+one.id)).body.profile.presence,null);
  const request=(await a('/api/arena/challenges','POST',{target:two.id})).body.id;
  assert.ok((await b('/api/notifications')).body.items.some(item=>item.category==='match'));
  const id=(await b('/api/arena/challenges/'+request,'POST',{accept:true})).body.id;
  const path='/api/battles/'+id;
  assert.equal((await outsider(path)).status,404);
  const fixture=new DatabaseSync(join(dir,'aprovados.sqlite'));
  for (let i=0;i<5;i+=1) {
    const first=await enterArenaRound(a,fixture,id);
    const second=(await b(path)).body;
    assert.equal(first.question.id,second.question.id);
    assert.equal(first.question.solution,undefined);
    const {solution}=fixture.prepare('SELECT solution FROM questions WHERE id=?').get(first.question.id);
    await a(path+'/answer','POST',{round:i,selection:solution});
    await b(path+'/answer','POST',{round:i,selection:(solution+1)%first.question.alternatives.length});
    expireArenaPhase(fixture,id);
    await a(path);
  }
  fixture.close();
  assert.equal((await a(path)).body.reward,30);
  assert.equal((await a('/api/session')).body.user.xp,30);
  assert.equal((await a('/api/battles')).body.history[0].id,id);
  assert.ok((await b('/api/social?filter=friends')).body.posts.some(post=>post.milestone==='Primeira vitória multiplayer'));
  assert.ok(!(await outsider('/api/social')).body.posts.some(post=>post.milestone==='Primeira vitória multiplayer'));
  const share=await a('/api/social/share','POST',{type:'battle',id,audience:'friends'});
  assert.equal(share.status,200);
  assert.equal((await outsider('/api/social/posts/'+share.body.id+'/reaction','PUT',{emoji:'👏'})).status,404);
  await b('/api/social/posts/'+share.body.id+'/reaction','PUT',{emoji:'👏'});
  assert.ok((await a('/api/notifications')).body.items.some(item=>item.category==='reaction'));
  assert.equal((await a('/api/challenges/daily/claim','POST')).status,200);
  const purchases=await Promise.all([1,2].map(()=>a('/api/mascot/shop/aurora','POST')));
  assert.deepEqual(purchases.map(response=>response.status).sort(),[200,409]);
  assert.equal((await a('/api/mascot/equip/background','PUT',{item:'aurora'})).status,200);
  await a('/api/auth/logout','POST');
  await a('/api/auth/login','POST',{identifier:'candidato-um',password});
  const mascot=(await a('/api/mascot')).body;
  assert.equal(mascot.equipped.background,'aurora');
  assert.equal(mascot.coins,0);
  assert.equal((await a('/api/social/privacy','PUT',{...settings,profile:'private'})).status,200);
  assert.equal((await b('/api/social/profiles/'+one.id)).status,404);
  await a('/api/social/privacy','PUT',settings);
  await b('/api/social/links/'+one.id,'PUT',{kind:'block',active:true});
  assert.equal((await b('/api/social/profiles/'+one.id)).status,404);
  assert.equal((await a('/api/arena/challenges','POST',{target:two.id})).status,403);
  assert.equal((await outsider('/api/social/profiles/'+stranger.id)).status,200);
});

test('Sala de três jogadores, grupo privado, desafio com prazo e temporada preservam permissões e resultados',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'aprovados-party-'));
  const app=await run(dir);
  t.after(async()=>{await app.stop();await rm(dir,{recursive:true,force:true});});
  const a=app.client(),b=app.client(),c=app.client(),d=app.client();
  const one=(await a('/api/auth/demo','POST')).body.user;
  const two=(await b('/api/auth/demo','POST')).body.user;
  const three=(await c('/api/auth/demo','POST')).body.user;
  await d('/api/auth/demo','POST');
  const code=(await a('/api/rooms','POST',{name:'Sprint de revisão',mode:'lightning',capacity:3})).body.code;
  const room='/api/rooms/'+code;
  assert.equal((await b(room+'/join','POST')).status,200);
  assert.equal((await c(room+'/join','POST')).status,200);
  assert.equal((await d(room+'/join','POST')).status,400);
  assert.equal((await b(room+'/start','POST')).status,403);
  const match=(await a(room+'/start','POST')).body.id;
  assert.equal((await d('/api/battles/'+match)).status,404);
  const fixture=new DatabaseSync(join(dir,'aprovados.sqlite'));
  const state=await enterArenaRound(a,fixture,match);
  assert.equal(state.total,3);
  assert.equal(state.ranking.length,3);
  assert.equal(state.question.id,(await c('/api/battles/'+match)).body.question.id);
  await c('/api/battles/'+match+'/leave','POST');
  for (let round=0;round<3;round+=1) {
    const running=await enterArenaRound(a,fixture,match);
    const key=fixture.prepare('SELECT solution FROM questions WHERE id=?').get(running.question.id).solution;
    await a('/api/battles/'+match+'/answer','POST',{round,selection:key});
    await b('/api/battles/'+match+'/answer','POST',{round,selection:(key+1)%running.question.alternatives.length});
    expireArenaPhase(fixture,match);
    await a('/api/battles/'+match);
  }
  assert.equal((await c('/api/battles/'+match)).body.left,true);
  const survival=(await a('/api/rooms','POST',{name:'Ronda de resistência',mode:'survival',capacity:3})).body.code;
  for (const client of [b,c]) await client('/api/rooms/'+survival+'/join','POST');
  const survivalMatch=(await a('/api/rooms/'+survival+'/start','POST')).body.id;
  const survivalPath='/api/battles/'+survivalMatch;
  const opening=await enterArenaRound(a,fixture,survivalMatch);
  const right=fixture.prepare('SELECT solution FROM questions WHERE id=?').get(opening.question.id).solution;
  for (const client of [a,b]) await client(survivalPath+'/answer','POST',{round:0,selection:right});
  await c(survivalPath+'/answer','POST',{round:0,selection:(right+1)%opening.question.alternatives.length});
  assert.equal((await c(survivalPath)).body.eliminated,true);
  assert.equal((await a(survivalPath)).body.finished,false);
  expireArenaPhase(fixture,survivalMatch);
  const second=await enterArenaRound(a,fixture,survivalMatch);
  const secondRight=fixture.prepare('SELECT solution FROM questions WHERE id=?').get(second.question.id).solution;
  await a(survivalPath+'/answer','POST',{round:1,selection:secondRight});
  await b(survivalPath+'/answer','POST',{round:1,selection:(secondRight+1)%second.question.alternatives.length});
  expireArenaPhase(fixture,survivalMatch);
  const survivalResult=(await a(survivalPath)).body;
  assert.equal(survivalResult.outcome,'Vitória');
  assert.equal(survivalResult.reward,0);
  const group=(await a('/api/groups','POST',{name:'Grupo privado de revisão',career:'tribunais',description:'Discussão moderada de estudos.',
    visibility:'private',emblem:'star',weeklyGoal:20})).body.id;
  const base='/api/groups/'+group;
  assert.ok(group);
  assert.equal((await b(base+'/messages','POST',{content:'Outra mensagem.'})).status,403);
  assert.equal((await b(base,'PUT',{joined:true})).body.pending,true);
  assert.equal((await a(base+'/members/'+two.id,'PUT',{action:'approve'})).status,200);
  assert.equal((await b(base+'/messages','POST',{content:'Revisão organizada.'})).status,200);
  assert.equal((await a(base)).body.messages[0].content,'Revisão organizada.');
  assert.equal((await d(base)).body.messages.length,0);
  const event=(await a('/api/events','POST',{title:'Sprint de acertos',metric:'correct',group,players:[two.id],endsAt:new Date(Date.now()+120000).toISOString()})).body.id;
  assert.ok(event);
  assert.equal((await c('/api/events/'+event)).status,404);
  await b('/api/events/'+event,'PUT',{accept:true});
  await a('/api/questions/q1/answer','POST',{attempt:randomUUID(),selection:2});
  assert.equal((await a('/api/events/'+event)).body.standings[0].score,1);
  fixture.prepare('UPDATE study_events SET ends_at=? WHERE id=?').run(Date.now(),event);
  assert.equal((await a('/api/events/'+event)).body.closed,true);
  assert.ok((await b('/api/notifications')).body.items.some(item=>item.title.includes('Resultado')));
  const last=new Date();
  last.setUTCDate(1);
  last.setUTCMonth(last.getUTCMonth()-1);
  last.setUTCDate(10);
  for (const question of ['q2','q3','q4']) fixture.prepare('INSERT INTO answers VALUES (?,?,?,?,?,?,?)')
    .run(randomUUID(),three.id,question,0,1,15,last.getTime());
  assert.equal((await c('/api/seasons')).body.past[0].score,45);
  assert.equal((await c('/api/seasons')).body.past[0].coins,45);
  assert.equal((await c('/api/mascot')).body.coins,45);
  assert.equal((await c('/api/seasons')).body.past.length,1);
  fixture.close();
  assert.ok(one.id);
});

test('Treino contra IA persiste configurações, corrige no servidor e limita o XP da revanche',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'aprovados-ai-game-'));
  const app=await run(dir);
  t.after(async()=>{await app.stop();await rm(dir,{recursive:true,force:true});});
  const a=app.client(),b=app.client();
  await a('/api/auth/demo','POST');
  await b('/api/auth/demo','POST');
  const library=(await a('/api/bot-games')).body;
  assert.equal(library.opponents.length,5);
  const parameters={opponent:'luma',count:5,seconds:8,subject:'Matemática'};
  assert.equal((await a('/api/bot-games','POST',{...parameters,seconds:1})).status,400);
  const create=await a('/api/bot-games','POST',parameters);
  assert.equal(create.status,200,JSON.stringify(create.body));
  const id=create.body.id;
  const path='/api/battles/'+id;
  assert.equal((await b(path)).status,404);
  const initial=(await a(path)).body;
  assert.equal(initial.mode,'bot');
  assert.equal(initial.bot.level,'Intermediário');
  assert.equal(initial.question.subject,'Matemática');
  assert.equal(initial.question.accepted,undefined);
  assert.equal(initial.question.solution,undefined);
  const fixture=new DatabaseSync(join(dir,'aprovados.sqlite'));
  const {opponents,botMove}=await import('../server/opponents.js');
  const probe={subject:'Raciocínio Lógico',difficulty:'Difícil',solution:0,alternatives:['A','B','C','D']};
  const simulations=opponents.map(bot=>Array.from({length:100},(_,index)=>botMove(bot,probe,'comparacao'+index,index,20000)));
  const hits=simulations.map(items=>items.filter(move=>move.selection===0).length);
  assert.ok(hits[4]>hits[0]+35);
  assert.ok(simulations[4].reduce((sum,m)=>sum+m.elapsed,0)<simulations[0].reduce((sum,m)=>sum+m.elapsed,0));
  async function finish(battle) {
    const route='/api/battles/'+battle;
    const items=JSON.parse(fixture.prepare('SELECT items FROM battles WHERE id=?').get(battle).items);
    const agent=opponents.find(row=>row.id==='luma');
    const seed=Array.from({length:100},(_,index)=>'fixture-'+index).find(sample=>items.filter((item,round)=>
      !item.accepted.includes(botMove(agent,item,sample,round,8000).selection)).length>=3);
    assert.ok(seed);
    fixture.prepare('UPDATE battles SET bot_seed=? WHERE id=?').run(seed,battle);
    for (let i=0;i<items.length;i+=1) {
      fixture.prepare('UPDATE battles SET closes_at=? WHERE id=?').run(Date.now()+600,battle);
      const response=await a(route+'/answer','POST',{round:i,selection:items[i].accepted[0],points:1000});
      assert.equal(response.status,200,JSON.stringify(response.body));
      assert.equal(response.body.phase,'reveal');
      expireArenaPhase(fixture,battle);
      await a(route);
    }
    return (await a(route)).body;
  }
  try {
    const outcome=await finish(id);
    assert.equal(outcome.outcome,'Vitória');
    assert.equal(outcome.reward,15);
    assert.equal(outcome.coins,5);
    assert.ok(outcome.unlocks.some(item=>item.code==='first-bot'));
    assert.equal(outcome.review.length,5);
    assert.equal(outcome.review.filter(item=>item.correct).length,5);
    assert.equal((await a('/api/session')).body.user.xp,15);
    assert.equal((await a('/api/challenges')).body.coins,5);
    assert.equal((await a('/api/bot-games')).body.history[0].id,id);
    const replay=await a('/api/bot-games','POST',{rematch:id});
    assert.notEqual(replay.body.id,id);
    const repeated=await finish(replay.body.id);
    assert.equal(repeated.reward,0);
    assert.equal(repeated.coins,0);
    assert.ok(!repeated.unlocks.some(item=>item.code==='first-bot'));
    assert.equal((await a('/api/session')).body.user.xp,15);
  } finally {fixture.close();}
});

test('Gabaritos registram preliminar, alteração, múltiplas respostas e anulação com histórico',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'aprovados-revisao-'));
  const admin={ADMIN_NAME:'Equipe',ADMIN_USERNAME:'equipe-gabarito',ADMIN_EMAIL:'gab@example.test',ADMIN_PASSWORD:'Senha longa de gabarito 123!'};
  const app=await run(dir,admin);
  t.after(async()=>{await app.stop();await rm(dir,{recursive:true,force:true});});
  const a=app.client(),b=app.client();
  await a('/api/auth/login','POST',{email:admin.ADMIN_EMAIL,password:admin.ADMIN_PASSWORD});
  await b('/api/auth/demo','POST');
  const catalog=(await b('/api/exams?board=FGV&year=2016')).body;
  assert.deepEqual(new Set(catalog.documents.map(row=>row.stage)),new Set(['preliminary','definitive','book']));
  const payload={prompt:'Em qual situação a revisão editorial é necessária?',alternatives:['Primeiro','Segundo','Terceiro'],solution:0,
    explanation:'Comentário de teste da primeira versão.',subject:'Administração Pública',topic:'Validação de teste',difficulty:'Fácil',
    source:'Publicação sintética de teste',license:'Autorização sintética de teste',sourceUrl:'https://example.test/gabarito',
    origin:'official',status:'published',kind:'multiple',organization:'Órgão de Teste',position:'Analista de Teste'};
  const made=await a('/api/admin/questions/new','PUT',payload);
  assert.equal(made.status,200,JSON.stringify(made.body));
  const id=made.body.id;
  const endpoint='/api/admin/questions/'+id+'/key';
  const key='/api/questions/'+id+'/key';
  assert.equal((await b(key)).status,403);
  assert.equal((await a(endpoint,'POST',{state:'preliminary',accepted:[0],explanation:'Explicação da fase preliminar.',sourceUrl:payload.sourceUrl})).status,200);
  assert.equal((await b(key)).body.current.state,'preliminary');
  assert.equal((await b('/api/questions?id='+id)).body.questions.length,0);
  assert.equal((await a(endpoint,'POST',{state:'definitive',accepted:[0],explanation:'Primeira correção definitiva.',sourceUrl:payload.sourceUrl})).status,200);
  const old=randomUUID();
  assert.equal((await b('/api/questions/'+id+'/answer','POST',{attempt:old,selection:0})).body.correct,true);
  assert.equal((await a(endpoint,'POST',{state:'changed',accepted:[1],explanation:'O recurso alterou a correção.',reason:'Recurso deferido',
    steps:['Confirme a premissa','Compare os termos'],sourceUrl:payload.sourceUrl})).status,200);
  const replay=await b('/api/questions/'+id+'/answer','POST',{attempt:old,selection:0});
  assert.equal(replay.body.correct,true);
  assert.equal(replay.body.solution,0);
  assert.equal((await a(endpoint,'POST',{state:'multiple',accepted:[1,2],explanation:'Duas alternativas são válidas neste caso.',reason:'Ampliação após recurso',
    alternatives:['Não se aplica','Correta','Também correta'],sourceUrl:payload.sourceUrl})).status,200);
  assert.equal((await b('/api/questions/'+id+'/answer','POST',{attempt:randomUUID(),selection:2})).body.correct,true);
  const current=await b(key);
  assert.deepEqual(current.body.current.accepted,[1,2]);
  assert.equal(current.body.revisions.length,4);
  assert.equal((await a(endpoint,'POST',{state:'annulled',accepted:[],explanation:'A questão foi anulada na revisão.',reason:'Ambiguidade confirmada',sourceUrl:payload.sourceUrl})).status,200);
  assert.equal((await b('/api/questions/'+id+'/answer','POST',{attempt:randomUUID(),selection:0})).status,400);
  assert.equal((await b('/api/questions?organization='+encodeURIComponent(payload.organization)+'&key_state=annulled')).body.questions[0].id,id);
});

test('Missões, campanhas, dicas e frequência do Nimbo usam o progresso persistido',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'aprovados-missoes-'));
  const app=await run(dir);
  t.after(async()=>{await app.stop();await rm(dir,{recursive:true,force:true});});
  const a=app.client();
  await a('/api/auth/demo','POST');
  assert.equal((await a('/api/challenge-play')).body.presets.find(row=>row.id==='maratona').count,30);
  const sprint=await a('/api/challenge-play/sprint5','POST');
  assert.ok(sprint.body.id);
  assert.equal((await a('/api/assessments/'+sprint.body.id)).body.total,5);
  const fixture=new DatabaseSync(join(dir,'aprovados.sqlite'));
  try {
    const questions=fixture.prepare("SELECT id,solution FROM questions WHERE subject='Língua Portuguesa' ORDER BY id LIMIT 10").all();
    for (const item of questions) assert.equal((await a('/api/questions/'+item.id+'/answer','POST',{attempt:randomUUID(),selection:item.solution})).body.correct,true);
    const first=questions[0];
    await a('/api/questions/'+first.id+'/answer','POST',{attempt:randomUUID(),selection:(first.solution+1)%4});
    await a('/api/questions/q1/answer','POST',{attempt:randomUUID(),selection:0});
    const hint=(await a('/api/study-guide/hint/q1')).body;
    assert.equal(hint.subject,'Língua Portuguesa');
    assert.equal(hint.solution,undefined);
    const guide=(await a('/api/study-guide?minutes=5')).body;
    assert.equal(guide.priority.subject,'Língua Portuguesa');
    assert.equal(guide.plan[0].route,'caderno');
    assert.ok(guide.priority.samples>=5);
    assert.equal((await a('/api/challenges/weekly/claim','POST')).status,200);
    assert.equal((await a('/api/challenges/daily/claim','POST')).status,200);
    assert.equal((await a('/api/challenges/path-tribunais-review/claim','POST')).status,400);
    assert.equal((await a('/api/challenges/path-tribunais-base/claim','POST')).status,200);
    const saved=(await a('/api/campaigns')).body.campaigns.find(row=>row.id==='tribunais');
    assert.equal(saved.stages[0].claimed,true);
    assert.equal(saved.stages[1].locked,false);
    assert.equal((await a('/api/mascot/preferences','PUT',{muted:false,frequency:'on-demand'})).status,200);
    assert.equal((await a('/api/mascot')).body.frequency,'on-demand');
  } finally {fixture.close();}
});

test('Preferências, calendário, histórico e caderno persistem por conta',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'aprovados-historico-'));
  const app=await run(dir);
  t.after(async()=>{await app.stop();await rm(dir,{recursive:true,force:true});});
  const a=app.client(),b=app.client();
  await a('/api/auth/demo','POST');
  await b('/api/auth/demo','POST');
  assert.equal((await a('/api/settings','PUT',{theme:'invalid',journey:'map'})).status,400);
  assert.equal((await a('/api/settings','PUT',{theme:'dark',journey:'summary'})).status,200);
  assert.deepEqual((await a('/api/session')).body.settings,{theme:'dark',journey:'summary'});
  assert.equal((await a('/api/settings','PATCH',{journey:'invalid'})).status,400);
  assert.equal((await a('/api/settings','PATCH',{journey:'map',theme:'light'})).status,200);
  assert.deepEqual((await a('/api/session')).body.settings,{theme:'dark',journey:'map'});
  assert.equal((await b('/api/session')).body.settings,null);
  assert.equal((await a('/api/calendar','POST',{title:'Data impossível',kind:'Prova',date:'2026-02-31',state:'estimada'})).status,400);
  const calendar=await a('/api/calendar','POST',{title:'Revisão de português',kind:'Revisão',date:'2027-01-25',state:'confirmada'});
  assert.equal(calendar.status,200);
  assert.equal((await b('/api/calendar')).body.entries.length,0);
  assert.equal((await b('/api/calendar/'+calendar.body.id,'DELETE')).status,404);
  assert.equal((await a('/api/calendar')).body.entries[0].state,'confirmada');
  const item=(await a('/api/questions?subject=L%C3%ADngua+Portuguesa&topic=Concord%C3%A2ncia')).body.questions[0];
  const path='/api/questions/'+item.id;
  const baseline=await a(path+'/answer','POST',{attempt:randomUUID(),selection:0});
  assert.equal(baseline.body.correct,false);
  await a(path+'/favorite','PUT',{favorite:true});
  await a('/api/studies/notes/'+item.id,'PUT',{note:'Conferir o sujeito.'});
  const history=(await a('/api/history/questions?mode=wrong')).body.items[0];
  assert.equal(history.gradeSource,'recorded');
  assert.ok(history.accepted.length);
  assert.equal(history.note,'Conferir o sujeito.');
  assert.equal(history.favorite,true);
  assert.equal((await a('/api/history/questions?mode=favorites')).body.items.length,1);
  assert.equal((await b('/api/history/questions')).body.items.length,0);
  assert.ok((await a('/api/history/questions?mode=unanswered')).body.items.every(row=>row.attempt===null&&row.accepted.length===0));
  const review='/api/studies/review/'+item.id;
  assert.equal((await b(review)).status,404);
  assert.equal((await a(review,'PUT',{mastered:true})).status,200);
  assert.equal((await a('/api/studies/review')).body.items[0].mastered,true);
  assert.equal((await a(review)).body.items[0].selection,0);
  assert.equal((await a('/api/study-insights?days=7')).body.subjects[0].total,1);
  assert.equal((await a('/api/history/activities')).status,200);
  assert.equal((await a('/api/calendar/'+calendar.body.id,'DELETE')).status,200);
});

test('Simulado navega fora de ordem, guarda marcações e aplica filtros e históricos',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'aprovados-prova-'));
  const app=await run(dir);
  const db=new DatabaseSync(join(dir,'aprovados.sqlite'));
  t.after(async()=>{db.close();await app.stop();await rm(dir,{recursive:true,force:true});});
  const a=app.client(),b=app.client();
  await a('/api/auth/demo','POST');await b('/api/auth/demo','POST');
  const body={mode:'exam',count:3,minutes:5,navigator:true,subject:'Matemática'};
  assert.equal((await a('/api/assessments','POST',{...body,position:'Cargo não cadastrado'})).status,400);
  const {id}=(await a('/api/assessments','POST',body)).body;
  const endpoint='/api/assessments/'+id;
  const items=JSON.parse(db.prepare('SELECT items FROM assessments WHERE id=?').get(id).items);
  assert.equal((await b(endpoint)).status,404);
  const initial=(await a(endpoint)).body;
  assert.equal(initial.navigator,true);
  assert.equal(initial.question.solution,undefined);
  const first=(await a(endpoint+'/draft','PUT',{index:0,next:2,selection:items[0].solution,marked:true})).body;
  assert.equal(first.index,2);
  assert.equal(first.question.id,items[2].id);
  assert.equal((await a(endpoint+'/draft','PUT',{index:0,next:1,selection:0,marked:false})).status,409);
  const resumed=(await a(endpoint)).body;
  assert.deepEqual(resumed.drafts,[{item:0,selection:items[0].solution,marked:true}]);
  await a(endpoint+'/draft','PUT',{index:2,next:1,selection:(items[2].solution+1)%items[2].alternatives.length,marked:false});
  const final=(await a(endpoint+'/finish','POST')).body;
  assert.equal(final.finished,true);
  assert.equal(final.result.correct,1);
  assert.equal(final.result.review[1].selection,null);
  assert.equal(final.result.review[2].correct,false);
  const history=(await a('/api/history/questions')).body.items;
  assert.equal(history.length,2);
  assert.ok(history.every(row=>row.activityId===id&&row.durationMs!=null&&row.gradeSource==='recorded'));
  assert.equal((await a(endpoint+'/finish','POST')).body.result.score,1);
  assert.equal((await a('/api/history/questions')).body.items.length,2);
});

test('Intensivão percorre etapas com resultados reais e impede acesso de outra conta',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'aprovados-intensivao-'));
  const app=await run(dir);
  const db=new DatabaseSync(join(dir,'aprovados.sqlite'));
  t.after(async()=>{db.close();await app.stop();await rm(dir,{recursive:true,force:true});});
  const a=app.client(),b=app.client();
  await a('/api/auth/demo','POST');await b('/api/auth/demo','POST');
  const made=await a('/api/intensive','POST',{minutes:15,level:'Adaptativo',subject:'Matemática',objective:'Revisar erros'});
  assert.equal(made.status,200,JSON.stringify(made.body));
  const path='/api/intensive/'+made.body.id;
  assert.equal((await b(path)).status,404);
  for (const stage of [0,1,2,3,4,5]) {
    const branch=(await a(path)).body;
    assert.equal(branch.current,stage);
    if ([1,4].includes(stage)) {
      assert.ok(branch.insights.length>0);
    } else {
      const starts=await Promise.all([a(path+'/advance','POST',{stage}),a(path+'/advance','POST',{stage})]);
      assert.equal(starts[0].status,200,JSON.stringify(starts[0].body));
      const {assessment}=starts[0].body;
      assert.equal(starts[1].body.assessment,assessment);
      const items=JSON.parse(db.prepare('SELECT items FROM assessments WHERE id=?').get(assessment).items);
      assert.ok(items.every(item=>item.subject==='Matemática'));
      for (const [index,item] of items.entries()) await a('/api/assessments/'+assessment+'/answer','POST',{index,selection:item.accepted[0]});
    }
    assert.equal((await a(path+'/advance','POST',{stage})).body.stage,stage+1);
  }
  const final=(await a(path)).body;
  assert.equal(final.finished,true);
  assert.equal(final.stats.tested,final.stats.correct);
  assert.ok((await a('/api/dashboard')).body.achievements.some(item=>item.name==='Primeiro Intensivão com aproveitamento'));
  assert.ok((await a('/api/history/questions')).body.items.some(item=>item.context==='intensive'));
});

test('Caderno competitivo usa o mesmo sorteio, protege a correção e respeita o código',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'aprovados-caderno-competitivo-'));
  const app=await run(dir);
  const db=new DatabaseSync(join(dir,'aprovados.sqlite'));
  t.after(async()=>{db.close();await app.stop();await rm(dir,{recursive:true,force:true});});
  const a=app.client(),b=app.client(),outside=app.client();
  for(const client of [a,b,outside]) await client('/api/auth/demo','POST');
  const response=await a('/api/events','POST',{title:'Caderno de teste',metric:'correct',endsAt:new Date(Date.now()+300000).toISOString(),players:[],
    format:'workbook',share:true,medal:true,count:3,capacity:2,minutes:3,rule:'correct',subject:'Matemática'});
  assert.equal(response.status,200,JSON.stringify(response.body));
  const {id}=response.body;
  const event='/api/events/'+id;
  const {code}=(await a(event)).body.custom;
  assert.equal((await b('/api/events/join','POST',{code})).status,200);
  assert.equal((await outside('/api/events/join','POST',{code})).status,409);
  assert.equal((await b(event)).body.custom.code,null);
  assert.equal((await outside(event+'/play','POST')).status,404);
  const [one,two]=await Promise.all([a,b].map(client=>client(event+'/play','POST')));
  assert.equal(one.status,200,JSON.stringify(one.body));
  assert.equal(two.status,200,JSON.stringify(two.body));
  const rows=[one,two].map(result=>db.prepare('SELECT items FROM assessments WHERE id=?').get(result.body.id).items);
  assert.equal(rows[0],rows[1]);
  const item=JSON.parse(rows[0])[0];
  const root='/api/assessments/'+one.body.id;
  assert.equal((await a(root)).body.question.id,undefined);
  await a(root+'/draft','PUT',{index:0,next:0,selection:item.solution,marked:false});
  const final=(await a(root+'/finish','POST')).body;
  assert.equal(final.result,null);
  assert.ok(final.embargoUntil);
  assert.equal((await a('/api/history/questions')).body.items.length,0);
  assert.equal((await a(event)).body.standings.find(row=>row.self).score,1);
  db.prepare('UPDATE study_events SET ends_at=? WHERE id=?').run(Date.now()-100,id);
  const released=(await a(root)).body;
  assert.equal(released.result.correct,1);
  assert.equal((await a('/api/history/questions')).body.items.length,1);
  assert.equal((await a(root)).body.result.correct,1);
  assert.equal((await a('/api/history/questions')).body.items.length,1);
});

test('Perfis da IA aplicam regras próprias e o torneio individual retoma a chave',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'aprovados-torneio-ia-'));
  const app=await run(dir);
  const db=new DatabaseSync(join(dir,'aprovados.sqlite'));
  t.after(async()=>{db.close();await app.stop();await rm(dir,{recursive:true,force:true});});
  const a=app.client(),b=app.client();
  await a('/api/auth/demo','POST');await b('/api/auth/demo','POST');
  const suite=(await a('/api/bot-games')).body.formats;
  assert.equal(suite.length,14);
  assert.equal((await a('/api/bot-games','POST',{format:'banca',opponent:'ico'})).status,400);
  const made=await a('/api/bot-games','POST',{format:'precisao',opponent:'ico',subject:'Matemática',count:3});
  assert.equal(made.status,200,JSON.stringify(made.body));
  const battle=made.body.id;
  const items=JSON.parse(db.prepare('SELECT items FROM battles WHERE id=?').get(battle).items);
  const route='/api/battles/'+battle;
  assert.deepEqual((await a(route)).body.categories,[]);
  const response=await a(route+'/answer','POST',{round:0,selection:items[0].accepted[0]});
  assert.equal(response.status,200);
  const points=db.prepare('SELECT points FROM battle_rounds WHERE battle_id=? AND user_id NOT LIKE ?').get(battle,'bot-%').points;
  assert.equal(points,10);
  await a(route+'/leave','POST');
  const {id}=(await a('/api/bot-cups','POST',{subject:'Matemática'})).body;
  assert.ok(id);
  const cup='/api/bot-cups/'+id;
  assert.equal((await b(cup)).status,404);
  const start=(await a(cup+'/advance','POST',{stage:0})).body.battle;
  assert.ok(start);
  assert.equal((await a(cup+'/advance','POST',{stage:0})).body.battle,start);
  await a('/api/battles/'+start+'/leave','POST');
  assert.equal((await a(cup+'/advance','POST',{stage:0})).body.status,'lost');
  assert.equal((await a(cup)).body.games.length,1);
});

test('Grupo edita a meta e compartilha um relógio de estudo só com integrantes',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'aprovados-foco-'));
  const app=await run(dir);
  t.after(async()=>{await app.stop();await rm(dir,{recursive:true,force:true});});
  const a=app.client(),b=app.client(),c=app.client();
  for(const client of [a,b,c]) await client('/api/auth/demo','POST');
  const made=await a('/api/groups','POST',{name:'Grupo de foco',description:'Treino e revisões em conjunto',visibility:'public',
    career:'tribunais',emblem:'book',weeklyGoal:5000});
  assert.equal(made.status,200,JSON.stringify(made.body));
  const group='/api/groups/'+made.body.id;
  assert.equal((await b(group,'PUT',{joined:true})).status,200);
  assert.equal((await b(group+'/goal','PATCH',{weeklyGoal:6000})).status,403);
  assert.equal((await a(group+'/goal','PATCH',{weeklyGoal:6000})).status,200);
  const start=(await a(group+'/focus','POST',{minutes:25,title:'Revisar a aula'})).body.id;
  assert.ok(start);
  assert.equal((await a(group+'/focus','POST',{minutes:25,title:'Revisar de novo'})).status,409);
  assert.equal((await c(group+'/focus')).status,404);
  assert.equal((await c(group+'/focus/'+start+'/join','POST')).status,404);
  assert.equal((await b(group+'/focus/'+start+'/join','POST')).status,200);
  assert.equal((await b(group+'/focus/'+start+'/join','POST')).status,200);
  const current=(await b(group+'/focus')).body.focus;
  assert.equal(current.joined,true);
  assert.equal(current.participants,2);
  assert.equal((await a(group+'/focus')).body.focus.ends_at,current.ends_at);
  assert.equal((await a(group)).body.group.weeklyGoal,6000);
});

test('Todos os 14 formatos da Arena contra IA começam, registram respostas e encerram',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'aprovados-matriz-ia-'));
  const app=await run(dir);
  const db=new DatabaseSync(join(dir,'aprovados.sqlite'));
  t.after(async()=>{db.close();await app.stop();await rm(dir,{recursive:true,force:true});});
  const a=app.client();
  await a('/api/auth/demo','POST');
  const matrix=[
    ['duelo',{},3],['rapida',{},3,12000],['roleta',{},3],['disciplina',{subject:'Matemática'},3],
    ['banca',{board:'FGV'},3],['concurso',{contest:'tribunais-1'},3],['sobrevivencia',{},10],
    ['maratona',{},30,35000],['escalada',{},9],['cronometro',{},10,8000],['precisao',{},3],
    ['perfeita',{},5],['simulado',{},20,60000],['personalizada',{subject:'Informática',topic:'Planilhas'},3]
  ];
  const formats=(await a('/api/bot-games')).body.formats;
  assert.deepEqual(formats.map(format=>format.id).sort(),matrix.map(([format])=>format).sort());
  for(const [format,filters,count,expectedTime] of matrix) {
    const made=await a('/api/bot-games','POST',{format,opponent:'ico',count:3,seconds:20,...filters});
    assert.equal(made.status,200,format+' '+JSON.stringify(made.body));
    assert.equal(made.body.resumed,undefined,format);
    const id=made.body.id;
    const path='/api/battles/'+id;
    const stored=JSON.parse(db.prepare('SELECT items FROM battles WHERE id=?').get(id).items);
    assert.equal(stored.length,count,format);
    if(format==='escalada') assert.deepEqual(stored.map(item=>item.difficulty),
      ['Fácil','Fácil','Fácil','Média','Média','Média','Difícil','Difícil','Difícil']);
    const elimination=['sobrevivencia','perfeita'].includes(format);
    for(let round=0;round<(elimination?1:count);round++) {
      let state=(await a(path)).body;
      if(state.phase==='ready') {expireArenaPhase(db,id);state=(await a(path)).body;}
      if(state.phase==='spinning') {expireArenaPhase(db,id);state=(await a(path)).body;}
      assert.equal(state.phase,'answer',format+' '+round);
      assert.equal(state.question.id,stored[round].id,format);
      assert.equal(state.category,stored[round].subject,format);
      assert.equal(state.question.solution,undefined,format);
      if(expectedTime) assert.equal(state.roundTime,expectedTime,format);
      if(filters.subject) assert.equal(state.question.subject,filters.subject,format);
      if(filters.topic) assert.equal(state.question.topic,filters.topic,format);
      if(filters.board||filters.contest) {
        const row=db.prepare('SELECT board,style_board,contest FROM questions WHERE id=?').get(state.question.id);
        if(filters.board) assert.ok([row.board,row.style_board].includes(filters.board),format);
        if(filters.contest) assert.equal(row.contest,filters.contest,format);
      }
      const accepted=stored[round].accepted;
      const selected=elimination?(accepted[0]+1)%state.question.alternatives.length:accepted[0];
      db.prepare('UPDATE battles SET closes_at=? WHERE id=?').run(Date.now()+600,id);
      const graded=(await a(path+'/answer','POST',{round,selection:selected})).body;
      assert.equal(graded.phase,'reveal',format+' '+round);
      assert.equal(graded.feedback.correct,!elimination,format);
      assert.ok(graded.feedback.accepted.includes(accepted[0]),format);
      expireArenaPhase(db,id);
      await a(path);
    }
    const end=(await a(path)).body;
    assert.equal(end.finished,true,format);
    assert.ok(!end.reason,format);
    assert.equal(end.closed,elimination?1:count,format);
    assert.equal(end.review.length,end.closed,format);
  }
});

test('A central inicia todos os desafios disponíveis e sinaliza os filtros sem questões suficientes',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'aprovados-matriz-desafios-'));
  const app=await run(dir);
  t.after(async()=>{await app.stop();await rm(dir,{recursive:true,force:true});});
  const a=app.client();
  await a('/api/auth/demo','POST');
  const {presets}=(await a('/api/challenge-play')).body;
  assert.ok(presets.length>=15);
  for(const preset of presets) {
    const result=await a('/api/challenge-play/'+preset.id,'POST');
    if(preset.available<preset.count) {
      assert.equal(result.status,400,preset.id);
      assert.match(result.body.error,/questões suficientes/);
      continue;
    }
    assert.equal(result.status,200,preset.id+' '+JSON.stringify(result.body));
    const path='/api/assessments/'+result.body.id;
    const run=(await a(path)).body;
    assert.equal(run.activity,preset.title,preset.id);
    assert.equal(run.total,preset.count,preset.id);
    if(preset.subject) assert.equal(run.question.subject,preset.subject,preset.id);
    if(preset.subjects) assert.ok(preset.subjects.includes(run.question.subject),preset.id);
    const replay=await a(path+'/answer','POST',{index:0,selection:0});
    assert.equal(replay.status,200,preset.id);
    const finish=await a(path+'/finish','POST');
    assert.equal(finish.body.finished,true,preset.id);
  }
});
