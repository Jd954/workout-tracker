// Convert parsed plan days into templates and a named weekly plan.
const cleanReps = reps => {
  const t = String(reps || '').trim().replace(/[–—]/g, '-');
  const rng = t.match(/(\d+)\s*-\s*(\d+)/);
  if (rng) return rng[1] + '-' + rng[2];
  const m = t.match(/\d+/);
  return m ? m[0] : '';
};

function editDist(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 3;
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = a[i - 1] === b[j - 1] ? prev : 1 + Math.min(prev, dp[j], dp[j - 1]);
      prev = tmp;
    }
  }
  return dp[b.length];
}

export function suggestExerciseName(name, knownNames) {
  const raw = String(name || '').trim();
  if (raw.length < 4 || !knownNames || !knownNames.length) return null;
  const norm = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  const key = norm(raw);
  if (!key) return null;
  let best = null, bestDist = 3;
  for (const k of knownNames) {
    if (k.toLowerCase() === raw.toLowerCase()) return null;
    const nk = norm(k);
    if (nk === key) return k;
    const d = editDist(key, nk);
    if (d < bestDist && d <= (key.length >= 7 ? 2 : 1)) { best = k; bestDist = d; }
  }
  return best;
}

export const dayName = d => [d.day, d.title].filter(Boolean).join(' · ') || 'Workout';

export function emptyDays(days) {
  return days.map((d, i) => (d.exercises.length ? -1 : i)).filter(i => i >= 0);
}

export function daysToTemplates(days, now = Date.now()) {
  return days.filter(d => d.exercises.length).map((d, i) => ({
    id: 'tpl-' + now + '-' + i,
    name: dayName(d).slice(0, 60),
    updatedAt: now,
    ex: d.exercises.filter(e => e.name.trim()).map(e => ({
      name: e.name.trim().slice(0, 60),
      sets: Math.max(1, Math.min(20, Math.round(Number(e.sets) || 3))),
      target: {
        sets: Math.max(1, Math.min(20, Math.round(Number(e.sets) || 3))),
        ...(e.reps ? { r: String(e.reps) } : {}),
        ...(e.note ? { note: e.note } : {}),
      },
    })),
  }));
}

const blankDay = () => ({ label: '', ex: [] });

export function daysToNamedPlan(days, name, source, now = Date.now()) {
  const week = Array.from({ length: 7 }, blankDay);
  days.filter(d => d.exercises.length).slice(0, 7).forEach((d, i) => {
    week[i] = {
      label: (d.title || d.day || '').slice(0, 40),
      ex: d.exercises.filter(e => e.name.trim()).map(e => ({
        name: e.name.trim().slice(0, 60),
        sets: String(e.sets || ''),
        w: '',
        r: cleanReps(e.reps),
        m: '',
        d: '',
      })),
    };
  });
  return { id: 'plan-' + now, name: (name || 'Imported plan').slice(0, 60), source, createdAt: now, days: week };
}
