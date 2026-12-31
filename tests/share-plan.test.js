import { describe, expect, it } from 'vitest';
import {
  applySharedPlan,
  isNewer,
  parseSharedPlan,
  planSlugFromSearch,
  shareUrl,
  summarizeChanges,
  templatesForPlan,
  templatesToSharedPlan,
} from '../src/features/share-plan/sharedPlan.js';
import plan from '../public/plans/jon-5-day.json';

describe('shared plan URL', () => {
  it('reads a valid plan slug and rejects unsafe values', () => {
    expect(planSlugFromSearch('?plan=jon-5-day')).toBe('jon-5-day');
    expect(planSlugFromSearch('plan=Jon-5-Day')).toBe('jon-5-day');
    expect(planSlugFromSearch('?plan=../secret')).toBeNull();
    expect(planSlugFromSearch('?plan=')).toBeNull();
    expect(planSlugFromSearch('')).toBeNull();
  });

  it('builds a share link with the plan query', () => {
    expect(shareUrl('jon-5-day', 'https://jd954.github.io/workout-tracker/?x=1#top'))
      .toBe('https://jd954.github.io/workout-tracker/?plan=jon-5-day');
  });
});

describe('shared plan versioning and merge', () => {
  it('parses the seeded 5-day plan', () => {
    const parsed = parseSharedPlan(plan, 'jon-5-day');
    expect(parsed.version).toBe(1);
    expect(parsed.days.map(d => d.day + ' ' + d.title)).toEqual([
      'Day 1 Push', 'Day 2 Pull', 'Day 3 Legs', 'Day 4 Upper', 'Day 5 Lower',
    ]);
    expect(parsed.days.reduce((n, d) => n + d.exercises.length, 0)).toBe(29);
  });

  it('treats only a higher version as an update', () => {
    expect(isNewer(2, 1)).toBe(true);
    expect(isNewer(1, 1)).toBe(false);
    expect(isNewer(1, 2)).toBe(false);
  });

  it('adds templates and a saved plan without changing workouts', () => {
    const parsed = parseSharedPlan(plan, 'jon-5-day');
    const workouts = [{ id: 'w1', date: '2026-12-28', ex: [{ name: 'Bench Press', sets: [] }] }];
    const state = { workouts, templates: [{ id: 'mine', name: 'Mine', ex: [] }], plans: [], draft: { id: null } };
    const next = applySharedPlan(state, parsed, 'jon-5-day');
    expect(next.workouts).toBe(workouts);
    expect(next.draft).toBe(state.draft);
    expect(next.templates.map(t => t.id)).toEqual([
      'shared-jon-5-day-0', 'shared-jon-5-day-1', 'shared-jon-5-day-2', 'shared-jon-5-day-3', 'shared-jon-5-day-4', 'mine',
    ]);
    expect(next.templates[0].ex[0].target.r).toBe('6-8');
    expect(next.plans[0].id).toBe('shared-jon-5-day');
  });

  it('switching versions replaces shared templates and keeps workouts', () => {
    const v1 = parseSharedPlan(plan, 'jon-5-day');
    const added = applySharedPlan({ workouts: [{ id: 'w1' }], templates: [], plans: [] }, v1, 'jon-5-day');
    const v2 = parseSharedPlan({
      ...plan,
      version: 2,
      days: plan.days.map((d, i) => i === 0 ? { ...d, exercises: d.exercises.map((e, j) => j === 0 ? { ...e, reps: '5' } : e) } : d),
    }, 'jon-5-day');
    const switched = applySharedPlan(added, v2, 'jon-5-day');
    expect(switched.workouts).toEqual([{ id: 'w1' }]);
    expect(switched.templates).toHaveLength(5);
    expect(switched.templates[0].ex[0].target.r).toBe('5');
    expect(summarizeChanges(v1.days, v2.days).join(' ')).toMatch(/Barbell Bench Press/);
  });

  it('exports templates back to the shared JSON shape', () => {
    const parsed = parseSharedPlan(plan, 'jon-5-day');
    const exported = templatesToSharedPlan(templatesForPlan(parsed), { id: 'jon-5-day', name: parsed.name, version: 1 });
    expect(exported.days).toHaveLength(5);
    expect(exported.days[0].title).toBe('Push');
    expect(exported.days[0].exercises[0].reps).toBe('6-8');
  });
});
