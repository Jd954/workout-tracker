import { afterEach, describe, it, expect, vi } from 'vitest';
import { createDefaultState, exportBackup, migrateState } from '../src/lib/storage.js';
import { backupDue, isEmpty, markBackup, mergeBackup, parseBackup, replaceBackup, sendBackup } from '../src/features/backup/backup.js';

const workout = { id: '1', date: '2026-12-28', at: 1, label: 'Legs', ex: [{ name: 'Leg Press', sets: [{ w: 100, r: 10, m: null, d: null, u: 'kg' }] }] };
const legacy = {
  app: 'workout-tracker', unit: 'kg', custom: [], workouts: [workout],
  plan: [{ label: 'Legs', ex: [{ name: 'Leg Press', w: '100', r: '10', sets: '3' }] }],
  overrides: {},
};
afterEach(() => vi.unstubAllGlobals());

describe('backup and restore', () => {
  it('restores legacy v1 backups and merges without dropping current data', () => {
    const current = createDefaultState();
    current.workouts = [{ ...workout, id: '2' }];
    current.draft = { id: null, ex: [] };
    const data = parseBackup(JSON.stringify(legacy), current);
    const merged = mergeBackup(current, data);
    expect(merged.workouts.map(w => w.id)).toEqual(['2', '1']);
    expect(merged.plan[0].ex[0].w).toBe('220.5');
    expect(merged.draft).toBe(current.draft);
    expect(mergeBackup(merged, data).workouts).toHaveLength(2);
    expect(isEmpty(createDefaultState())).toBe(true);
  });

  it('round-trips v2 data including persistent and session notes', () => {
    const state = migrateState({
      ...legacy, workouts: [{ ...workout, note: 'Knee felt good' }],
      exerciseNotes: { 'Leg Press': 'Seat 4' },
      templates: [{ id: 't1', name: 'Legs', updatedAt: 1, ex: [{ name: 'Leg Press', sets: 3 }] }],
      bodyMetrics: [{ id: 'b1', date: '2026-12-28', unit: 'kg', weight: 80 }],
    });
    const backup = exportBackup(state);
    const restored = replaceBackup(createDefaultState(), parseBackup(JSON.stringify(backup), createDefaultState()));
    const strip = b => { const { exportedAt, ...rest } = b; return rest; };
    expect(strip(exportBackup(restored))).toEqual(strip(backup));
    const merged = mergeBackup({ ...createDefaultState(), exerciseNotes: { 'Leg Press': 'Seat 5' } }, restored);
    expect(merged.exerciseNotes['Leg Press']).toBe('Seat 5');
    expect(merged.workouts[0].note).toBe('Knee felt good');
  });

  it('rejects invalid files', () => {
    expect(() => parseBackup('nope', createDefaultState())).toThrow('That file is not a workout backup');
    expect(() => parseBackup('{"app":"other","workouts":[]}', createDefaultState())).toThrow();
  });

  it('reminds after 30 days or a changed routine and clears after backup', () => {
    const s = migrateState(legacy);
    expect(backupDue(createDefaultState(), '2026-12-31')).toBe(false);
    expect(backupDue(s, '2026-12-31')).toBe(true);
    expect(backupDue({ ...s, lastBackup: '2026-12-01' }, '2026-12-31')).toBe(false);
    expect(backupDue({ ...s, lastBackup: '2026-11-30' }, '2026-12-31')).toBe(true);
    expect(backupDue({ ...s, lastBackup: '2026-12-31', planChanged: true }, '2026-12-31')).toBe(true);
    expect(backupDue(markBackup({ ...s, planChanged: true }))).toBe(false);
  });

  it('shares backup files and does not count a cancelled share', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { canShare: () => true, share });
    expect(await sendBackup(createDefaultState())).toBe(true);
    const file = share.mock.calls[0][0].files[0];
    expect(file.name).toMatch(/^workouts-\d{4}-\d{2}-\d{2}\.json$/);
    expect(JSON.parse(await file.text()).app).toBe('workout-tracker');
    share.mockRejectedValue(Object.assign(new Error('cancel'), { name: 'AbortError' }));
    expect(await sendBackup(createDefaultState())).toBe(false);
  });
});
