import { dashboard,player } from './progress.js';

const items = [
  {id:'starter',label:'Traje de Cadete',slot:'suit',icon:'✦',level:1,correct:0,cost:0},
  {id:'aurora',label:'Fundo Aurora',slot:'background',icon:'☾',level:1,correct:3,cost:10},
  {id:'visor',label:'Visor Dourado',slot:'accessory',icon:'◈',level:2,correct:10,cost:15},
  {id:'cadet',label:'Chapéu de Explorador',slot:'head',icon:'★',level:2,correct:10,cost:20},
  {id:'cheer',label:'Expressão Confiante',slot:'expression',icon:'✧',level:2,correct:12,cost:20},
  {id:'orbit',label:'Animação em Órbita',slot:'animation',icon:'⟳',level:3,correct:18,cost:25},
  {id:'eclipse',label:'Traje Eclipse',slot:'suit',icon:'◒',level:4,correct:25,cost:35},
  {id:'nova',label:'Efeito Supernova',slot:'effect',icon:'✷',level:5,correct:40,cost:45},
  {id:'crown',label:'Coroa da Arena',slot:'head',icon:'♛',level:4,correct:20,cost:35,achievement:'first-battle'}
];
export async function wallet(db,user) {
  const result = await db.one(`SELECT
    COALESCE((SELECT SUM(coins) FROM challenge_claims WHERE user_id=?),0)+
    COALESCE((SELECT SUM(coins) FROM season_awards WHERE user_id=?),0)-
    COALESCE((SELECT SUM(cost) FROM mascot_inventory WHERE user_id=?),0)+
    COALESCE((SELECT SUM(coins) FROM adventure_rewards WHERE user_id=?),0) AS coins`,user,user,user,user);
  return Number(result.coins);
}
export function mountMascot({route,db,check,requireUser}) {
  async function progress(writer,user) {
    const current = await writer.one('SELECT xp FROM users WHERE id=?',user.id);
    const result = await writer.one('SELECT COUNT(DISTINCT question_id) AS n FROM answers WHERE user_id=? AND correct=1',user.id);
    const earned = (await writer.all('SELECT code FROM earned_achievements WHERE user_id=?',user.id)).map(row => row.code);
    return {level:player(current).level,correct:Number(result.n),earned};
  }
  const eligible = (item,status) => status.level>=item.level && status.correct>=item.correct &&
    (!item.achievement || status.earned.includes(item.achievement));
  route('GET','/api/mascot',async ({user}) => {
    if (!user) return {items:items.map(item => ({...item,owned:item.id==='starter',eligible:item.id==='starter'})),coins:0,
      equipped:{suit:'starter'},muted:false,frequency:'balanced',level:1,correct:0,mood:'hello'};
    const status = await progress(db,user);
    const rows = await db.all('SELECT item FROM mascot_inventory WHERE user_id=?',user.id);
    const gear = await db.all('SELECT slot,item FROM mascot_equipped WHERE user_id=?',user.id);
    const profile = await db.one('SELECT muted,frequency FROM mascot_profiles WHERE user_id=?',user.id);
    const stats = await dashboard(db,user);
    const records = stats.history.slice(0,10);
    const first = records.slice(0,5).filter(row => row.correct).length;
    const previous = records.slice(5,10).filter(row => row.correct).length;
    const mood = stats.streak>=3 ? 'streak' : records.length===10 && first>previous+1 ? 'improving' :
      stats.total>0 && stats.streak===0 ? 'returning' : stats.total>=5 && stats.accuracy<60 ? 'review' : 'hello';
    return {items:items.map(item => ({...item,owned:item.id==='starter' || rows.some(row => row.item===item.id),eligible:eligible(item,status)})),
      equipped:{suit:'starter',...Object.fromEntries(gear.map(row => [row.slot,row.item]))},coins:await wallet(db,user.id),muted:Boolean(profile?.muted),
      level:status.level,correct:status.correct,mood,frequency:profile?.frequency ?? 'balanced',stage:status.level>=5 ? 'Comandante' : status.level>=3 ? 'Explorador' : 'Cadete'};
  });
  route('POST','/api/mascot/shop/:id',async ({user,params}) => {
    requireUser(user);
    const item = items.find(item => item.id===params.id);
    check(item && item.cost>0,'Item indisponível.',404);
    return db.transaction(async tx => {
      await tx.run('UPDATE users SET xp=xp WHERE id=?',user.id);
      check(!await tx.one('SELECT item FROM mascot_inventory WHERE user_id=? AND item=?',user.id,item.id),'Você já possui este item.',409);
      check(eligible(item,await progress(tx,user)),'Avance no estudo para desbloquear o item.');
      check(await wallet(tx,user.id)>=item.cost,'Moedas insuficientes.');
      await tx.run('INSERT INTO mascot_inventory VALUES (?,?,?,?)',user.id,item.id,item.cost,Date.now());
      return {item:item.id,coins:await wallet(tx,user.id)};
    });
  });
  route('PUT','/api/mascot/equip/:slot',async ({user,params,body}) => {
    requireUser(user);
    const slot = params.slot;
    check(items.some(item => item.slot===slot),'Categoria inválida.');
    const item = items.find(item => item.id===body.item && item.slot===slot);
    if (body.item) check(item && (item.id==='starter' || await db.one('SELECT item FROM mascot_inventory WHERE user_id=? AND item=?',
      user.id,item.id)),'Este item ainda não está disponível.',403);
    await db.transaction(async tx => {
      await tx.run('UPDATE users SET xp=xp WHERE id=?',user.id);
      if (item) await tx.run('INSERT INTO mascot_equipped VALUES (?,?,?) ON CONFLICT (user_id,slot) DO UPDATE SET item=excluded.item',user.id,slot,item.id);
      else await tx.run('DELETE FROM mascot_equipped WHERE user_id=? AND slot=?',user.id,slot);
      const featured = await tx.one(`SELECT item FROM mascot_equipped WHERE user_id=?
        ORDER BY CASE slot WHEN 'suit' THEN 0 WHEN 'accessory' THEN 1 ELSE 2 END,slot LIMIT 1`,user.id);
      await tx.run(`INSERT INTO mascot_profiles (user_id,equipped) VALUES (?,?) ON CONFLICT(user_id) DO UPDATE SET equipped=excluded.equipped`,
        user.id,featured?.item ?? 'starter');
    });
    return {ok:true};
  });
  route('PUT','/api/mascot/preferences',async ({user,body}) => {
    requireUser(user);
    check(typeof body.muted==='boolean','Preferência inválida.');
    const current=await db.one('SELECT frequency FROM mascot_profiles WHERE user_id=?',user.id);
    const frequency=body.frequency ?? current?.frequency ?? 'balanced';
    check(['on-demand','rare','balanced'].includes(frequency),'Frequência inválida.');
    await db.run(`INSERT INTO mascot_profiles (user_id,muted,frequency) VALUES (?,?,?) ON CONFLICT(user_id) DO UPDATE
      SET muted=excluded.muted,frequency=excluded.frequency`,user.id,Number(body.muted),frequency);
    return {ok:true};
  });
}
