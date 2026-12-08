const states = ['preliminary','definitive','changed','multiple','annulled'];
const labels = {preliminary:'Preliminar',definitive:'Definitivo',changed:'Alterado após recurso',multiple:'Respostas múltiplas aceitas',annulled:'Anulada'};
export const playable = "key_state NOT IN ('annulled','preliminary')";
export async function answerKey(db,id) {
  const row = await db.one('SELECT * FROM answer_key_versions WHERE question_id=? ORDER BY revision DESC LIMIT 1',id);
  return row ? parse(row) : null;
}
function parse(row) {
  const {editor,...rest} = row;
  return {...rest,label:labels[row.state],accepted:JSON.parse(row.accepted),alternatives:JSON.parse(row.alternatives),steps:JSON.parse(row.steps)};
}
export async function withKey(db,item) {
  const key = await answerKey(db,item.id);
  return {...item,accepted:key?.accepted ?? [item.solution],explanation:key?.explanation || item.explanation};
}
export function mountKeys({route,db,check,field,requireUser,requireEditor,audit}) {
  route('GET','/api/exams',async ({url})=>{
    const board=url.searchParams.get('board') || '';
    const year=Number(url.searchParams.get('year') || 0);
    check(!year || Number.isInteger(year) && year>=1900 && year<=2200,'Ano inválido.');
    return {documents:await db.all(`SELECT * FROM exam_documents
      WHERE (?='' OR board=?) AND (?=0 OR year=?) ORDER BY year DESC,board,title,id LIMIT 100`,board,board,year,year),
      stages:labels};
  });
  route('GET','/api/questions/:id/key',async ({user,params})=>{
    const row=await db.one(`SELECT q.*,c.name AS contest_name FROM questions q LEFT JOIN contests c ON c.id=q.contest WHERE q.id=?`,params.id);
    const editor=['admin','editor'].includes(user?.role);
    check(row && (row.status==='published' || editor),'Questão indisponível.',404);
    if (!editor && row.key_state!=='annulled' && row.key_state!=='preliminary') {
      requireUser(user);
      check(await db.one('SELECT id FROM answers WHERE user_id=? AND question_id=? LIMIT 1',user.id,row.id),
        'Resolva a questão para consultar a correção.',403);
    }
    const revisions=(await db.all('SELECT * FROM answer_key_versions WHERE question_id=? ORDER BY revision DESC',row.id)).map(parse);
    const legacy={revision:0,state:'definitive',label:'Definitivo',accepted:[row.solution],explanation:row.explanation,alternatives:[],
      steps:[],provenance:'editorial',source_url:row.source_url,reference_date:row.reference_date};
    return {question:{id:row.id,prompt:row.prompt,options:JSON.parse(row.alternatives),subject:row.subject,topic:row.topic,
      subtopic:row.subtopic,organization:row.organization,position:row.position,board:row.board,contest:row.contest_name,
      year:row.year,origin:row.origin,source:row.source,reference:row.reference,referenceDate:row.reference_date},
      current:revisions[0] ?? legacy,revisions:revisions.length ? revisions : [legacy]};
  });
  route('POST','/api/admin/questions/:id/key',async ({user,params,body})=>{
    requireEditor(user);
    check(states.includes(body.state),'Tipo de gabarito inválido.');
    const explanation=field(body.explanation,'Explicação',5,5000);
    const reason=field(body.reason ?? '','Motivo da revisão',0,500);
    const source=field(body.sourceUrl ?? '','Link da fonte',0,600);
    check(!source || URL.canParse(source) && new URL(source).protocol==='https:','Use uma fonte HTTPS.');
    const date=field(body.referenceDate ?? '','Data de referência',0,10);
    check(!date || /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) &&
      new Date(date).toISOString().slice(0,10)===date,'Data de referência inválida.');
    const provenance=body.provenance || 'editorial';
    check(['editorial','ai_draft','ai_reviewed'].includes(provenance),'Origem da explicação inválida.');
    check(provenance!=='ai_reviewed' || body.validated===true,'Confirme a validação editorial.');
    const cleanList=(list,label,max)=>{
      check(Array.isArray(list) && list.length<=max,'Informe uma lista válida de '+label+'.');
      return list.map(item=>field(item,label,0,1600));
    };
    const steps=cleanList(body.steps ?? [],'etapas',12);
    const alternatives=cleanList(body.alternatives ?? [],'comentários',6);
    return db.transaction(async tx=>{
      await tx.run('UPDATE questions SET key_state=key_state WHERE id=?',params.id);
      const row=await tx.one('SELECT * FROM questions WHERE id=?',params.id);
      check(row,'Questão não encontrada.',404);
      const current=await answerKey(tx,row.id);
      const options=JSON.parse(row.alternatives);
      const accepted=body.accepted;
      check(Array.isArray(accepted) && new Set(accepted).size===accepted.length &&
        accepted.every(i=>Number.isInteger(i)&&i>=0&&i<options.length),'Respostas aceitas inválidas.');
      check((body.state==='multiple'?accepted.length>=2:body.state==='annulled'?accepted.length===0:accepted.length===1) &&
        alternatives.length<=options.length,'A quantidade de respostas não corresponde ao tipo de gabarito.');
      check(!current || current.state==='preliminary' || body.state!=='preliminary','Um gabarito definitivo não volta a ser preliminar.');
      if (provenance==='ai_draft') {
        const previous=current?.accepted ?? [row.solution];
        check(body.state===row.key_state && accepted.length===previous.length && accepted.every(value=>previous.includes(value)),
          'Uma explicação de IA sem revisão não pode alterar as respostas aceitas ou a situação da questão.');
      }
      check(!['changed','multiple','annulled'].includes(body.state) || reason.length>=4,'Informe o motivo da alteração.');
      check(body.state!=='changed' || accepted[0]!==row.solution,'Informe uma alternativa diferente da atual.');
      check(row.origin!=='official' || source,'Informe a publicação oficial correspondente.');
      if (!current && (row.origin!=='official' || body.state!=='preliminary')) {
        await tx.run('INSERT INTO answer_key_versions VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',row.id,1,'definitive',JSON.stringify([row.solution]),
          row.explanation,'[]','[]','editorial',row.source_url,row.reference_date,'Gabarito existente na migração',Date.now(),null);
      }
      const revision=(current?.revision ?? (row.origin==='official' && body.state==='preliminary'?0:1))+1;
      await tx.run('INSERT INTO answer_key_versions VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',row.id,revision,body.state,JSON.stringify(accepted),
        explanation,JSON.stringify(alternatives),JSON.stringify(steps),provenance,source,date,reason,Date.now(),user.id);
      await tx.run('UPDATE questions SET key_state=?,solution=?,explanation=?,reference_date=? WHERE id=?',body.state,accepted[0] ?? row.solution,explanation,date,row.id);
      await audit(tx,user.id,'answer_key_revision',row.id);
      return {revision,state:body.state};
    });
  });
}
