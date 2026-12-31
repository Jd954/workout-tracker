import { describe, it, expect } from 'vitest';
import { BODY, bodyForm, bodySeries, bodyUnit, bodyValue, newest, parseBody } from '../src/features/body-metrics/body.js';
import { migrateState, exportBackup, restoreBackup } from '../src/lib/storage.js';

const day = '2026-12-31';
const entry = { id: 'a', date: '2026-12-20', unit: 'lb', weight: 180, waist: 32, hips: 40, bodyFat: 20, note: 'Morning' };

describe('body metrics', () => {
  it('saves any filled fields and supports decimal commas', () => {
    const f = bodyForm(null, 'kg', day);
    expect(f.date).toBe(day);
    expect(parseBody({ ...f, waist: '82,5', note: '  after walk  ' }, 'kg', day).entry)
      .toEqual({ date: day, unit: 'kg', waist: 82.5, note: 'after walk' });
  });
  it('rejects empty, invalid, and future entries', () => {
    const f = bodyForm(null, 'lb', day);
    for (const patch of [{}, { weight: '-1' }, { weight: '0' }, { weight: 'abc' }, { weight: 'Infinity' },
      { bodyFat: '101' }, { weight: '180', date: '' }, { weight: '180', date: '2026-02-30' }, { weight: '180', date: '2027-01-01' }])
      expect(parseBody({ ...f, ...patch }, 'lb', day).error).toBeTruthy();
  });
  it('converts mixed units for display and charts', () => {
    expect(bodyUnit('waist', 'lb')).toBe('in');
    expect(bodyUnit('waist', 'kg')).toBe('cm');
    expect(bodyUnit('bodyFat', 'kg')).toBe('%');
    expect(bodyValue(entry, 'weight', 'kg')).toBe(81.6);
    expect(bodyValue(entry, 'waist', 'kg')).toBe(81.3);
    expect(bodyValue(entry, 'bodyFat', 'kg')).toBe(20);
    const kg = { id: 'b', date: day, unit: 'kg', weight: 80 };
    expect(bodySeries([kg, entry], 'weight', 'kg').map(p => p.value)).toEqual([81.6, 80]);
    expect(bodySeries([kg, entry], 'waist', 'lb')).toHaveLength(1);
    expect(newest([entry, kg]).map(m => m.id)).toEqual(['b', 'a']);
  });
  it('edits without changing untouched values across units and allows clearing fields', () => {
    const f = bodyForm(entry, 'kg', day);
    expect(parseBody(f, 'kg', day, entry).entry).toEqual(entry);
    const edited = parseBody({ ...f, waist: '', note: '', chest: '101.6', weight: '80' }, 'kg', day, entry).entry;
    expect(edited).toEqual({ id: 'a', date: entry.date, unit: 'lb', weight: 176.4, chest: 40, hips: 40, bodyFat: 20 });
  });
  it('preserves every body measurement through reload and backup restore', () => {
    const f = bodyForm(null, 'lb', day);
    for (const k of Object.keys(BODY)) f[k] = '10';
    const saved = { ...parseBody(f, 'lb', day).entry, id: 'all' };
    const state = migrateState({ bodyMetrics: [entry, saved] });
    expect(state.bodyMetrics).toEqual([entry, saved]);
    expect(restoreBackup(exportBackup(state)).bodyMetrics).toEqual([entry, saved]);
    const later = { id: 'later', date: day, unit: 'lb', weight: 170 };
    expect(bodySeries([later, saved], 'weight', 'lb').map(p => p.id)).toEqual(['all', 'later']);
  });
});
