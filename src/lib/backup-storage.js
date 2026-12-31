import { cleanPlan } from './logic.js';
import { cleanBackup } from './clean-backup.js';
import { SCHEMA_VERSION, createDefaultState, cleanTemplates, cleanBodyMetrics, cleanExerciseNotes, cleanNamedPlans } from './storage.js';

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
