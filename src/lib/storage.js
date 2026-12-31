import {
  cleanPlan,
  cleanOverrides,
  cleanBackup,
  cleanGroupTag,
  num,
} from './logic.js';

export const STORAGE_KEY = 'workout-tracker-v1';
export const SCHEMA_VERSION = 2;
export const REST_OPTIONS = [0, 60, 90, 120, 180];

const isDay = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);

export function cleanTemplates(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter(t => t && typeof t.name === 'string' && Array.isArray(t.ex))
    .map(t => ({
      id: String(t.id || `tpl-${Math.random().toString(36).slice(2, 9)}`),
      name: t.name.trim().slice(0, 60),
      updatedAt: Number(t.updatedAt) || Date.now(),
      ex: t.ex
        .filter(e => e && typeof e.name === 'string')
        .map(e => {
          const tag = cleanGroupTag(e);
          const sets = Math.max(1, Math.min(20, Math.round(num(e.sets) || 3)));
          return {
            name: e.name.slice(0, 60),
            sets,
            ...(tag ? { g: tag.g, n: tag.n } : {}),
            ...(e.target && typeof e.target === 'object' ? { target: e.target } : {}),
          };
        }),
    }))
    .filter(t => t.name);
}

export function cleanBodyMetrics(list) {
  if (!Array.isArray(list)) return [];
  const fields = ['weight', 'waist', 'chest', 'arms', 'thighs', 'hips', 'bodyFat'];
  return list
    .filter(m => m && isDay(m.date))
    .map(m => {
      const out = {
        id: String(m.id || `bm-${m.date}-${Math.random().toString(36).slice(2, 6)}`),
        date: m.date,
        unit: m.unit === 'kg' ? 'kg' : 'lb',
      };
      for (const f of fields) {
        const v = num(m[f]);
        if (v !== null) out[f] = v;
      }
      if (typeof m.note === 'string' && m.note.trim()) out.note = m.note.trim().slice(0, 200);
      return out;
    });
}

export function cleanExerciseNotes(obj) {
  const out = {};
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return out;
  for (const [k, v] of Object.entries(obj)) {
    if (typeof k === 'string' && k.trim() && typeof v === 'string' && v.trim()) {
      out[k.trim().slice(0, 60)] = v.trim().slice(0, 500);
    }
  }
  return out;
}

export function cleanNamedPlans(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter(p => p && typeof p.name === 'string' && Array.isArray(p.days))
    .map(p => ({
      id: String(p.id || `plan-${Math.random().toString(36).slice(2, 9)}`),
      name: p.name.trim().slice(0, 60),
      source: typeof p.source === 'string' ? p.source.slice(0, 40) : 'manual',
      createdAt: Number(p.createdAt) || Date.now(),
      days: cleanPlan(p.days),
    }))
    .filter(p => p.name);
}

export function createDefaultState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    unit: 'lb',
    custom: [],
    workouts: [],
    plan: cleanPlan(null),
    overrides: {},
    draft: null,
    lastBackup: null,
    planChanged: false,
    restAlert: 90,
    templates: [],
    bodyMetrics: [],
    exerciseNotes: {},
    plans: [],
  };
}

export function migrateState(raw) {
  const base = createDefaultState();
  if (!raw || typeof raw !== 'object') return base;
  const restAlert = typeof raw.restAlert === 'number' && Number.isFinite(raw.restAlert) && raw.restAlert >= 0
    ? raw.restAlert
    : base.restAlert;

  return {
    ...base,
    unit: raw.unit === 'kg' ? 'kg' : 'lb',
    custom: Array.isArray(raw.custom)
      ? raw.custom.filter(c => c && typeof c.name === 'string' && ['weight', 'body', 'cardio'].includes(c.kind))
        .map(c => ({ name: c.name, kind: c.kind }))
      : [],
    workouts: Array.isArray(raw.workouts) ? raw.workouts : [],
    plan: cleanPlan(raw.plan),
    overrides: cleanOverrides(raw.overrides),
    draft: raw.draft && typeof raw.draft === 'object' ? raw.draft : null,
    lastBackup: isDay(raw.lastBackup) ? raw.lastBackup : null,
    planChanged: Boolean(raw.planChanged),
    restAlert,
    templates: cleanTemplates(raw.templates),
    bodyMetrics: cleanBodyMetrics(raw.bodyMetrics),
    exerciseNotes: cleanExerciseNotes(raw.exerciseNotes),
    plans: cleanNamedPlans(raw.plans),
    schemaVersion: SCHEMA_VERSION,
  };
}

export function loadState(storage = globalThis.localStorage) {
  try {
    const rawText = storage?.getItem(STORAGE_KEY);
    if (!rawText) return { state: createDefaultState(), loadFailed: false };
    const parsed = JSON.parse(rawText);
    return { state: migrateState(parsed), loadFailed: false };
  } catch {
    return { state: createDefaultState(), loadFailed: true };
  }
}

export function saveState(state, { loadFailed = false, storage = globalThis.localStorage } = {}) {
  if (loadFailed) return { ok: false, reason: 'load_failed' };
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify({ ...state, schemaVersion: SCHEMA_VERSION }));
    return { ok: true };
  } catch {
    return { ok: false, reason: 'quota' };
  }
}

export function exportBackup(state) {
  return {
    app: 'workout-tracker',
    version: SCHEMA_VERSION,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    unit: state.unit,
    custom: state.custom,
    workouts: state.workouts,
    plan: state.plan,
    overrides: state.overrides,
    templates: state.templates || [],
    bodyMetrics: state.bodyMetrics || [],
    exerciseNotes: state.exerciseNotes || {},
    plans: state.plans || [],
  };
}

export function restoreBackup(raw, currentState = createDefaultState()) {
  const cleaned = cleanBackup(raw);
  return {
    ...createDefaultState(),
    unit: cleaned.unit,
    custom: cleaned.custom,
    workouts: cleaned.workouts,
    plan: cleaned.plan || cleanPlan(null),
    overrides: cleaned.overrides || {},
    draft: null,
    lastBackup: currentState.lastBackup || null,
    planChanged: false,
    restAlert: currentState.restAlert ?? 90,
    templates: cleanTemplates(raw?.templates),
    bodyMetrics: cleanBodyMetrics(raw?.bodyMetrics),
    exerciseNotes: cleanExerciseNotes(raw?.exerciseNotes),
    plans: cleanNamedPlans(raw?.plans),
    schemaVersion: SCHEMA_VERSION,
  };
}
