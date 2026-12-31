import { describe, it, expect } from 'vitest';
import { exerciseNames, liftData, metricUnit, scale } from '../src/features/progress/progress.js';
import { weekStreak, weeklyCounts } from '../src/lib/logic.js';

const set = (w, r, u = 'lb') => ({ w, r, u });
const workouts = [
  { id: '1', date: '2026-08-01', ex: [{ name: 'Bench Press', sets: [set(100, 10)] }] },
  { id: '2', date: '2026-12-22', ex: [{ name: 'Bench Press', sets: [set(150, 5)] }, { name: 'Pull-up', sets: [{ r: 8 }] }] },
  { id: '3', date: '2026-12-30', ex: [{ name: 'Bench Press', sets: [set(100, 1, 'kg'), set(200, 5)] }, { name: 'Running', sets: [{ m: 30, d: 3 }] }] },
  { id: '4', date: '2026-12-30', ex: [{ name: 'Bench Press', sets: [set(205, 3)] }] },
];

describe('progress', () => {
  it('lists exercises by frequency, counting each workout once', () => {
    expect(exerciseNames(workouts)).toEqual(['Bench Press', 'Pull-up', 'Running']);
    expect(exerciseNames([])).toEqual([]);
  });
  it('filters by date, combines same-day sessions and keeps all-time records', () => {
    const d = liftData(workouts, 'Bench Press', 'weight', 'top', '90', 'lb', '2026-12-31');
    expect(d.points.map(p => [p.date, p.value])).toEqual([['2026-12-22', 150], ['2026-12-30', 220.5]]);
    expect(d.records.find(r => r.key === 'e1rm').best.value).toBe(233.3);
    expect(liftData(workouts, 'Bench Press', 'weight', 'top', 'all', 'lb', '2026-12-31').points).toHaveLength(3);
  });
  it('supports bodyweight and cardio metrics and converts units', () => {
    const b = liftData(workouts, 'Pull-up', 'body', 'top', 'all', 'lb', '2026-12-31');
    expect(b.id).toBe('reps');
    expect(b.points[0].value).toBe(8);
    expect(liftData(workouts, 'Running', 'cardio', 'distance', 'all', 'kg', '2026-12-31').points[0].value).toBe(3);
    expect(liftData([workouts[0]], 'Bench Press', 'weight', 'e1rm', 'all', 'kg', '2026-12-31').points[0].value).toBe(60.5);
    expect(metricUnit('distance', 'kg')).toBe('mi');
    expect(liftData([workouts[0]], 'Bench Press', 'weight', 'top', '30', 'lb', '2026-12-31').points).toEqual([]);
  });
  it('scales single and flat series and counts weeks', () => {
    const t = scale([{ value: 180 }]);
    expect(t[0]).toBeLessThan(180);
    expect(t[t.length - 1]).toBeGreaterThan(180);
    expect(weekStreak(workouts, '2026-12-31')).toBe(2);
    expect(weeklyCounts(workouts, '2026-12-31', 2).map(w => w.count)).toEqual([1, 2]);
  });
});
