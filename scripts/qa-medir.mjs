import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { createApp } from '../server/index.js';

const dataDir=await mkdtemp(join(tmpdir(),'aprovados-medicao-'));
const app=await createApp({DATA_DIR:dataDir,SEED_DEMO:'true',APP_ORIGIN:'http://127.0.0.1:3001'});
try {
  app.server.listen(0,'127.0.0.1');
  await once(app.server,'listening');
  const base='http://127.0.0.1:'+app.server.address().port;
  const auth=await fetch(base+'/api/auth/demo',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
  if(!auth.ok) throw new Error('Falha ao iniciar conta de medição.');
  const cookie=auth.headers.get('set-cookie').split(';')[0];
  await auth.arrayBuffer();
  const paths=['/','/api/session','/api/catalog','/api/dashboard','/api/questions?subject=Matem%C3%A1tica',
    '/api/adventure','/api/ranking','/api/study-guide','/assets/brand/aprovinho-estudo.webp','/assets/adventure/atlas.webp'];
  const results=[];
  for(const path of paths){
    async function sample(){
      const start=performance.now();
      const response=await fetch(base+path,{headers:{Cookie:cookie},signal:AbortSignal.timeout(5000)});
      const bytes=(await response.arrayBuffer()).byteLength;
      return {ms:performance.now()-start,status:response.status,bytes};
    }
    await sample();
    const sequential=[];
    for(let i=0;i<12;i++) sequential.push(await sample());
    const burst=await Promise.all(Array.from({length:6},()=>sample()));
    const sorted=sequential.map(row=>row.ms).sort((a,b)=>a-b);
    const round=value=>Number(value.toFixed(2));
    results.push({path,ok:[...sequential,...burst].filter(row=>row.status===200).length,attempts:18,bytes:sequential[0].bytes,
      p50Ms:round((sorted[5]+sorted[6])/2),p95Ms:round(sorted[Math.ceil(sorted.length*.95)-1]),maxBurstMs:round(Math.max(...burst.map(row=>row.ms)))});
  }
  process.stdout.write(JSON.stringify({environment:'Node '+process.versions.node+' / loopback / SQLite de demonstração',results},null,2)+'\n');
  if(results.some(row=>row.ok!==row.attempts)) process.exitCode=1;
} finally {
  await new Promise(resolve=>app.server.close(resolve));
  await app.close();
  await rm(dataDir,{recursive:true,force:true});
}
