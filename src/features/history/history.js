import { convert, byDate, dayString, parseDay, num, validSet, normalizeGroups } from '../../lib/logic.js';

export function filterWorkouts(workouts, query = '', exercise = '') {
  const q = query.trim().toLowerCase();
  return workouts.filter(w =>
    (!exercise || w.ex.some(e => e.name === exercise)) &&
    (!q || [w.label, w.date, w.note, ...w.ex.map(e => e.name)].filter(Boolean).join(' ').toLowerCase().includes(q))
  ).sort((a, b) => byDate(b, a));
}

const fields = ['w', 'r', 'm', 'd'];

export function beginEdit(w, unit) {
  return {
    ...w,
    ex: w.ex.map((e, from) => ({
      from,
      ...e,
      sets: e.sets.map((s, j) => ({ ...s, w: unit ? convert(s.w, s.u, unit) : s.w, u: unit || s.u, from: j })),
    })),
  };
}

export function saveEdit(state, id, edit, kindOf, now) {
  const date = edit.date;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '') || dayString(parseDay(date)) !== date || date > now)
    throw new Error('Choose today or an earlier date.');
  if (!edit.ex.length) throw new Error('Keep at least one exercise.');
  const old = state.workouts.find(w => w.id === id);
  if (!old) throw new Error('This workout no longer exists.');

  const ex = edit.ex.map(e => {
    const { from, ...rest } = e;
    if (!e.sets.length) throw new Error('Keep at least one set for ' + e.name + '.');
    const source = from == null ? null : old.ex[from];
    return {
      ...rest,
      sets: e.sets.map((s, i) => {
        const { from: j, ...out } = s;
        const original = source && j != null ? source.sets[j] : null;
        for (const f of fields) {
          const v = s[f];
          out[f] = v === '' || v == null ? null : num(v);
          if (out[f] === null && v !== '' && v != null)
            throw new Error('Check ' + e.name + ', set ' + (i + 1) + '.');
        }
        if (!validSet(kindOf(e.name), out)) throw new Error('Complete ' + e.name + ', set ' + (i + 1) + '.');
        if (!original) return out;
        const sameWeight = out.w === (convert(original.w, original.u, out.u) ?? null);
        if (sameWeight) { out.w = original.w; out.u = original.u; }
        if (sameWeight && ['r', 'm', 'd'].every(f => out[f] === (original[f] ?? null))) return original;
        return out;
      }),
    };
  });

  const next = { ...old, date, ex: ex.length === old.ex.length ? ex : normalizeGroups(ex) };
  for (const [f, limit] of [['label', 40], ['note', 500]]) {
    if ((edit[f] || '') === (old[f] || '')) continue;
    const v = (edit[f] || '').trim().slice(0, limit);
    if (v) next[f] = v;
    else delete next[f];
  }
  return {
    ...state,
    workouts: state.workouts.map(w => w.id === id ? next : w),
  };
}

export function removeWorkout(state, id) {
  return {
    ...state,
    workouts: state.workouts.filter(w => w.id !== id),
    draft: state.draft?.id === id ? null : state.draft,
  };
}

export function undoRemove(state, { workout, index, draft }) {
  if (state.workouts.some(w => w.id === workout.id)) return state;
  const workouts = [...state.workouts];
  workouts.splice(Math.min(index, workouts.length), 0, workout);
  return { ...state, workouts, draft: state.draft || draft || null };
}
