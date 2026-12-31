import { EXERCISES, num, cleanPlan, cleanOverrides, cleanGroupTag, normalizeGroups, validSet } from './logic.js';

function withSavedGroup(e, base) {
  const tag = cleanGroupTag(e);
  return tag ? { ...base, g: tag.g, n: tag.n } : base;
}

  const titleCase = s => s.replace(/\S+/g, w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());

  function matchExerciseName(raw, catalog) {
    const q = String(raw || '').trim().toLowerCase().replace(/\s+/g, ' ');
    if (!q) return null;
    const list = Array.isArray(catalog) ? catalog : EXERCISES;
    const exact = list.find(e => e.name.toLowerCase() === q);
    if (exact) return { name: exact.name, kind: exact.kind, matched: true };
    const hits = list.filter(e => {
      const n = e.name.toLowerCase();
      return n.startsWith(q) || n.includes(q) || q.includes(n);
    });
    if (hits.length === 1) return { name: hits[0].name, kind: hits[0].kind, matched: true };
    return { name: titleCase(String(raw).trim()).slice(0, 60), kind: 'weight', matched: false };
  }

  function unitFrom(text, fallback) {
    if (/\bkg\b/i.test(text)) return 'kg';
    if (/\b(lbs?|pounds?)\b/i.test(text)) return 'lb';
    return fallback === 'kg' ? 'kg' : 'lb';
  }

  function makeSets(count, reps, weight, unit) {
    const n = Math.max(1, Math.min(20, Math.round(count || 1)));
    return Array.from({ length: n }, () => ({ w: weight, r: reps, m: null, d: null, u: unit }));
  }

  // "3x10 135", "5 sets of 5 @ 225", "3 x 10"
  function parseScheme(text, unit) {
    const t = String(text || '').trim();
    if (!t) return null;
    const u = unitFrom(t, unit);
    let m = t.match(/^(\d+)\s*[x×]\s*(\d+)(?:\s*(?:@|at)?\s*(\d+(?:[.,]\d+)?))?\s*(?:kg|lbs?|pounds?)?$/i);
    if (m) return makeSets(Number(m[1]), Number(m[2]), m[3] != null ? num(m[3]) : null, u);
    m = t.match(/^(\d+)\s*sets?\s*(?:of\s*)?(\d+)(?:\s*reps?)?(?:\s*(?:@|at)?\s*(\d+(?:[.,]\d+)?))?\s*(?:kg|lbs?|pounds?)?$/i);
    if (m) return makeSets(Number(m[1]), Number(m[2]), m[3] != null ? num(m[3]) : null, u);
    m = t.match(/^(\d+)\s*reps?(?:\s*(?:@|at)?\s*(\d+(?:[.,]\d+)?))?\s*(?:kg|lbs?|pounds?)?$/i);
    if (m) return makeSets(1, Number(m[1]), m[2] != null ? num(m[2]) : null, u);
    return null;
  }

  // Continuation lines under an exercise: "135x10", "135 x 8", "10 @ 135"
  function parseSetLine(text, unit) {
    const t = String(text || '').trim();
    const u = unitFrom(t, unit);
    let m = t.match(/^(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+)\s*(?:kg|lbs?|pounds?)?$/i);
    if (m) {
      const a = num(m[1]), b = Number(m[2]);
      if (a >= 20 || a > b) return [{ w: a, r: b, m: null, d: null, u }];
      return makeSets(a, b, null, u);
    }
    m = t.match(/^(\d+)\s*(?:reps?)?\s*(?:@|at)\s*(\d+(?:[.,]\d+)?)\s*(?:kg|lbs?|pounds?)?$/i);
    if (m) return [{ w: num(m[2]), r: Number(m[1]), m: null, d: null, u }];
    m = t.match(/^(\d+(?:[.,]\d+)?)\s*(?:kg|lbs?|pounds?)$/i);
    if (m) return [{ w: num(m[1]), r: null, m: null, d: null, u }];
    return parseScheme(t, unit);
  }

  function splitNameAndSpec(line) {
    const m = String(line).match(/^(.*?)(?:\s+|$)(\d+\s*[x×]\s*\d+.*|\d+\s*sets?\b.*|\d+\s*reps?\b.*|@\s*\d+.*)$/i);
    if (!m) return { name: String(line).trim(), spec: '' };
    return { name: m[1].trim(), spec: m[2].trim() };
  }

  function parseExerciseLine(line, catalog, unit) {
    const { name, spec } = splitNameAndSpec(line);
    if (!name || /^\d/.test(name)) return null;
    const hit = matchExerciseName(name, catalog);
    if (!hit) return null;
    let sets = [];
    if (spec) {
      const weighted = spec.match(/^(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+)/);
      sets = weighted && num(weighted[1]) > 12 ? parseSetLine(spec, unit) : parseScheme(spec, unit);
      if (!sets) return null;
    }
    return { name: hit.name, kind: hit.kind, matched: hit.matched, sets };
  }

  // Turns a Notes paste into exercises, optional supersets, and lines that could not be read.
  function parseNotes(text, catalog, unit) {
    const lines = String(text || '').replace(/\r/g, '').split('\n');
    const unread = [], ex = [];
    let label = '', group = null, current = null, saw = false;
    const letter = () => nextGroupLetter(ex);

    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i], line = raw.trim();
      if (!line) { if (group && group.header) group = null; continue; }

      const ss = line.match(/^(?:ss|super\s*sets?)\b\s*:?\s*(.*)$/i);
      if (ss) {
        group = { g: letter(), n: 1, header: true, pending: [] };
        const rest = ss[1].trim();
        if (rest) {
          const names = rest.split(/\s*(?:\/|,|\+| and )\s*/i).map(s => s.trim()).filter(Boolean);
          group.pending = names;
        }
        saw = true;
        continue;
      }

      const slot = line.match(/^([A-Za-z])\s*(\d+)\s*[:.\-]?\s+(.+)$/);
      if (slot && !/^\d/.test(line)) {
        const parsed = parseExerciseLine(slot[3], catalog, unit);
        if (!parsed) { unread.push({ line: i + 1, text: line }); continue; }
        const g = slot[1].toUpperCase(), n = Number(slot[2]);
        if (!group || group.g !== g) group = { g, n, header: false };
        if (group.pending) group.pending = [];
        const item = { name: parsed.name, sets: parsed.sets, g, n };
        ex.push(item); current = item; saw = true;
        continue;
      }

      if (current && /^[\d@]/.test(line)) {
        const sets = parseSetLine(line, unit);
        if (sets && sets.length) { current.sets.push(...sets); saw = true; continue; }
      }

      const parsed = parseExerciseLine(line, catalog, unit);
      const next = (lines[i + 1] || '').trim();
      const nameOnly = parsed && !parsed.sets.length;
      const useAsExercise = parsed && (!nameOnly || parsed.matched || /^[\d@]/.test(next));
      if (useAsExercise) {
        if (group && group.pending) group.pending = [];
        const item = { name: parsed.name, sets: parsed.sets };
        if (group) { item.g = group.g; item.n = group.n++; }
        ex.push(item); current = item; saw = true;
        continue;
      }

      if (!saw && !label && !/\d/.test(line)) { label = line.slice(0, 40); continue; }
      unread.push({ line: i + 1, text: line });
    }

    if (group && group.pending && group.pending.length) {
      for (const nm of group.pending) {
        const hit = matchExerciseName(nm, catalog);
        if (hit) ex.push({ name: hit.name, sets: [], g: group.g, n: group.n++ });
      }
    }

    return { label, ex: normalizeGroups(ex.filter(e => e && e.name)), unread };
  }


export { matchExerciseName, parseNotes };
