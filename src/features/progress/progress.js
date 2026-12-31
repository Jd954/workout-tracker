import { METRICS, addDays, series, ticks } from '../../lib/logic.js';

export function exerciseNames(workouts) {
  const counts = new Map();
  for (const w of workouts)
    for (const name of new Set(w.ex.map(e => e.name))) counts.set(name, (counts.get(name) || 0) + 1);
  return [...counts.keys()].sort((a, b) => counts.get(b) - counts.get(a) || a.localeCompare(b));
}

export const metricUnit = (id, unit) =>
  ({ top: unit, e1rm: unit, volume: unit, reps: 'reps', totalReps: 'reps', minutes: 'min', distance: 'mi' })[id];

export function liftData(workouts, name, kind, chosen, range, unit, day) {
  const metrics = METRICS[kind] || METRICS.weight;
  const id = metrics.some(m => m[0] === chosen) ? chosen : metrics[0][0];
  const from = range === 'all' ? '' : addDays(day, -Number(range));
  const records = metrics.map(([key, label]) => {
    const points = series(workouts, name, key, unit);
    const best = points.reduce((b, p) => !b || p.value > b.value ? p : b, null);
    return { key, label, best, points };
  });
  return { id, metrics, points: records.find(r => r.key === id).points.filter(p => p.date >= from), records };
}

export function scale(points) {
  const values = points.map(p => p.value);
  const t = ticks(Math.min(...values), Math.max(...values));
  return t;
}
