import { convert, dayString, parseDay, num } from '../../lib/logic.js';

export const BODY = {
  weight: 'Weight', bodyFat: 'Body fat', waist: 'Waist', chest: 'Chest',
  arms: 'Arms', thighs: 'Thighs', hips: 'Hips',
};
const keys = Object.keys(BODY);

export const bodyUnit = (key, unit) =>
  key === 'weight' ? unit : key === 'bodyFat' ? '%' : unit === 'kg' ? 'cm' : 'in';

export function bodyValue(entry, key, unit) {
  const v = entry[key];
  if (v === null || v === undefined) return null;
  const from = entry.unit === 'kg' ? 'kg' : 'lb';
  if (from === unit || key === 'bodyFat') return v;
  if (key === 'weight') return convert(v, from, unit);
  return Math.round((unit === 'kg' ? v * 2.54 : v / 2.54) * 10) / 10;
}

export const newest = list => [...(list || [])].sort((a, b) => b.date.localeCompare(a.date));

export function bodySeries(list, key, unit) {
  return newest(list).reverse()
    .filter(m => m[key] !== null && m[key] !== undefined)
    .map(m => ({ date: m.date, value: bodyValue(m, key, unit), id: m.id }));
}

export function bodyForm(entry, unit, day) {
  const form = { date: entry?.date || day, note: entry?.note || '' };
  for (const k of keys) form[k] = entry?.[k] == null ? '' : String(bodyValue(entry, k, unit));
  return form;
}

export function parseBody(form, unit, day, original) {
  const date = form.date;
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(+parseDay(date)) || dayString(parseDay(date)) !== date)
    return { error: 'Choose a valid date.' };
  if (date > day && date !== original?.date) return { error: 'Choose today or an earlier date.' };
  const out = { ...(original || {}), date, unit: original?.unit || unit };
  const initial = original ? bodyForm(original, unit, day) : null;
  let count = 0;
  for (const k of keys) {
    const raw = String(form[k] ?? '').trim();
    if (!raw) { delete out[k]; continue; }
    if (initial && raw === initial[k]) { count++; continue; }
    const v = num(raw);
    if (v === null || v <= 0 || (k === 'bodyFat' && v > 100))
      return { error: k === 'bodyFat' ? 'Body fat must be greater than 0 and at most 100%.' : `${BODY[k]} must be a number greater than 0.` };
    out[k] = bodyValue({ [k]: v, unit }, k, out.unit);
    count++;
  }
  if (!count) return { error: 'Enter your weight or at least one measurement.' };
  const note = String(form.note || '').trim().slice(0, 200);
  if (note) out.note = note; else delete out.note;
  return { entry: out };
}
