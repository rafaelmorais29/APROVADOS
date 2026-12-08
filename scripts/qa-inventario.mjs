import { readFile, readdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDb } from '../server/db.js';
import { hubSections } from '../public/hub-controller.js';
import { learningRoutes } from '../public/learning-controller.js';
import { socialSections } from '../public/social-controller.js';

const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const unique=list=>[...new Set(list)].sort();
const sourceDirs=['public','server'];
const scopes=await Promise.all(sourceDirs.map(async dir=>[dir,await Promise.all((await readdir(new URL('../'+dir+'/',import.meta.url)))
  .filter(file=>file.endsWith('.js')).map(async file=>[file,await read(dir+'/'+file)]))]));
const [browser,api]=scopes.map(([,files])=>files);
const routes=unique(['inicio','jogar','concursos','carreira/:id','desempenho','ranking','comunidade','perfil','onboarding','treino','admin',
  'entrar','cadastro','recuperar','nova-senha','confirmar-email','estudar','historico','biblioteca','calendario','vespera','intensivao[/:id]','torneio-ia[/:id]',
  'configuracoes','banca','simulados','sobrevivencia','sessao/:id','raiox[/:id]','caminho[/:id]','caderno[/:id]','fontes','batalha','duelo/:id','arena[/:id]',
  ...Object.keys(hubSections).map(route=>['jogador','sala','desafio','grupo'].includes(route)?route+'/:id':route),
  ...Object.keys(learningRoutes).map(route=>['gabarito','editar-gabarito'].includes(route)?route+'/:id':route),
  ...Object.keys(socialSections),'/politicas.html']);
const endpoints=api.flatMap(([file,source])=>[...source.matchAll(/\broute\(\s*['"]([A-Z]+)['"]\s*,\s*['"](\/api\/[^'"]+)['"]/g)]
  .map(([,method,path])=>({method,path,file}))).sort((a,b)=>a.path.localeCompare(b.path)||a.method.localeCompare(b.method));
const resources=browser.map(([file,source])=>({file,
  forms:unique([...source.matchAll(/data-form="([a-z][\w-]*)"/g)].map(([,name])=>name)),
  actions:unique([...source.matchAll(/\bbutton\(\s*['"]([\w-]+)['"]|data-action="([\w-]+)"/g)].map(match=>match[1]??match[2])),
  links:unique([...source.matchAll(/\blink\(\s*['"]([\w/-]+)['"]|href="#\/([\w/-]+)"/g)].map(match=>match[1]??match[2])),
  modalTitles:unique([...source.matchAll(/\bshowDialog\(\s*'([^']+)'/g)].map(([,title])=>title))
})).filter(row=>row.forms.length+row.actions.length+row.links.length+row.modalTitles.length);
const temporary=await mkdtemp(join(tmpdir(),'aprovados-inventario-'));
let db;
try{
  db=await openDb({dataDir:temporary});
  const schema=await db.all("SELECT name,type,tbl_name AS table_name FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' AND type IN ('table','index') ORDER BY type,name");
  const migrations=await db.all('SELECT name FROM migrations ORDER BY name');
  const tables=[];
  for(const row of schema.filter(row=>row.type==='table')){
    const columns=await db.all('SELECT name,type,"notnull" AS required,pk FROM pragma_table_info(?)',row.name);
    const foreignKeys=await db.all('SELECT "table" AS target,"from" AS source,"to" AS column,on_delete FROM pragma_foreign_key_list(?)',row.name);
    tables.push({name:row.name,columns,foreignKeys,indexes:schema.filter(index=>index.type==='index'&&index.table_name===row.name).map(index=>index.name)});
  }
  process.stdout.write(JSON.stringify({routes,endpoints,migrations:migrations.map(row=>row.name),tables,resources,
    notes:'Links, modais, ações e formulários literais. Variações condicionais e parâmetros são cobertos no relatório de rastreabilidade.'},null,2)+'\n');
} finally {
  if(db) await db.close();
  await rm(temporary,{recursive:true,force:true});
}
