const patents = ['Novato','Aspirante','Recruta','Concurseiro','Estrategista','Especialista','Veterano','Elite','Lendário','Empossado'];
export function player(row) {
  const level = Math.floor(row.xp / 200) + 1;
  return {
    id: row.id, name: row.name, username: row.username, career: row.career,
    avatar: row.avatar, xp: row.xp, level, patent: patents[Math.min(patents.length - 1, Math.floor((level - 1) / 3))]
  };
}
const brazilDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' });
export const dayKey = stamp => brazilDate.format(stamp);
export function dayOffset(day, offset) {
  const date = new Date(day + 'T12:00:00Z');
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

export async function dashboard(db, user) {
  const records = user ? await db.all(
    `SELECT a.id, a.question_id, a.created_at, a.correct, q.subject, q.difficulty
    FROM answers a INNER JOIN questions q ON q.id = a.question_id WHERE a.user_id = ? ORDER BY a.created_at DESC`, user.id) : [];
  const today = dayKey(Date.now());
  const days = new Map();
  const dailyAnswers = new Set();
  const scores = new Map();
  let correct = 0;
  for (const item of records) {
    const day = dayKey(Number(item.created_at));
    const list = days.get(day) ?? [];
    list.push(item);
    days.set(day, list);
    const score = scores.get(item.subject) ?? { name: item.subject, total: 0, correct: 0, weight: 0, earned: 0 };
    const ageDays = Math.max(0, (Date.now() - Number(item.created_at)) / 86400000);
    const weight = ({ 'Fácil': 1, 'Média': 1.25, 'Difícil': 1.5 }[item.difficulty] ?? 1) / (1 + ageDays / 30);
    score.total += 1;
    score.correct += item.correct;
    score.weight += weight;
    score.earned += weight * item.correct;
    scores.set(item.subject, score);
    correct += item.correct;
    if (item.correct && day === today) dailyAnswers.add(item.question_id);
  }
  let streak = 0;
  const start = days.has(today) ? 0 : -1;
  while (days.has(dayOffset(today, start - streak))) streak += 1;
  const achievements = [];
  if (correct >= 1) achievements.push({ name: 'Primeiro acerto', icon: 'target' });
  if (records.length >= 10) achievements.push({ name: 'Dez questões', icon: 'book' });
  if (streak >= 3) achievements.push({ name: 'Três dias de foco', icon: 'flame' });
  if (streak >= 30) achievements.push({ name: 'Trinta dias de estudo', icon: 'flame' });
  const firstPortuguese = [...new Map(records.filter(row => row.subject === 'Língua Portuguesa')
    .map(row => [row.question_id,row])).values()];
  if (firstPortuguese.length >= 10 && firstPortuguese.filter(row => row.correct).length >= firstPortuguese.length * .9) {
    achievements.push({ name: '90% em Português', icon: 'target' });
  }
  if (user) {
    const earned=await db.all('SELECT label AS name,icon FROM earned_achievements WHERE user_id=? ORDER BY earned_at DESC',user.id);
    achievements.push(...earned.filter(item=>!achievements.some(row=>row.name===item.name)));
  }
  return {
    correct, total: records.length, accuracy: records.length ? Math.round(correct / records.length * 100) : null,
    streak, daily: { current: Math.min(3, dailyAnswers.size), goal: 3 }, achievements,
    week: Array.from({ length: 7 }, (_, index) => {
      const date = dayOffset(today, index - 6);
      return { date, count: days.get(date)?.length ?? 0 };
    }),
    scores: [...scores.values()].map(score => ({
      name: score.name, total: score.total, correct: score.correct,
      mastery: score.total < 5 ? null : Math.round((score.earned + 2.5) / (score.weight + 5) * 100)
    })).sort((a, b) => a.correct / a.total - b.correct / b.total),
    history: records.slice(0, 25)
  };
}
