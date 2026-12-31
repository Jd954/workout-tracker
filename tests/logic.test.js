import { describe, it, expect } from 'vitest';
import {
  exerciseBlocks,
  groupExercises,
  ungroupExercises,
  records,
  lastSets,
  weekStreak,
  parseNotes,
} from '../src/lib/logic.js';

describe('ported pure domain logic', () => {
  it('groups and ungroups supersets cleanly', () => {
    const ex = [
      { name: 'Bench Press', sets: [{ w: '135', r: '10', done: false }] },
      { name: 'Barbell Row', sets: [{ w: '135', r: '10', done: false }] },
      { name: 'Squat', sets: [{ w: '225', r: '5', done: false }] },
    ];
    const grouped = groupExercises(ex, [0, 1]);
    const blocks = exerciseBlocks(grouped);
    expect(blocks).toHaveLength(2);
    expect(blocks[0].type).toBe('ss');
    expect(blocks[0].g).toBe('A');
    expect(blocks[0].items.map(i => i.ex.name)).toEqual(['Bench Press', 'Barbell Row']);

    const ungrouped = ungroupExercises(grouped, 'A');
    expect(exerciseBlocks(ungrouped).every(b => b.type === 'one')).toBe(true);
  });

  it('detects new PRs and week streaks', () => {
    const earlier = {
      id: 'w1',
      date: '2026-12-21',
      at: 1,
      ex: [{ name: 'Bench Press', sets: [{ w: 185, r: 5, u: 'lb' }] }],
    };
    const newer = {
      id: 'w2',
      date: '2026-12-28',
      at: 2,
      ex: [{ name: 'Bench Press', sets: [{ w: 195, r: 5, u: 'lb' }] }],
    };
    expect(records([earlier, newer], newer, () => 'weight', 'lb')).toEqual(['Bench Press']);
    expect(weekStreak([earlier, newer], '2026-12-31')).toBe(2);
  });

  it('parses Apple Notes workouts with supersets', () => {
    const parsed = parseNotes('A1 Bench Press 3x10 135\nA2 Barbell Row 3x10 135', { unit: 'lb' });
    expect(parsed.ex.length).toBe(2);
    expect(parsed.ex[0].g).toBe('A');
    expect(parsed.ex[1].g).toBe('A');
  });
});

describe('last time lookup', () => {
  // The straightforward version: sort everything, newest first, take the first match.
  const slow = (workouts, name, date, skipId) => {
    const prior = workouts.filter(w => w.id !== skipId && w.date <= date)
      .sort((a, b) => a.date.localeCompare(b.date) || (a.at || 0) - (b.at || 0)).reverse();
    for (const w of prior) {
      const e = w.ex.find(x => x.name === name);
      if (e && e.sets.length) return { date: w.date, sets: e.sets };
    }
    return null;
  };

  it('matches a full sort for shuffled dates, ties, empty sets and a skipped workout', () => {
    let seed = 7;
    const rnd = n => (seed = (seed * 16807) % 2147483647) % n;
    for (let round = 0; round < 200; round++) {
      const workouts = Array.from({ length: rnd(15) }, (_, i) => ({
        id: `w${i}`,
        date: `202${5 + rnd(2)}-${String(1 + rnd(12)).padStart(2, '0')}-0${1 + rnd(3)}`,
        ...(rnd(4) ? { at: rnd(3) } : {}),
        ex: ['Squat', 'Dip'].filter(() => rnd(3)).map(name => ({ name, sets: rnd(4) ? [{ r: rnd(99) }] : [] })),
      }));
      for (const name of ['Squat', 'Dip', 'Running'])
        for (const date of ['2025-06-02', '2026-06-02', '2026-12-31'])
          expect(lastSets(workouts, name, date, 'w1')).toEqual(slow(workouts, name, date, 'w1'));
    }
  });

  it('sees a workout added in a new list', () => {
    const a = [{ id: 'a', date: '2026-12-01', at: 1, ex: [{ name: 'Squat', sets: [{ r: 5 }] }] }];
    expect(lastSets(a, 'Squat', '2026-12-31', null).date).toBe('2026-12-01');
    const b = [...a, { id: 'b', date: '2026-12-20', at: 2, ex: [{ name: 'Squat', sets: [{ r: 6 }] }] }];
    expect(lastSets(b, 'Squat', '2026-12-31', null).date).toBe('2026-12-20');
  });
});
