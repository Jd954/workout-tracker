import { describe, it, expect } from 'vitest';
import {
  STORAGE_KEY,
  SCHEMA_VERSION,
  loadState,
  saveState,
  migrateState,
  exportBackup,
  restoreBackup,
} from '../src/lib/storage.js';

function makeMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: k => map.delete(k),
  };
}

const sampleV1Data = {
  unit: 'lb',
  custom: [{ name: 'Cable Fly', kind: 'weight' }],
  workouts: [
    {
      id: 'w-legacy-1',
      date: '2026-12-28',
      at: 1798460000000,
      dur: 2740,
      label: 'Push Day',
      ex: [
        {
          name: 'Bench Press',
          g: 'A',
          n: 1,
          sets: [
            { w: 185, r: 8, m: null, d: null, u: 'lb' },
            { w: 185, r: 8, m: null, d: null, u: 'lb' },
          ],
        },
        {
          name: 'Barbell Row',
          g: 'A',
          n: 2,
          sets: [
            { w: 155, r: 10, m: null, d: null, u: 'lb' },
          ],
        },
      ],
    },
  ],
  plan: [
    { label: 'Push', ex: [{ name: 'Bench Press', sets: '3', w: '185', r: '8', m: '', d: '' }] },
    { label: '', ex: [] },
    { label: '', ex: [] },
    { label: '', ex: [] },
    { label: '', ex: [] },
    { label: '', ex: [] },
    { label: '', ex: [] },
  ],
  overrides: { '2026-12-25': { skip: true } },
  draft: null,
  lastBackup: '2026-12-20',
  planChanged: false,
  restAlert: 120,
};

describe('storage data continuity & migration', () => {
  it('reads existing v1 localStorage under workout-tracker-v1 unchanged including superset tags', () => {
    const store = makeMemoryStorage({ [STORAGE_KEY]: JSON.stringify(sampleV1Data) });
    const { state, loadFailed } = loadState(store);
    expect(loadFailed).toBe(false);
    expect(state.schemaVersion).toBe(SCHEMA_VERSION);
    expect(state.unit).toBe('lb');
    expect(state.restAlert).toBe(120);
    expect(state.workouts).toHaveLength(1);
    expect(state.workouts[0].ex[0].g).toBe('A');
    expect(state.workouts[0].ex[0].n).toBe(1);
    expect(state.workouts[0].ex[1].g).toBe('A');
    expect(state.workouts[0].ex[1].n).toBe(2);
    expect(state.overrides['2026-12-25']).toEqual({ skip: true });
    expect(state.templates).toEqual([]);
    expect(state.bodyMetrics).toEqual([]);
    expect(state.exerciseNotes).toEqual({});
    expect(state.plans).toEqual([]);
  });

  it('refuses to overwrite corrupt localStorage data', () => {
    const store = makeMemoryStorage({ [STORAGE_KEY]: '{not valid json' });
    const { state, loadFailed } = loadState(store);
    expect(loadFailed).toBe(true);
    const res = saveState(state, { loadFailed, storage: store });
    expect(res.ok).toBe(false);
    expect(store.getItem(STORAGE_KEY)).toBe('{not valid json');
  });

  it('restores legacy v1 backup files preserving superset tags and plan', () => {
    const restored = restoreBackup({ app: 'workout-tracker', ...sampleV1Data });
    expect(restored.workouts).toHaveLength(1);
    expect(restored.workouts[0].ex[0].g).toBe('A');
    expect(restored.workouts[0].ex[1].n).toBe(2);
    expect(restored.plan[0].label).toBe('Push');
    expect(restored.overrides['2026-12-25']).toEqual({ skip: true });
    expect(restored.schemaVersion).toBe(SCHEMA_VERSION);
  });

  it('round-trips v2 backups with templates, bodyMetrics, exerciseNotes, and plans', () => {
    const migrated = migrateState({
      ...sampleV1Data,
      templates: [{ id: 't1', name: 'Upper A', ex: [{ name: 'Bench Press', g: 'A', n: 1, sets: 4 }] }],
      bodyMetrics: [{ id: 'b1', date: '2026-12-30', weight: 182.4, unit: 'lb', waist: 32.5 }],
      exerciseNotes: { 'Bench Press': 'Pin height 4, pause on chest' },
      plans: [{ id: 'p1', name: '4-Day Split', source: 'screenshot', days: sampleV1Data.plan }],
    });
    const backup = exportBackup(migrated);
    const restored = restoreBackup(backup);
    expect(restored.templates).toHaveLength(1);
    expect(restored.templates[0].ex[0].g).toBe('A');
    expect(restored.bodyMetrics[0].weight).toBe(182.4);
    expect(restored.exerciseNotes['Bench Press']).toBe('Pin height 4, pause on chest');
    expect(restored.plans[0].name).toBe('4-Day Split');
  });
});

describe('restoreBackup session notes', () => {
  it('preserves session note on workouts during restoreBackup', () => {
    const restored = restoreBackup({
      app: 'workout-tracker',
      unit: 'lb',
      workouts: [{ id: 'w1', date: '2026-12-30', at: 1, note: 'Felt strong today', ex: [{ name: 'Bench Press', sets: [{ w: 135, r: 8, u: 'lb' }] }] }],
    });
    expect(restored.workouts[0].note).toBe('Felt strong today');
  });
});
