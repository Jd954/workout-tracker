import { describe, it, expect } from 'vitest';
import { withNote } from '../src/features/exercise-notes/ExerciseNoteBadge.jsx';
import { cleanExerciseNotes, loadState, saveState, migrateState } from '../src/lib/storage.js';

describe('exercise and session notes', () => {
  it('saves and removes a session note without changing other workout fields', () => {
    const w = { id: '1', label: 'Legs', ex: [] };
    const noted = withNote(w, '  Easy day  ');
    expect(noted).toEqual({ ...w, note: 'Easy day' });
    expect(withNote(noted, ' ')).toEqual(w);
    expect(w).toEqual({ id: '1', label: 'Legs', ex: [] });
  });

  it('persists both kinds of notes across storage reloads', () => {
    let raw = null;
    const storage = { getItem: () => raw, setItem: (_, v) => { raw = v; } };
    const state = migrateState({
      exerciseNotes: cleanExerciseNotes({ 'Leg Press': ' Seat 4 ' }),
      workouts: [{ id: '1', date: '2026-12-30', at: 1, ex: [], note: 'Knee pain' }],
      draft: { id: null, date: '2026-12-31', ex: [], note: 'New session' },
    });
    expect(saveState(state, { storage }).ok).toBe(true);
    const loaded = loadState(storage).state;
    expect(loaded.exerciseNotes).toEqual({ 'Leg Press': 'Seat 4' });
    expect(loaded.workouts[0].note).toBe('Knee pain');
    expect(loaded.draft.note).toBe('New session');
  });
});
