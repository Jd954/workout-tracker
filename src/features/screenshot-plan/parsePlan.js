// parsePlan(text): OCR text of a workout plan -> [{ day, title, exercises: [{ name, sets, reps, note? }] }]
// Minimal and dependency-free. Load with a plain <script> (global parsePlan) or as an ES module.
const SR = /(\d)\s*%?\s*[x×X*%]\s*(\d+(?:\s*[-–—]\s*\d+)?)(\s*\([^)]*\)?)?/;
const DAY = /\bD[A4]Y\s*([1-7])\b/i;
const TITLE = /\b(PUSH|PULL|LEGS?|UPPER|LOWER|FULL BODY|CHEST|BACK|SHOULDERS|ARMS|CORE)\b\s*(\(([^)]*)\)?)?/i;
const STOP = /KEY PRINCIPLES|^\W*TIP\b/i;
const SHORT_WORDS = /^(leg|hip|abs?|db|bb|kb|ez|lat|pec|box|low|one|two|rdl)$/i; // real short words that can start an exercise name
const titleCase = (s) => s.toLowerCase().replace(/(^|[\s\/-])([a-z])/g, (m, a, b) => a + b.toUpperCase());

function cleanName(s) {
  s = s.replace(/[^A-Za-z0-9\/&'\- ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const w = s.split(' ');
  // Drop leading junk from bullets or card borders: single glyphs, or a short token before a capitalized word.
  while (w.length > 1 && (w[0].length === 1 ||
    (w[0].length <= 3 && !SHORT_WORDS.test(w[0]) && /^[A-Z]/.test(w[1]) && !/^(dips?|ups?)$/i.test(w[1])))) w.shift();
  return w.join(' ').replace(/^[\/&'\-\s]+|[\/&'\-\s]+$/g, '');
}

function parsePlan(text) {
  const days = [];
  let cur = null;
  for (const raw of String(text).split(/\r?\n/)) {
    if (STOP.test(raw)) break;
    const sr = raw.match(SR);
    if (sr) {
      const name = cleanName(raw.slice(0, sr.index));
      if (!/[A-Za-z]{3}/.test(name) || name.length > 40) continue;
      if (!cur) days.push((cur = { day: 'Day 1', title: '', exercises: [] }));
      const ex = { name: titleCase(name), sets: Number(sr[1]), reps: sr[2].replace(/\s+/g, '').replace(/[–—]/g, '-') };
      const note = (sr[3] || '').replace(/[()]/g, '').trim();
      if (/[a-z]{2}/i.test(note)) ex.note = note.toLowerCase();
      cur.exercises.push(ex);
      continue;
    }
    const d = raw.match(DAY), t = raw.match(TITLE);
    if (!d && !t) continue;
    if (!d && t && t[1] !== t[1].toUpperCase()) continue; // "lower body muscles" is prose, not a header
    if (!d && t && !t[2] && raw.replace(/[^A-Za-z ]/g, '').trim().split(/\s+/).length > 4) continue;
    const label = d ? 'Day ' + d[1] : 'Day ' + (days.length + 1);
    if (cur && !cur.exercises.length) { cur.day = d ? label : cur.day; cur.title = t ? titleCase(t[1]) : cur.title; continue; }
    cur = { day: label, title: t ? titleCase(t[1]) : '', exercises: [] };
    days.push(cur);
  }
  return days.filter((d) => d.exercises.length);
}

export { parsePlan };
