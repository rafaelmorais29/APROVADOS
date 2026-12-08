import { createHash } from 'node:crypto';

export const opponents = [
  {id:'ico',name:'Ico',level:'Iniciante',avatar:'green',strength:.31,speed:.74,affinity:'Informática',
    style:'Curioso e tranquilo. Lê com calma e arrisca quando o tempo aperta.'},
  {id:'luma',name:'Luma',level:'Intermediário',avatar:'pink',strength:.50,speed:.62,affinity:'Língua Portuguesa',
    style:'Estudiosa. Presta mais atenção às pistas do enunciado.'},
  {id:'ravi',name:'Ravi',level:'Avançado',avatar:'blue',strength:.67,speed:.52,affinity:'Raciocínio Lógico',
    style:'Estrategista. Resolve por eliminação e administra o tempo.'},
  {id:'maia',name:'Maia',level:'Especialista',avatar:'amber',strength:.81,speed:.42,affinity:'Direito Administrativo',
    style:'Competitiva. Acelera nas questões que domina.'},
  {id:'atlas',name:'Atlas',level:'Mestre',avatar:'violet',strength:.94,speed:.31,affinity:'Matemática',
    style:'Minucioso e rápido. Dá trabalho até nas rodadas difíceis.'}
];
export const botId = id => 'bot-' + id;
function noise(seed,key) {
  return createHash('sha256').update(seed + ':' + key).digest().readUInt32BE() / 4294967296;
}
export function botMove(agent,item,seed,round,window) {
  const hardness = {'Fácil':.09,'Média':0,'Difícil':-.15}[item.difficulty] ?? 0;
  const affinity = agent.affinity===item.subject ? .06 : 0;
  const strength = Math.max(.08,Math.min(.98,agent.strength+hardness+affinity+(noise(seed,'form')-.5)*.08));
  const correct = noise(seed,'answer-'+round) < strength;
  const accepted = item.accepted ?? [item.solution];
  const wrong = item.alternatives.map((_,index)=>index).filter(index=>!accepted.includes(index));
  const selection = correct || !wrong.length ? accepted[0] : wrong[Math.floor(noise(seed,'choice-'+round)*wrong.length)];
  const tempo = agent.speed-hardness*.5-affinity*.4+(noise(seed,'time-'+round)-.5)*.18;
  return {selection,elapsed:Math.round(window*Math.max(.16,Math.min(.94,tempo)))};
}
export async function seedOpponents(db) {
  await db.transaction(async tx => {
    for (const bot of opponents) await tx.run(`INSERT INTO users
      (id,name,username,email,password,avatar,role,verified,ranking_visible,profile_access,created_at)
      VALUES (?,?,?,?,?,?,'bot',1,0,'private',?) ON CONFLICT DO NOTHING`,
      botId(bot.id),bot.name,botId(bot.id),botId(bot.id)+'@example.invalid','!',bot.avatar,Date.now());
  });
}
