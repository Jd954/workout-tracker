// Pure data logic (no page access), so it can be tested with Node.
(function (root) {
  const LB_PER_KG = 2.2046226218;

  const EXERCISES = [
    ['Bench Press', 'weight'], ['Incline Dumbbell Press', 'weight'], ['Overhead Press', 'weight'],
    ['Squat', 'weight'], ['Leg Press', 'weight'], ['Romanian Deadlift', 'weight'], ['Deadlift', 'weight'],
    ['Leg Curl', 'weight'], ['Leg Extension', 'weight'], ['Calf Raise', 'weight'], ['Hip Thrust', 'weight'],
    ['Barbell Row', 'weight'], ['Dumbbell Row', 'weight'], ['Seated Cable Row', 'weight'], ['Lat Pulldown', 'weight'],
    ['Lateral Raise', 'weight'], ['Face Pull', 'weight'], ['Bicep Curl', 'weight'], ['Hammer Curl', 'weight'],
    ['Tricep Pushdown', 'weight'], ['Dumbbell Bench Press', 'weight'], ['Chest Fly', 'weight'],
    ['Pull-up', 'body'], ['Push-up', 'body'], ['Dip', 'body'], ['Sit-up', 'body'], ['Lunge', 'body'],
    ['Running', 'cardio'], ['Cycling', 'cardio'], ['Rowing Machine', 'cardio'], ['Walking', 'cardio'],
  ].map(([name, kind]) => ({ name, kind }));

  const METRICS = {
    weight: [['top', 'Heaviest set'], ['e1rm', 'Est. 1-rep max'], ['volume', 'Total lifted']],
    body: [['reps', 'Best set'], ['totalReps', 'Total reps']],
    cardio: [['minutes', 'Minutes'], ['distance', 'Distance']],
  };

  const round1 = n => Math.round(n * 10) / 10;

  // "82,5" and "82.5" both work; anything that is not a number >= 0 becomes null.
  function num(v) {
    if (v === null || v === undefined || v === '') return null;
    const n = Number(String(v).trim().replace(',', '.'));
    return Number.isFinite(n) && n >= 0 ? n : null;
  }

  function convert(w, from, to) {
    if (w === null || w === undefined || from === to) return w;
    return round1(from === 'kg' ? w * LB_PER_KG : w / LB_PER_KG);
  }

  function pad(n) { return String(n).padStart(2, '0'); }
  function dayString(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
  function parseDay(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); }
  function addDays(s, n) { const d = parseDay(s); d.setDate(d.getDate() + n); return dayString(d); }
  function weekStart(s) { return addDays(s, -((parseDay(s).getDay() + 6) % 7)); } // Monday

  function validSet(kind, s) {
    return kind === 'cardio' ? s.m > 0 || s.d > 0 : s.r > 0 && (kind === 'body' || s.w !== null);
  }

  function metric(id, sets, unit) {
    if (!sets.length) return null;
    const w = s => convert(s.w, s.u, unit) || 0;
    const max = f => Math.max(...sets.map(f));
    const sum = f => sets.reduce((t, s) => t + f(s), 0);
    switch (id) {
      case 'top': return max(w);
      case 'e1rm': return round1(max(s => (s.r === 1 ? w(s) : w(s) * (1 + s.r / 30))));
      case 'volume': return Math.round(sum(s => w(s) * s.r));
      case 'reps': return max(s => s.r || 0);
      case 'totalReps': return sum(s => s.r || 0);
      case 'minutes': return round1(sum(s => s.m || 0));
      case 'distance': return round1(sum(s => s.d || 0));
    }
    return null;
  }

  const byDate = (a, b) => a.date.localeCompare(b.date) || (a.at || 0) - (b.at || 0);

  // One point per day that the exercise was done.
  function series(workouts, name, id, unit) {
    const days = new Map();
    for (const w of [...workouts].sort(byDate))
      for (const e of w.ex)
        if (e.name === name) days.set(w.date, (days.get(w.date) || []).concat(e.sets));
    return [...days].map(([date, sets]) => ({ date, sets, value: metric(id, sets, unit) })).filter(p => p.value !== null);
  }

  // Most recent earlier sets for an exercise, as of `date`.
  function lastSets(workouts, name, date, skipId) {
    const prior = workouts.filter(w => w.id !== skipId && w.date <= date).sort(byDate).reverse();
    for (const w of prior) {
      const e = w.ex.find(x => x.name === name);
      if (e && e.sets.length) return { date: w.date, sets: e.sets };
    }
    return null;
  }

  // Exercises where this workout beat every earlier one. A first time is not a record.
  function records(workouts, workout, kindOf, unit) {
    const main = { weight: 'e1rm', body: 'reps', cardio: 'distance' };
    const earlier = workouts.filter(w => w.id !== workout.id && byDate(w, workout) < 0);
    const out = [];
    for (const e of workout.ex) {
      const id = main[kindOf(e.name)];
      const now = metric(id, e.sets, unit);
      const before = earlier.flatMap(w => w.ex.filter(x => x.name === e.name)).map(x => metric(id, x.sets, unit));
      // 0.1 tolerance: unit conversion rounding must not create a record
      if (before.length && now > Math.max(...before) + 0.1) out.push(e.name);
    }
    return out;
  }

  // Consecutive weeks with a workout. The current week only counts once you have trained.
  function weekStreak(workouts, today) {
    const weeks = new Set(workouts.map(w => weekStart(w.date)));
    let wk = weekStart(today), n = 0;
    if (!weeks.has(wk)) wk = addDays(wk, -7);
    while (weeks.has(wk)) { n++; wk = addDays(wk, -7); }
    return n;
  }

  function weeklyCounts(workouts, today, n) {
    const first = addDays(weekStart(today), -7 * (n - 1));
    return Array.from({ length: n }, (_, i) => {
      const week = addDays(first, 7 * i);
      return { week, count: workouts.filter(w => weekStart(w.date) === week).length };
    });
  }

  function ticks(lo, hi, count = 4) {
    if (lo === hi) { const p = Math.max(1, Math.abs(lo) * 0.05); lo = Math.max(0, lo - p); hi += p; }
    const raw = (hi - lo) / count, mag = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 5, 10].map(m => m * mag).find(s => s >= raw);
    const start = Math.floor(lo / step + 1e-9), end = Math.ceil(hi / step - 1e-9);
    return Array.from({ length: end - start + 1 }, (_, i) => round1((start + i) * step * 10) / 10);
  }

  // Checks a backup file and keeps only fields the app understands.
  function cleanBackup(data) {
    if (!data || data.app !== 'workout-tracker' || !Array.isArray(data.workouts)) throw new Error('Not a workout backup');
    const kinds = ['weight', 'body', 'cardio'];
    const unit = u => (u === 'kg' ? 'kg' : 'lb');
    return {
      unit: unit(data.unit),
      custom: (Array.isArray(data.custom) ? data.custom : [])
        .filter(c => c && typeof c.name === 'string' && kinds.includes(c.kind))
        .map(c => ({ name: c.name, kind: c.kind })),
      workouts: data.workouts
        .filter(w => w && /^\d{4}-\d{2}-\d{2}$/.test(w.date) && Array.isArray(w.ex))
        .map(w => ({
          id: String(w.id), date: w.date, at: Number(w.at) || 0,
          ex: w.ex.filter(e => e && typeof e.name === 'string' && Array.isArray(e.sets)).map(e => ({
            name: e.name,
            sets: e.sets.map(s => ({ w: num(s.w), r: num(s.r), m: num(s.m), d: num(s.d), u: unit(s.u) })),
          })),
        })),
    };
  }

  const api = { EXERCISES, METRICS, num, convert, dayString, parseDay, addDays, weekStart, validSet, metric, byDate,
    series, lastSets, records, weekStreak, weeklyCounts, ticks, cleanBackup };
  if (typeof module !== 'undefined') module.exports = api; else root.Logic = api;
})(this);
