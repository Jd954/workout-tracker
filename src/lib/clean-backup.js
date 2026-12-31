import { num, cleanPlan, cleanOverrides, cleanGroupTag } from './logic.js';
function withSavedGroup(e, base) { const tag = cleanGroupTag(e); return tag ? { ...base, g: tag.g, n: tag.n } : base; }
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
          ...(num(w.dur) ? { dur: num(w.dur) } : {}),
          ...(typeof w.label === 'string' && w.label ? { label: w.label.slice(0, 40) } : {}),
          ...(typeof w.note === 'string' && w.note.trim() ? { note: w.note.trim().slice(0, 500) } : {}),
          ex: w.ex.filter(e => e && typeof e.name === 'string' && Array.isArray(e.sets)).map(e => withSavedGroup(e, {
            name: e.name,
            sets: e.sets.map(s => ({ w: num(s.w), r: num(s.r), m: num(s.m), d: num(s.d), u: unit(s.u) })),
          })),
        })),
      plan: Array.isArray(data.plan) ? cleanPlan(data.plan) : null,
      overrides: cleanOverrides(data.overrides),
    };
  }




export { cleanBackup };
