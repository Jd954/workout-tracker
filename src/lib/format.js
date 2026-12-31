import { dayString, parseDay, convert, num } from './logic.js';

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const today = () => dayString(new Date());

export const fmt = n => Number(n).toLocaleString('en-US', { maximumFractionDigits: 1 });

export function niceDay(s, opts = { weekday: 'short', month: 'short', day: 'numeric' }) {
  if (!s) return '';
  const options = s.slice(0, 4) !== today().slice(0, 4) ? { ...opts, year: 'numeric' } : opts;
  return parseDay(s).toLocaleDateString('en-US', options);
}

export function fieldsFor(kind, unit) {
  return {
    weight: [['w', unit], ['r', 'reps']],
    body: [['w', `+${unit} (opt)`], ['r', 'reps']],
    cardio: [['m', 'min'], ['d', 'mi']],
  }[kind] || [['w', unit], ['r', 'reps']];
}

export function setText(kind, s, unit) {
  if (kind === 'cardio') return [s.m ? `${fmt(s.m)} min` : '', s.d ? `${fmt(s.d)} mi` : ''].filter(Boolean).join(', ');
  const w = convert(s.w, s.u, unit);
  if (kind === 'body') return w ? `${s.r} (+${fmt(w)})` : `${s.r}`;
  return `${fmt(w || 0)}×${s.r}`;
}

export function setsText(kind, sets, unit) {
  return sets.map(s => setText(kind, s, unit)).join(kind === 'cardio' ? ' · ' : ', ');
}

export function targetText(kind, t, unit) {
  if (!t) return '';
  const n = k => num(t[k]);
  if (kind === 'cardio') return [n('m') ? `${fmt(n('m'))} min` : '', n('d') ? `${fmt(n('d'))} mi` : ''].filter(Boolean).join(', ');
  const sets = n('sets'), r = n('r'), w = n('w');
  let out = sets && r ? `${fmt(sets)} × ${fmt(r)}` : sets ? `${fmt(sets)} sets` : r ? `${fmt(r)} reps` : '';
  if (w) out += `${out ? ' ' : ''}${kind === 'body' ? '+' : '@ '}${fmt(w)} ${unit}`;
  return out;
}
