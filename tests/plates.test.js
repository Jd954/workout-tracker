import { describe, it, expect } from 'vitest';
import { calcPlates, loadPlateSettings, savePlateSettings, defaultPlateSettings, PLATE_KEY } from '../src/lib/plates.js';

const LB = [45, 35, 25, 10, 5, 2.5];
const KG = [25, 20, 15, 10, 5, 2.5, 1.25];

describe('plate calculator', () => {
  it('loads an exact lb target per side', () => {
    const r = calcPlates(225, 45, LB);
    expect(r.exact).toBe(true);
    expect(r.perSide).toEqual([45, 45]);
    expect(r.loaded).toBe(225);
  });

  it('loads an exact kg target per side', () => {
    const r = calcPlates(100, 20, KG);
    expect(r.exact).toBe(true);
    expect(r.perSide).toEqual([25, 15]);
  });

  it('uses small plates', () => {
    expect(calcPlates(135, 45, LB).perSide).toEqual([45]);
    expect(calcPlates(185, 45, LB).perSide).toEqual([45, 25]);
    expect(calcPlates(62.5, 20, KG).perSide).toEqual([20, 1.25]);
  });

  it('reports nearest loadable weights when exact is impossible', () => {
    const r = calcPlates(138, 45, LB);
    expect(r.exact).toBe(false);
    expect(r.lower).toBe(135);
    expect(r.higher).toBe(140);
    expect(r.perSide).toEqual([45]);
  });

  it('respects the available plates', () => {
    const r = calcPlates(135, 45, [25, 10, 5]);
    expect(r.exact).toBe(true);
    expect(r.perSide).toEqual([25, 10, 10]);
    const miss = calcPlates(100, 45, [25]);
    expect(miss.exact).toBe(false);
    expect(miss.lower).toBe(95);
    expect(miss.higher).toBe(145);
  });

  it('handles bar-only and below-bar targets', () => {
    expect(calcPlates(45, 45, LB)).toMatchObject({ exact: true, perSide: [], loaded: 45 });
    expect(calcPlates(30, 45, LB)).toMatchObject({ exact: false, perSide: [], lower: 45 });
    expect(calcPlates('', 45, LB)).toBe(null);
  });

  it('saves and loads bar and plate settings', () => {
    const mem = new Map();
    const storage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, v) };
    expect(loadPlateSettings(storage)).toEqual(defaultPlateSettings());
    const s = defaultPlateSettings();
    s.lb.bar = 35;
    s.kg.plates = [20, 10];
    savePlateSettings(s, storage);
    expect(mem.has(PLATE_KEY)).toBe(true);
    const back = loadPlateSettings(storage);
    expect(back.lb.bar).toBe(35);
    expect(back.kg.plates).toEqual([20, 10]);
    expect(back.lb.plates).toEqual(LB);
  });
});
