import { describe, it, expect } from 'vitest';
import { beginEdit, filterWorkouts, removeWorkout, saveEdit, undoRemove } from '../src/features/history/history.js';
import { createDefaultState } from '../src/lib/storage.js';

const set = (w, r, u = 'lb') => ({ w, r, m: null, d: null, u });
const first = {
  id: '1', date: '2026-12-28', at: 1, dur: 1800, label: 'Upper', note: 'Felt strong',
  ex: [
    { name: 'Bench Press', g: 'A', n: 1, sets: [set(135, 8), set(60, 6, 'kg')] },
    { name: 'Barbell Row', g: 'A', n: 2, sets: [set(100, 10)] },
  ],
};
const second = { id: '2', date: '2026-12-30', at: 2, label: 'Cardio', ex: [{ name: 'Running', sets: [{ w: null, r: null, m: 20, d: 2, u: 'lb' }] }] };
const kindOf = name => name === 'Running' ? 'cardio' : 'weight';
const initial = () => ({ ...createDefaultState(), workouts: [first, second] });

describe('history', () => {
  it('sorts newest first and searches and filters by exercise', () => {
    expect(filterWorkouts(initial().workouts).map(w => w.id)).toEqual(['2', '1']);
    expect(filterWorkouts(initial().workouts, 'bench').map(w => w.id)).toEqual(['1']);
    expect(filterWorkouts(initial().workouts, 'STRONG').map(w => w.id)).toEqual(['1']);
    expect(filterWorkouts(initial().workouts, '', 'Running').map(w => w.id)).toEqual(['2']);
    expect(filterWorkouts(initial().workouts, 'bench', 'Running')).toEqual([]);
  });

  it('edits a workout while preserving untouched sets, units, duration and supersets', () => {
    const s = initial();
    const e = beginEdit(first, 'lb');
    e.ex[0].sets[0].r = '9';
    e.note = 'Updated note';
    const out = saveEdit(s, '1', e, kindOf, '2026-12-31').workouts[0];
    expect(out.ex[0].sets[0]).toEqual(set(135, 9));
    expect(out.ex[0].sets[1]).toBe(first.ex[0].sets[1]);
    expect(out.ex.map(x => x.g)).toEqual(['A', 'A']);
    expect(out.dur).toBe(1800);
    expect(out.note).toBe('Updated note');
    expect(s.workouts[0]).toBe(first);
  });

  it('rejects invalid edits and normalizes supersets after removing an exercise', () => {
    const s = initial();
    const bad = beginEdit(first, 'lb');
    bad.ex[0].sets[0].r = '';
    expect(() => saveEdit(s, '1', bad, kindOf, '2026-12-31')).toThrow();
    bad.date = '2027-01-01';
    expect(() => saveEdit(s, '1', bad, kindOf, '2026-12-31')).toThrow();
    const e = beginEdit(first, 'lb');
    e.ex.pop();
    const out = saveEdit(s, '1', e, kindOf, '2026-12-31').workouts[0];
    expect(out.ex).toHaveLength(1);
    expect(out.ex[0].g).toBeUndefined();
  });

  it('deletes and undoes without changing newer workouts or drafts', () => {
    const draft = { id: null, date: '2026-12-31', ex: [] };
    const s = { ...initial(), draft };
    const removed = removeWorkout(s, '1');
    expect(removed.workouts).toEqual([second]);
    expect(removed.draft).toBe(draft);
    const restored = undoRemove(removed, { workout: first, index: 0, draft: null });
    expect(restored.workouts).toEqual([first, second]);
    expect(undoRemove(restored, { workout: first, index: 0 })).toBe(restored);
  });
});
