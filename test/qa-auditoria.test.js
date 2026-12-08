import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { createApp } from '../server/index.js';
import { createStudyNotes } from '../public/study-notes.js';
import { normalizeAlternative } from '../server/content.js';

const storage=()=>{
  const values=new Map();
  return {getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)};
};

test('QA: recarga recupera imediatamente o rascunho privado e sincroniza sob a conta correta',async()=>{
  const session=storage();
  const saves=[];
  const first=createStudyNotes({storage:session,delay:1,changed:()=>{},save:async()=>{throw Error('Rede indisponível');}});
  first.stage('conta-a','questao','Rever a definição.');
  await first.flush('conta-a');
  const reopened=createStudyNotes({storage:session,changed:()=>{},save:async draft=>saves.push(draft)});
  assert.equal(reopened.draft('conta-b','questao'),undefined);
  assert.equal(reopened.draft('conta-a','questao'),'Rever a definição.');
  await reopened.flush('conta-b');
  assert.deepEqual(saves,[]);
  await reopened.flush('conta-a');
  assert.deepEqual(saves,[{owner:'conta-a',id:'questao',note:'Rever a definição.'}]);
  assert.equal(reopened.draft('conta-a','questao'),undefined);
});

test('QA: edição nova espera a gravação em curso e só a última limpa o rascunho',async()=>{
  let release;
  const started=[];
  const gate=new Promise(resolve=>{release=resolve;});
  const queue=createStudyNotes({storage:storage(),changed:()=>{},save:async({note})=>{
    started.push(note);
    if(note==='Primeira') await gate;
  }});
  queue.stage('conta','questao','Primeira');
  const a=queue.flush('conta');
  queue.stage('conta','questao','Última');
  const b=queue.flush('conta');
  assert.deepEqual(started,['Primeira']);
  assert.equal(queue.draft('conta','questao'),'Última');
  release();
  await Promise.all([a,b]);
  assert.deepEqual(started,['Primeira','Última']);
  assert.equal(queue.draft('conta','questao'),undefined);
});

test('QA: banco publicado íntegro e anotação persiste após reinício da aplicação',async t=>{
  const root=await mkdtemp(join(tmpdir(),'aprovados-qa-db-'));
  const env={DATA_DIR:root,SEED_DEMO:'true',APP_ORIGIN:'http://localhost:3000'};
  let app;
  async function start(){
    app=await createApp(env);
    app.server.listen(0,'127.0.0.1');
    await once(app.server,'listening');
    return 'http://127.0.0.1:'+app.server.address().port;
  }
  async function stop(){
    if(!app) return;
    await new Promise(resolve=>app.server.close(resolve));
    await app.close();
    app=null;
  }
  t.after(async()=>{await stop();await rm(root,{recursive:true,force:true});});
  let base=await start(),cookie='';
  async function request(path,method='GET',body){
    const response=await fetch(base+path,{method,headers:{Cookie:cookie,'Content-Type':'application/json'},
      body:body===undefined?undefined:JSON.stringify(body)});
    const token=response.headers.get('Set-Cookie');
    if(token) cookie=token.split(';')[0];
    return {status:response.status,data:await response.json()};
  }
  const seeded=await request('/api/auth/demo','POST',{});
  assert.equal(seeded.status,200);
  const owner=seeded.data.user.id;
  const bank=await request('/api/questions');
  const id=bank.data.questions[0].id;
  assert.equal((await request('/api/studies/notes/'+id,'PUT',{owner,note:'Anotação de teste após reiniciar.'})).status,200);
  await stop();
  base=await start();
  const reopened=await request('/api/questions?id='+encodeURIComponent(id));
  assert.equal(reopened.status,200);
  assert.equal(reopened.data.questions[0].note,'Anotação de teste após reiniciar.');
  const sql=new DatabaseSync(join(root,'aprovados.sqlite'),{readOnly:true});
  try {
    assert.deepEqual({...sql.prepare('PRAGMA integrity_check').get()},{integrity_check:'ok'});
    assert.equal(sql.prepare('PRAGMA foreign_key_check').all().length,0);
    const count=sql.prepare('SELECT COUNT(*) AS total FROM migrations').get().total;
    assert.equal(count,(await readdir(new URL('../server/migrations/',import.meta.url))).filter(file=>file.endsWith('.sql')).length);
    const questions=sql.prepare("SELECT id,alternatives,solution FROM questions WHERE status='published'").all();
    assert.ok(questions.length>0);
    for(const question of questions){
      const alternatives=JSON.parse(question.alternatives);
      assert.ok(alternatives.length>=2&&alternatives.length<=6,question.id);
      assert.equal(new Set(alternatives.map(normalizeAlternative)).size,alternatives.length,question.id);
      assert.ok(Number.isInteger(question.solution)&&question.solution>=0&&question.solution<alternatives.length,question.id);
    }
    assert.equal(sql.prepare("SELECT fingerprint FROM questions GROUP BY fingerprint HAVING COUNT(*)>1").all().length,0);
  } finally {sql.close();}
});
