import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parsePlan } from '../src/features/screenshot-plan/parsePlan.js';
import { daysToNamedPlan, daysToTemplates, emptyDays } from '../src/features/screenshot-plan/planImport.js';

const load = f => parsePlan(readFileSync(new URL('./fixtures/ocr/' + f, import.meta.url), 'utf8'));
const expected = JSON.parse(readFileSync(new URL('./fixtures/parsed-plan.json', import.meta.url), 'utf8'));

describe('parsePlan', () => {
  it('clean transcription: 5 days, 29 exercises, exact fields', () => {
    const clean = load('clean.txt');
    expect(clean).toEqual(expected);
    expect(clean.length).toBe(5);
    expect(clean.map(d => d.day + ' ' + d.title)).toEqual(['Day 1 Push', 'Day 2 Pull', 'Day 3 Legs', 'Day 4 Upper', 'Day 5 Lower']);
    expect(clean.reduce((n, d) => n + d.exercises.length, 0)).toBe(29);
    expect(clean[0].exercises[0]).toEqual({ name: 'Barbell Bench Press', sets: 4, reps: '6-8' });
    expect(clean[2].exercises[4]).toEqual({ name: 'Walking Lunges', sets: 3, reps: '12', note: 'each leg' });
    expect(clean[4].exercises[0]).toEqual({ name: 'Trap Bar Deadlift', sets: 4, reps: '4-6' });
  });

  it('real OCR output matches the clean transcription', () => {
    const clean = load('clean.txt');
    expect(load('ocr-raw-psm3.txt')).toEqual(clean);
    expect(load('ocr-col-gray-psm3.txt')).toEqual(clean);
  });

  it('side boxes and footer text never become exercises', () => {
    const names = load('ocr-raw-psm3.txt').flatMap(d => d.exercises.map(e => e.name)).join(' ');
    expect(names).not.toMatch(/why|works|principle|progress|sleep|warm/i);
  });

  it('handles ×, x, X, ranges with en dashes, notes, and missing day numbers', () => {
    const p = parsePlan('PUSH (CHEST)\n• Bench 4 × 6–8\n• Squat 3 X 5\n• Lunge 3x12 (each leg)\n• Plank 3 x 1\nKEY PRINCIPLES\n• Ignore 3 x 10');
    expect(p.length).toBe(1);
    expect(p[0].exercises.map(e => [e.name, e.sets, e.reps, e.note])).toEqual([
      ['Bench', 4, '6-8', undefined], ['Squat', 3, '5', undefined], ['Lunge', 3, '12', 'each leg'], ['Plank', 3, '1', undefined],
    ]);
  });

  it('keeps a short first word that is part of the exercise name', () => {
    const names = ['Lat Pulldown', 'Pec Deck', 'Ab Wheel', 'Box Jump', 'Ez Bar Curl', 'One Arm Row', 'Leg Press'];
    const p = parsePlan('DAY 1 PULL\n' + names.map(n => n + ' 3 x 10').join('\n'));
    expect(p[0].exercises.map(e => e.name)).toEqual(names);
  });

  it('explicit DAY numbers are kept', () => {
    expect(parsePlan('DAY 3 LEGS\nBack Squat 4 x 6-8')[0].day).toBe('Day 3');
  });
});

describe('saving an imported plan', () => {
  it('makes one template per day and keeps rep ranges and notes', () => {
    const templates = daysToTemplates(expected, 1);
    expect(templates).toHaveLength(5);
    expect(templates[0].name).toBe('Day 1 · Push');
    expect(templates[0].ex).toHaveLength(5);
    expect(templates[0].ex[0]).toEqual({ name: 'Barbell Bench Press', sets: 4, target: { sets: 4, r: '6-8' } });
    expect(templates[2].ex[4].target.note).toBe('each leg');
    expect(templates.reduce((n, t) => n + t.ex.length, 0)).toBe(29);
  });

  it('maps imported days onto a 7-day named plan without dropping exercises', () => {
    const plan = daysToNamedPlan(expected, '5 Day Plan', 'screenshot', 1);
    expect(plan.days).toHaveLength(7);
    expect(plan.days[0].label).toBe('Push');
    expect(plan.days[4].label).toBe('Lower');
    expect(plan.days[5].ex).toEqual([]);
    expect(plan.days.slice(0, 5).reduce((n, d) => n + d.ex.length, 0)).toBe(29);
    expect(plan.days[0].ex[0].sets).toBe('4');
    expect(plan.days[2].ex[4].r).toBe('12');
  });

  it('flags days with zero exercises', () => {
    expect(emptyDays([{ day: 'Day 1', title: '', exercises: [] }, expected[0]])).toEqual([0]);
  });
});

import { suggestExerciseName } from '../src/features/screenshot-plan/planImport.js';
import { EXERCISES, cleanPlan } from '../src/lib/logic.js';

describe('integration fixes', () => {
  it('keeps rep ranges like 6-8 in named plans and after cleanPlan reload', () => {
    const named = daysToNamedPlan([{ day: 'Day 1', title: 'Push', exercises: [{ name: 'Bench Press', sets: 3, reps: '6-8' }] }], 'PPL', 'screenshot', 1);
    expect(named.days[0].ex[0].r).toBe('6-8');
    const reloaded = cleanPlan(named.days);
    expect(reloaded[0].ex[0].r).toBe('6-8');
  });

  it('suggests close exercise names for OCR typos', () => {
    const names = EXERCISES.map(e => e.name);
    expect(suggestExerciseName('Deadiift', names)).toBe('Deadlift');
    expect(suggestExerciseName('Legpress', names)).toBe('Leg Press');
    expect(suggestExerciseName('Bench Press', names)).toBeNull();
  });
});
