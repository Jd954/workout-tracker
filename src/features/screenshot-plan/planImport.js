// Convert parsed plan days into templates and a named weekly plan.
const repsStart = reps => {
  const m = String(reps || '').match(/\d+/);
  return m ? m[0] : '';
};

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
        r: repsStart(e.reps),
        m: '',
        d: '',
      })),
    };
  });
  return { id: 'plan-' + now, name: (name || 'Imported plan').slice(0, 60), source, createdAt: now, days: week };
}
