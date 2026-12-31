// Plate calculator math + saved bar/plate settings (slice 3).
export const PLATE_KEY = 'workout-tracker-plates-v1';
export const PLATE_CHOICES = {
  lb: [55, 45, 35, 25, 15, 10, 5, 2.5, 1.25],
  kg: [25, 20, 15, 10, 5, 2.5, 1.25, 0.5],
};
export const BAR_CHOICES = { lb: [45, 35, 15], kg: [20, 15, 10] };
const DEFAULTS = {
  lb: { bar: 45, plates: [45, 35, 25, 10, 5, 2.5] },
  kg: { bar: 20, plates: [25, 20, 15, 10, 5, 2.5, 1.25] },
};

export function defaultPlateSettings() {
  return { lb: { ...DEFAULTS.lb, plates: [...DEFAULTS.lb.plates] }, kg: { ...DEFAULTS.kg, plates: [...DEFAULTS.kg.plates] } };
}

export function loadPlateSettings(storage = globalThis.localStorage) {
  const out = defaultPlateSettings();
  try {
    const raw = JSON.parse(storage?.getItem(PLATE_KEY) || 'null');
    for (const u of ['lb', 'kg']) {
      const s = raw?.[u];
      if (!s) continue;
      if (Number(s.bar) > 0) out[u].bar = Number(s.bar);
      if (Array.isArray(s.plates) && s.plates.some(p => Number(p) > 0)) {
        out[u].plates = [...new Set(s.plates.map(Number).filter(p => p > 0))].sort((a, b) => b - a);
      }
    }
  } catch {}
  return out;
}

export function savePlateSettings(settings, storage = globalThis.localStorage) {
  try { storage?.setItem(PLATE_KEY, JSON.stringify(settings)); } catch {}
}

const r2 = n => Math.round(n * 100) / 100;

// Greedy largest-first per side. Exact for standard plate sets.
function perSide(side, plates) {
  const out = [];
  let left = side;
  for (const p of [...plates].sort((a, b) => b - a)) {
    while (left >= p - 1e-9) { out.push(p); left -= p; }
  }
  return { plates: out, rest: r2(left) };
}

/**
 * Plates per side for a target total (bar included).
 * Returns { exact, perSide, loaded, lower, higher } where lower/higher are the
 * nearest loadable totals when the target cannot be loaded exactly.
 */
export function calcPlates(target, bar, plates) {
  target = Number(target);
  bar = Number(bar) || 0;
  if (!Number.isFinite(target) || target <= 0) return null;
  const side = (target - bar) / 2;
  if (side <= 1e-9) return { exact: Math.abs(target - bar) < 1e-9, perSide: [], loaded: bar, lower: bar, higher: null };
  const { plates: got, rest } = perSide(side, plates);
  const loaded = r2(bar + 2 * got.reduce((a, p) => a + p, 0));
  if (rest < 1e-6) return { exact: true, perSide: got, loaded, lower: loaded, higher: loaded };
  // Nearest higher: add the smallest plate that closes the gap, else step up greedily.
  let higher = null;
  const sorted = [...plates].sort((a, b) => a - b);
  const small = sorted.find(p => p >= rest - 1e-9);
  if (small !== undefined) higher = r2(loaded + 2 * small);
  return { exact: false, perSide: got, loaded, lower: loaded, higher };
}

export function platesForTotal(total, bar, plates) {
  const side = (total - bar) / 2;
  return side > 0 ? perSide(side, plates).plates : [];
}
