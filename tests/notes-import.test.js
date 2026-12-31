import { describe, expect, it } from 'vitest';
import { EXERCISES } from '../src/lib/logic.js';
import { looksLikePlan, notesPreview, previewToWorkout } from '../src/features/notes-import/notesImport.js';
import { parsePlan } from '../src/features/screenshot-plan/parsePlan.js';
import { readFileSync } from 'node:fs';

describe('notes import', () => {
  it('parses a pasted workout and keeps unread lines', () => {
    const p = notesPreview('Push Day\nBench press 3x10 135\nnot a lift ???', EXERCISES, 'lb', '2026-12-31');
    expect(p.label).toBe('Push Day');
    expect(p.ex[0].name).toBe('Bench Press');
    expect(p.ex[0].sets).toHaveLength(3);
    expect(p.unread.length).toBeGreaterThan(0);
  });

  it('drops sets that are not valid when saving to history', () => {
    const p = notesPreview('Squat 5 sets of 5 @ 225', EXERCISES, 'lb', '2026-12-31');
    const ex = previewToWorkout(p, () => 'weight', 'lb');
    expect(ex).toHaveLength(1);
    expect(ex[0].sets).toHaveLength(5);
    expect(ex[0].sets[0]).toMatchObject({ w: 225, r: 5 });
  });

  it('treats a multi-day paste as a plan', () => {
    const text = readFileSync(new URL('./fixtures/ocr/clean.txt', import.meta.url), 'utf8');
    const days = parsePlan(text);
    expect(looksLikePlan(text, days)).toBe(true);
    expect(days.reduce((n, d) => n + d.exercises.length, 0)).toBe(29);
    expect(looksLikePlan('Bench press 3x10 135', parsePlan('Bench press 3x10 135'))).toBe(false);
  });
});
