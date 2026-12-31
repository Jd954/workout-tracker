import { addDays, convert, EXERCISES, isPlanned } from '../../lib/logic.js';
import { exportBackup, restoreBackup } from '../../lib/storage.js';
import { today } from '../../lib/format.js';

export function backupDue(s, now = today()) {
  const hasPlan = s.plan.some(isPlanned) || Object.keys(s.overrides || {}).length > 0;
  if (s.workouts.length < 5 && !hasPlan) return false;
  return !s.lastBackup || addDays(s.lastBackup, 30) < now || (hasPlan && s.planChanged);
}

export function parseBackup(text, current) {
  let raw;
  try { raw = JSON.parse(text); } catch { throw new Error('That file is not a workout backup'); }
  try {
    const data = restoreBackup(raw, current);
    const notes = new Map(raw.workouts.filter(w => w && typeof w.note === 'string' && w.note)
      .map(w => [String(w.id), w.note]));
    data.workouts = data.workouts.map(w => notes.has(w.id) ? { ...w, note: notes.get(w.id) } : w);
    return data;
  } catch {
    throw new Error('That file is not a workout backup');
  }
}

function mergeList(current = [], incoming = []) {
  const ids = new Set(current.map(x => x.id));
  return [...current, ...incoming.filter(x => !ids.has(x.id))];
}

// Same merge rules as the original app: incoming workouts replace matching IDs;
// existing plans, custom exercises, and notes are kept.
export function mergeBackup(current, data) {
  const ids = new Set(data.workouts.map(w => w.id));
  const known = new Set([...EXERCISES, ...current.custom].map(e => e.name));
  const toDay = day => day.skip || data.unit === current.unit ? day : {
    ...day,
    ex: (day.ex || []).map(e => e.w ? { ...e, w: String(convert(Number(e.w), data.unit, current.unit)) } : e),
  };
  const named = data.plans.map(p => ({ ...p, days: p.days.map(toDay) }));
  const templates = data.templates.map(t => data.unit === current.unit ? t : {
    ...t,
    ex: t.ex.map(e => e.target?.w ? { ...e, target: { ...e.target, w: convert(Number(e.target.w), data.unit, current.unit) } } : e),
  });
  return {
    ...current,
    workouts: current.workouts.filter(w => !ids.has(w.id)).concat(data.workouts),
    custom: current.custom.concat(data.custom.filter(c => !known.has(c.name))),
    plan: current.plan.map((p, i) => isPlanned(p) || !isPlanned(data.plan[i]) ? p : toDay(data.plan[i])),
    overrides: {
      ...Object.fromEntries(Object.entries(data.overrides).map(([k, v]) => [k, toDay(v)])),
      ...current.overrides,
    },
    exerciseNotes: { ...data.exerciseNotes, ...current.exerciseNotes },
    templates: mergeList(current.templates, templates),
    bodyMetrics: mergeList(current.bodyMetrics, data.bodyMetrics),
    plans: mergeList(current.plans, named),
  };
}

export function replaceBackup(current, data) {
  return { ...data, draft: current.draft, lastBackup: current.lastBackup, restAlert: current.restAlert };
}

// On an empty device, restoring a backup should restore everything exactly,
// including the backup's preferred unit.
export function isEmpty(s) {
  return !s.workouts.length && !s.custom.length && !s.plan.some(isPlanned) &&
    !Object.keys(s.overrides).length && !Object.keys(s.exerciseNotes || {}).length &&
    !s.templates.length && !s.bodyMetrics.length && !s.plans.length;
}

export async function sendBackup(state, mode = 'auto') {
  const name = 'workouts-' + today() + '.json';
  const file = new File([JSON.stringify(exportBackup(state), null, 1)], name, { type: 'application/json' });
  if (mode !== 'download' && navigator.canShare && navigator.share && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
    } catch (e) {
      if (e.name === 'AbortError') return false;
      throw new Error('Could not open the share menu');
    }
    return true;
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return true;
}

export const markBackup = s => ({ ...s, lastBackup: today(), planChanged: false });
