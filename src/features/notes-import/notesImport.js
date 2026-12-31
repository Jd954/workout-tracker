import { normalizeGroups, parseNotes, validSet } from '../../lib/logic.js';

export function looksLikePlan(text, days) {
  if (days.length >= 2) return true;
  return /\bday\s*[1-7]\b/i.test(text) && days.length === 1;
}

export function notesPreview(text, catalog, unit, date) {
  const parsed = parseNotes(text, catalog, unit);
  return {
    label: parsed.label,
    date,
    unread: parsed.unread,
    ex: parsed.ex.map(e => ({
      name: e.name,
      ...(e.g ? { g: e.g, n: e.n } : {}),
      sets: (e.sets.length ? e.sets : [{ w: '', r: '', m: '', d: '', u: unit }]).map(s => ({
        w: s.w ?? '',
        r: s.r ?? '',
        m: s.m ?? '',
        d: s.d ?? '',
        u: s.u || unit,
      })),
    })),
  };
}

export function previewToWorkout(preview, kindOf, unit) {
  const num = v => {
    if (v === null || v === undefined || v === '') return null;
    const n = Number(String(v).trim().replace(',', '.'));
    return Number.isFinite(n) && n >= 0 ? n : null;
  };
  return normalizeGroups(preview.ex.map(e => ({
    name: e.name.trim().slice(0, 60),
    ...(e.g && e.n ? { g: e.g, n: e.n } : {}),
    sets: e.sets.map(s => ({ w: num(s.w), r: num(s.r), m: num(s.m), d: num(s.d), u: s.u || unit }))
      .filter(s => validSet(kindOf(e.name), s)),
  })).filter(e => e.name && e.sets.length));
}

export function previewToTemplate(preview) {
  return {
    name: (preview.label || 'Imported workout').slice(0, 60),
    ex: preview.ex.filter(e => e.name.trim()).map(e => ({
      name: e.name.trim().slice(0, 60),
      sets: Math.max(1, e.sets.length || 3),
      ...(e.g && e.n ? { g: e.g, n: e.n } : {}),
      target: {
        ...(e.sets[0] && e.sets[0].r !== '' ? { r: e.sets[0].r } : {}),
        ...(e.sets[0] && e.sets[0].w !== '' ? { w: e.sets[0].w } : {}),
      },
    })),
  };
}
