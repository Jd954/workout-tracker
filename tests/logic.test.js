import { describe, it, expect } from 'vitest';
import {
  exerciseBlocks,
  groupExercises,
  ungroupExercises,
  records,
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
