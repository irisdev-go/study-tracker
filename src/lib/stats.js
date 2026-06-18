import { addDays, dateKey } from './date';

export const categories = ['A', 'B', 'C'];

export function getLog(state, date, taskId) {
  return state.logs[date]?.[taskId] ?? { done: false, minutes: 0, completed: 0 };
}

export function dayEntries(state, date, filterCategory = 'all') {
  return state.tasks
    .filter((task) => filterCategory === 'all' || task.category === filterCategory)
    .map((task) => ({ task, log: getLog(state, date, task.id) }));
}

export function summarizeEntries(entries) {
  const total = entries.length;
  const done = entries.filter(({ log }) => log.done).length;
  const minutes = entries.reduce((sum, { log }) => sum + Number(log.minutes || 0), 0);
  const completed = entries.reduce((sum, { log }) => sum + Number(log.completed || 0), 0);
  return { total, done, minutes, completed, rate: total ? Math.round((done / total) * 100) : 0 };
}

export function calculateStreak(state) {
  let streak = 0;
  let cursor = dateKey(new Date());

  while (summarizeEntries(dayEntries(state, cursor)).done > 0) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }

  return streak;
}

export function heatLevel(minutes, done) {
  if (!minutes && !done) return 0;
  if (minutes < 30) return 1;
  if (minutes < 90) return 2;
  if (minutes < 180) return 3;
  return 4;
}
