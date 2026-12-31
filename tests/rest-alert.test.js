import { describe, it, expect } from 'vitest';
import { adjustRest, isResting, quietUntilNow, restDue, restTarget } from '../src/features/workout/restAlert.js';

const T = 1_000_000;
const draft = more => ({ id: null, started: T - 60_000, ended: null, rest: T, ex: [], ...more });

describe('rest alert', () => {
  it('is due once the rest is over', () => {
    expect(restDue(draft(), 90)).toBe(T + 90_000);
    expect(restDue(draft({ restAdd: 15 }), 90)).toBe(T + 105_000);
  });

  it('is never due without a running rest', () => {
    for (const d of [null, draft({ rest: null }), draft({ started: null }), draft({ ended: T }), draft({ id: 'w-1' }), draft({ restSkip: true })]) {
      expect(restDue(d, 90)).toBe(null);
      expect(isResting(d)).toBe(false);
    }
    expect(restDue(draft(), 0)).toBe(null);
    expect(restTarget(draft(), 0)).toBe(null);
  });

  it('goes off once per rest, and again when more time is added afterwards', () => {
    const done = draft({ restAlerted: T + 90_000 });
    expect(restDue(done, 90)).toBe(null);
    expect(restDue(adjustRest(done, 90, -15, T + 95_000), 90)).toBe(null);
    expect(restDue(adjustRest(done, 90, 15, T + 95_000), 90)).toBe(T + 105_000);
    expect(restDue({ ...done, rest: T + 100_000 }, 90)).toBe(T + 190_000);
  });

  it('stays quiet when a tap on −15 or +15 leaves the rest already over', () => {
    expect(restDue(adjustRest(draft(), 90, -15, T + 80_000), 90)).toBe(null);
    expect(restDue(adjustRest(draft({ restAlerted: T + 90_000 }), 90, 15, T + 200_000), 90)).toBe(null);
    expect(restDue(adjustRest(draft(), 90, -15, T + 10_000), 90)).toBe(T + 75_000);
  });

  it('stays quiet about a rest that was over before a tap, but not about one that still runs', () => {
    expect(restDue(quietUntilNow(draft(), T + 100_000), 90)).toBe(null);
    expect(restDue(quietUntilNow(draft(), T + 30_000), 90)).toBe(T + 90_000);
  });

  it('cannot be shortened below nothing', () => {
    let d = draft();
    for (let i = 0; i < 9; i++) d = adjustRest(d, 90, -15, T);
    expect(restTarget(d, 90)).toBe(0);
    expect(restTarget(adjustRest(d, 90, 15, T), 90)).toBe(15);
  });
});
