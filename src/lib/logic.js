// Pure domain logic ported verbatim from main (ESM).
  const LB_PER_KG = 2.2046226218;

  const EXERCISES = [
    ['Bench Press', 'weight'], ['Incline Dumbbell Press', 'weight'], ['Overhead Press', 'weight'],
    ['Squat', 'weight'], ['Leg Press', 'weight'], ['Romanian Deadlift', 'weight'], ['Deadlift', 'weight'],
    ['Leg Curl', 'weight'], ['Leg Extension', 'weight'], ['Calf Raise', 'weight'], ['Hip Thrust', 'weight'],
    ['Barbell Row', 'weight'], ['Dumbbell Row', 'weight'], ['Seated Cable Row', 'weight'], ['Lat Pulldown', 'weight'],
    ['Lateral Raise', 'weight'], ['Face Pull', 'weight'], ['Bicep Curl', 'weight'], ['Hammer Curl', 'weight'],
    ['Tricep Pushdown', 'weight'], ['Dumbbell Bench Press', 'weight'], ['Chest Fly', 'weight'],
    ['Pull-up', 'body'], ['Push-up', 'body'], ['Dip', 'body'], ['Sit-up', 'body'], ['Lunge', 'body'],
    ['Running', 'cardio'], ['Cycling', 'cardio'], ['Rowing Machine', 'cardio'], ['Walking', 'cardio'],
  ].map(([name, kind]) => ({ name, kind }));

  const METRICS = {
    weight: [['top', 'Heaviest set'], ['e1rm', 'Est. 1-rep max'], ['volume', 'Total lifted']],
    body: [['reps', 'Best set'], ['totalReps', 'Total reps']],
    cardio: [['minutes', 'Minutes'], ['distance', 'Distance']],
  };

  const round1 = n => Math.round(n * 10) / 10;

  // "82,5" and "82.5" both work; anything that is not a number >= 0 becomes null.
  function num(v) {
    if (v === null || v === undefined || v === '') return null;
    const n = Number(String(v).trim().replace(',', '.'));
    return Number.isFinite(n) && n >= 0 ? n : null;
  }

  function convert(w, from, to) {
    if (w === null || w === undefined || from === to) return w;
    return round1(from === 'kg' ? w * LB_PER_KG : w / LB_PER_KG);
  }

  function pad(n) { return String(n).padStart(2, '0'); }
  function dayString(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
  function parseDay(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); }
  function addDays(s, n) { const d = parseDay(s); d.setDate(d.getDate() + n); return dayString(d); }
  function weekStart(s) { return addDays(s, -((parseDay(s).getDay() + 6) % 7)); } // Monday

  function validSet(kind, s) {
    return kind === 'cardio' ? s.m > 0 || s.d > 0 : s.r > 0 && (kind === 'body' || s.w !== null);
  }

  function metric(id, sets, unit) {
    if (!sets.length) return null;
    const w = s => convert(s.w, s.u, unit) || 0;
    const max = f => Math.max(...sets.map(f));
    const sum = f => sets.reduce((t, s) => t + f(s), 0);
    switch (id) {
      case 'top': return max(w);
      case 'e1rm': return round1(max(s => (s.r === 1 ? w(s) : w(s) * (1 + s.r / 30))));
      case 'volume': return Math.round(sum(s => w(s) * s.r));
      case 'reps': return max(s => s.r || 0);
      case 'totalReps': return sum(s => s.r || 0);
      case 'minutes': return round1(sum(s => s.m || 0));
      case 'distance': return round1(sum(s => s.d || 0));
    }
    return null;
  }

  const byDate = (a, b) => a.date.localeCompare(b.date) || (a.at || 0) - (b.at || 0);

  // One point per day that the exercise was done.
  function series(workouts, name, id, unit) {
    const days = new Map();
    for (const w of [...workouts].sort(byDate))
      for (const e of w.ex)
        if (e.name === name) days.set(w.date, (days.get(w.date) || []).concat(e.sets));
    return [...days].map(([date, sets]) => ({ date, sets, value: metric(id, sets, unit) })).filter(p => p.value !== null);
  }

  // Most recent earlier sets for an exercise, as of `date`.
  function lastSets(workouts, name, date, skipId) {
    const prior = workouts.filter(w => w.id !== skipId && w.date <= date).sort(byDate).reverse();
    for (const w of prior) {
      const e = w.ex.find(x => x.name === name);
      if (e && e.sets.length) return { date: w.date, sets: e.sets };
    }
    return null;
  }

  // Exercises where this workout beat every earlier one. A first time is not a record.
  function records(workouts, workout, kindOf, unit) {
    const main = { weight: 'e1rm', body: 'reps', cardio: 'distance' };
    const earlier = workouts.filter(w => w.id !== workout.id && byDate(w, workout) < 0);
    const out = [];
    for (const e of workout.ex) {
      const id = main[kindOf(e.name)];
      const now = metric(id, e.sets, unit);
      const before = earlier.flatMap(w => w.ex.filter(x => x.name === e.name)).map(x => metric(id, x.sets, unit));
      // 0.1 tolerance: unit conversion rounding must not create a record
      if (before.length && now > Math.max(...before) + 0.1) out.push(e.name);
    }
    return out;
  }

  // Consecutive weeks with a workout. The current week only counts once you have trained.
  function weekStreak(workouts, today) {
    const weeks = new Set(workouts.map(w => weekStart(w.date)));
    let wk = weekStart(today), n = 0;
    if (!weeks.has(wk)) wk = addDays(wk, -7);
    while (weeks.has(wk)) { n++; wk = addDays(wk, -7); }
    return n;
  }

  function weeklyCounts(workouts, today, n) {
    const first = addDays(weekStart(today), -7 * (n - 1));
    return Array.from({ length: n }, (_, i) => {
      const week = addDays(first, 7 * i);
      return { week, count: workouts.filter(w => weekStart(w.date) === week).length };
    });
  }

  function ticks(lo, hi, count = 4) {
    if (lo === hi) { const p = Math.max(1, Math.abs(lo) * 0.05); lo = Math.max(0, lo - p); hi += p; }
    const raw = (hi - lo) / count, mag = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 5, 10].map(m => m * mag).find(s => s >= raw);
    const start = Math.floor(lo / step + 1e-9), end = Math.ceil(hi / step - 1e-9);
    return Array.from({ length: end - start + 1 }, (_, i) => round1((start + i) * step * 10) / 10);
  }

  // 0 = Monday ... 6 = Sunday
  function weekday(s) { return (parseDay(s).getDay() + 6) % 7; }

  // A month laid out Monday-first: nulls pad the first and last week.
  function monthGrid(y, m) {
    const first = dayString(new Date(y, m, 1, 12)), n = new Date(y, m + 1, 0).getDate();
    const cells = Array(weekday(first)).fill(null);
    for (let i = 0; i < n; i++) cells.push(addDays(first, i));
    while (cells.length % 7) cells.push(null);
    return cells;
  }

  // A routine day counts as planned once it has a name or an exercise.
  const isPlanned = day => !!day && (!!day.label || (Array.isArray(day.ex) && day.ex.length > 0));

  // What is planned on a date. A one-off change for that date (overrides) wins over the weekly routine,
  // and a routine day only applies from the date it was set up (since).
  function planFor(s, plan, overrides = {}) {
    const o = overrides[s];
    if (o) return { day: o.skip ? null : o, once: true, skip: !!o.skip };
    const day = plan[weekday(s)];
    return { day: isPlanned(day) && !(day.since && s < day.since) ? day : null, once: false, skip: false };
  }

  // done: a workout was logged. skipped: skipped for that date only. missed: planned, past, nothing logged.
  function dayStatus(s, today, plan, workouts, overrides = {}) {
    if (workouts.some(w => w.date === s)) return 'done';
    const p = planFor(s, plan, overrides);
    if (p.skip) return 'skipped';
    if (!isPlanned(p.day)) return 'rest';
    return s < today ? 'missed' : 'planned';
  }

  // True once every set of every exercise is ticked.
  const allSetsDone = ex => ex.length > 0 && ex.every(e => e.sets.length > 0 && e.sets.every(s => s.done));

  function duration(sec) {
    sec = Math.max(0, Math.floor(sec || 0));
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
  }

  const isDay = s => /^\d{4}-\d{2}-\d{2}$/.test(s);

  // One planned day. Targets are kept as typed numbers or ''.
  function cleanDay(d) {
    const val = v => { const n = num(v); return n === null ? '' : String(n); };
    d = d && typeof d === 'object' ? d : {};
    return {
      label: typeof d.label === 'string' ? d.label.slice(0, 40) : '',
      ...(isDay(d.since) ? { since: d.since } : {}),
      ex: (Array.isArray(d.ex) ? d.ex : []).filter(e => e && typeof e.name === 'string')
        .map(e => ({ name: e.name.slice(0, 60), sets: val(e.sets), w: val(e.w), r: val(e.r), m: val(e.m), d: val(e.d) })),
    };
  }

  // What the rest clock says. With a target (seconds) it counts down, then shows how long you've gone over.
  function restText(s, target) {
    if (!target) return { text: `Resting ${duration(s)}`, over: false };
    return s < target ? { text: `Rest ${duration(target - s)} left`, over: false } : { text: `Rest over · ${duration(s - target)}`, over: true };
  }

  // Seven routine days, Monday first.
  const cleanPlan = p => Array.from({ length: 7 }, (_, i) => cleanDay(Array.isArray(p) ? p[i] : null));

  // One-off changes keyed by date: { skip: true } or a planned day.
  function cleanOverrides(o) {
    const out = {};
    if (o && typeof o === 'object' && !Array.isArray(o))
      for (const [k, v] of Object.entries(o))
        if (isDay(k) && v && typeof v === 'object') out[k] = v.skip ? { skip: true } : cleanDay(v);
    return out;
  }

  // Optional superset tag. Missing or invalid means the exercise stands alone.
  function cleanGroupTag(e) {
    if (!e || typeof e !== 'object') return null;
    const g = typeof e.g === 'string' ? e.g.trim().toUpperCase() : '';
    const n = Number(e.n);
    if (!/^[A-Z]$/.test(g) || !Number.isInteger(n) || n < 1 || n > 9) return null;
    return { g, n };
  }

  function stripGroup(e) {
    const out = { ...e };
    delete out.g; delete out.n;
    return out;
  }

  // Consecutive exercises that share a letter form one block. A leftover single tagged exercise is treated as standalone.
  function exerciseBlocks(ex) {
    const list = Array.isArray(ex) ? ex : [];
    const blocks = [];
    for (let i = 0; i < list.length; ) {
      const tag = cleanGroupTag(list[i]);
      if (!tag) { blocks.push({ type: 'one', g: null, items: [{ i, ex: list[i] }] }); i++; continue; }
      const items = [];
      while (i < list.length) {
        const next = cleanGroupTag(list[i]);
        if (!next || next.g !== tag.g) break;
        items.push({ i, ex: list[i] });
        i++;
      }
      if (items.length < 2) blocks.push({ type: 'one', g: null, items });
      else blocks.push({ type: 'ss', g: tag.g, items });
    }
    return blocks;
  }

  function nextGroupLetter(ex) {
    const used = new Set((Array.isArray(ex) ? ex : []).map(cleanGroupTag).filter(Boolean).map(t => t.g));
    for (let c = 65; c <= 90; c++) {
      const g = String.fromCharCode(c);
      if (!used.has(g)) return g;
    }
    return 'A';
  }

  // After a removal, drop a group of one and renumber A1, A2, …
  function normalizeGroups(ex) {
    const out = [];
    for (const b of exerciseBlocks(ex)) {
      if (b.type === 'one') b.items.forEach(it => out.push(stripGroup(it.ex)));
      else b.items.forEach((it, k) => out.push({ ...stripGroup(it.ex), g: b.g, n: k + 1 }));
    }
    return out;
  }

  // Move the chosen exercises together and tag them as one superset.
  function groupExercises(ex, indexes) {
    const list = (Array.isArray(ex) ? ex : []).map(e => ({ ...e }));
    const pick = [...new Set((indexes || []).map(Number).filter(i => Number.isInteger(i) && i >= 0 && i < list.length))].sort((a, b) => a - b);
    if (pick.length < 2) return normalizeGroups(list);
    const existing = pick.map(i => cleanGroupTag(list[i])).find(Boolean);
    const letter = existing ? existing.g : nextGroupLetter(list);
    const chosen = pick.map(i => list[i]);
    const insertAt = list.slice(0, pick[0]).filter((_, i) => !pick.includes(i)).length;
    const rest = list.filter((_, i) => !pick.includes(i));
    rest.splice(insertAt, 0, ...chosen.map((e, k) => ({ ...stripGroup(e), g: letter, n: k + 1 })));
    return normalizeGroups(rest);
  }

  function ungroupExercises(ex, letter) {
    const g = typeof letter === 'string' ? letter.trim().toUpperCase() : '';
    return normalizeGroups((Array.isArray(ex) ? ex : []).map(e => {
      const tag = cleanGroupTag(e);
      return tag && tag.g === g ? stripGroup(e) : { ...e };
    }));
  }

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

  // Checks a backup file and keeps only fields the app understands.
  function cleanBackup(data) {
    if (!data || data.app !== 'workout-tracker' || !Array.isArray(data.workouts)) throw new Error('Not a workout backup');
    const kinds = ['weight', 'body', 'cardio'];
    const unit = u => (u === 'kg' ? 'kg' : 'lb');
    return {
      unit: unit(data.unit),
      custom: (Array.isArray(data.custom) ? data.custom : [])
        .filter(c => c && typeof c.name === 'string' && kinds.includes(c.kind))
        .map(c => ({ name: c.name, kind: c.kind })),
      workouts: data.workouts
        .filter(w => w && /^\d{4}-\d{2}-\d{2}$/.test(w.date) && Array.isArray(w.ex))
        .map(w => ({
          id: String(w.id), date: w.date, at: Number(w.at) || 0,
          ...(num(w.dur) ? { dur: num(w.dur) } : {}),
          ...(typeof w.label === 'string' && w.label ? { label: w.label.slice(0, 40) } : {}),
          ex: w.ex.filter(e => e && typeof e.name === 'string' && Array.isArray(e.sets)).map(e => withSavedGroup(e, {
            name: e.name,
            sets: e.sets.map(s => ({ w: num(s.w), r: num(s.r), m: num(s.m), d: num(s.d), u: unit(s.u) })),
          })),
        })),
      plan: Array.isArray(data.plan) ? cleanPlan(data.plan) : null,
      overrides: cleanOverrides(data.overrides),
    };
  }

  const api = { EXERCISES, METRICS, num, convert, dayString, parseDay, addDays, weekStart, validSet, metric, byDate,
    series, lastSets, records, weekStreak, weeklyCounts, ticks, cleanBackup,
    weekday, monthGrid, isPlanned, planFor, dayStatus, allSetsDone, duration, restText, cleanPlan, cleanOverrides,
    cleanGroupTag, exerciseBlocks, nextGroupLetter, normalizeGroups, groupExercises, ungroupExercises,
    matchExerciseName, parseNotes };
export { EXERCISES, METRICS, num, convert, dayString, parseDay, addDays, weekStart, validSet, metric, byDate, series, lastSets, records, weekStreak, weeklyCounts, ticks, cleanBackup, weekday, monthGrid, isPlanned, planFor, dayStatus, allSetsDone, duration, restText, cleanPlan, cleanOverrides, cleanGroupTag, exerciseBlocks, nextGroupLetter, normalizeGroups, groupExercises, ungroupExercises, matchExerciseName, parseNotes };
export default api;
