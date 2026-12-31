const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../logic.js');

const s = (w, r, u = 'lb') => ({ w, r, m: null, d: null, u });
const wo = (id, date, name, ...sets) => ({ id, date, at: 0, ex: [{ name, sets }] });
const kind = () => 'weight';

test('numbers: decimals, comma decimals and junk', () => {
  assert.equal(L.num('82.5'), 82.5); assert.equal(L.num('82,5'), 82.5);
  assert.equal(L.num('abc'), null); assert.equal(L.num('-5'), null); assert.equal(L.num(''), null); assert.equal(L.num('0'), 0);
});
test('unit conversion', () => {
  assert.equal(L.convert(100, 'kg', 'lb'), 220.5); assert.equal(L.convert(225, 'lb', 'kg'), 102.1); assert.equal(L.convert(null, 'lb', 'kg'), null);
});
test('metrics', () => {
  const sets = [s(100, 10), s(120, 1)];
  assert.equal(L.metric('top', sets, 'lb'), 120); assert.equal(L.metric('e1rm', sets, 'lb'), 133.3); assert.equal(L.metric('volume', sets, 'lb'), 1120);
});
test('series merges two workouts on one day and sorts by date', () => {
  const p = L.series([wo('b', '2026-12-10', 'Squat', s(200, 5)), wo('a', '2026-12-01', 'Squat', s(180, 5)), wo('c', '2026-12-10', 'Squat', s(210, 3))], 'Squat', 'top', 'lb');
  assert.deepEqual(p.map(x => [x.date, x.value]), [['2026-12-01', 180], ['2026-12-10', 210]]);
});
test('last sets ignore later workouts and the one being edited', () => {
  const ws = [wo('a', '2026-12-01', 'Squat', s(180, 5)), wo('b', '2026-12-10', 'Squat', s(200, 5))];
  assert.equal(L.lastSets(ws, 'Squat', '2026-12-05').sets[0].w, 180);
  assert.equal(L.lastSets(ws, 'Squat', '2026-12-10', 'b').sets[0].w, 180);
  assert.equal(L.lastSets(ws, 'Bench Press', '2026-12-10'), null);
});
test('records: real improvement only, never a first time or a rounding artefact', () => {
  const a = wo('a', '2026-12-01', 'Squat', s(225, 5)), b = wo('b', '2026-12-08', 'Squat', s(230, 5)), c = wo('c', '2026-12-08', 'Squat', s(102.1, 5, 'kg'));
  assert.deepEqual(L.records([a], a, kind, 'lb'), []);
  assert.deepEqual(L.records([a, b], b, kind, 'lb'), ['Squat']);
  assert.deepEqual(L.records([a, c], c, kind, 'lb'), []);
});
test('weeks start Monday; streak survives an unfinished week and year end', () => {
  assert.equal(L.weekStart('2026-12-20'), '2026-12-14'); assert.equal(L.weekStart('2026-12-14'), '2026-12-14');
  const ws = ['2026-12-18', '2026-12-25', '2027-01-01'].map(d => wo(d, d, 'Squat', s(1, 1)));
  assert.equal(L.weekStreak(ws, '2027-01-05'), 3); assert.equal(L.weekStreak(ws, '2027-01-12'), 0);
});
test('ticks cover the data, including a single value', () => {
  for (const [lo, hi] of [[135, 185], [5, 5], [0, 0], [9800, 15200], [2.1, 3.4]]) {
    const t = L.ticks(lo, hi);
    assert.ok(t.length >= 2 && t[0] <= lo && t[t.length - 1] >= hi, `${lo}-${hi}: ${t}`);
    assert.equal(new Set(t).size, t.length);
  }
});
test('backup: rejects other files, drops unknown data', () => {
  assert.throws(() => L.cleanBackup({})); assert.throws(() => L.cleanBackup(null));
  const c = L.cleanBackup({ app: 'workout-tracker', unit: 'kg', workouts: [{ ...wo('a', '2026-12-01', 'Squat', s('180', 5)), evil: 1 }, { date: 'bad' }] });
  assert.equal(c.workouts.length, 1); assert.equal(c.workouts[0].ex[0].sets[0].w, 180); assert.equal(c.workouts[0].evil, undefined);
});
test('weekday is Monday-first and month grid pads to whole weeks', () => {
  assert.equal(L.weekday('2026-12-21'), 0); assert.equal(L.weekday('2026-12-27'), 6);
  const g = L.monthGrid(2026, 11); // December 2026 starts on a Tuesday
  assert.equal(g.length % 7, 0); assert.equal(g[0], null); assert.equal(g[1], '2026-12-01');
  assert.equal(g.filter(Boolean).length, 31); assert.equal(g.filter(Boolean).pop(), '2026-12-31');
  assert.equal(L.monthGrid(2027, 1).filter(Boolean).length, 28);
});
test('calendar status: done beats plan; missed only in the past', () => {
  const plan = L.cleanPlan([{ label: 'Legs' }]); // Monday only
  const ws = [wo('a', '2026-12-14', 'Squat', s(1, 1))];
  assert.equal(L.dayStatus('2026-12-14', '2026-12-22', plan, ws), 'done');
  assert.equal(L.dayStatus('2026-12-21', '2026-12-22', plan, ws), 'missed');
  assert.equal(L.dayStatus('2026-12-28', '2026-12-22', plan, ws), 'planned');
  assert.equal(L.dayStatus('2026-12-23', '2026-12-22', plan, ws), 'rest');
  plan[0].since = '2026-12-21'; // set up this week: last Monday is no longer missed
  assert.equal(L.dayStatus('2026-12-07', '2026-12-22', plan, ws), 'rest');
  assert.equal(L.dayStatus('2026-12-21', '2026-12-22', plan, ws), 'missed');
});
test('timer helpers: all sets done, and time formatting', () => {
  assert.equal(L.allSetsDone([]), false);
  assert.equal(L.allSetsDone([{ sets: [{ done: true }, { done: true }] }]), true);
  assert.equal(L.allSetsDone([{ sets: [{ done: true }] }, { sets: [{ done: false }] }]), false);
  assert.equal(L.allSetsDone([{ sets: [] }]), false);
  assert.equal(L.duration(0), '0:00'); assert.equal(L.duration(65), '1:05'); assert.equal(L.duration(3725), '1:02:05');
});
test('plan cleaning: always 7 days, bad values dropped', () => {
  const p = L.cleanPlan([{ label: 'Legs', ex: [{ name: 'Squat', sets: '3', r: 'ten', w: '135' }, { bad: 1 }] }, null, 'x']);
  assert.equal(p.length, 7); assert.equal(p[0].ex.length, 1);
  assert.deepEqual(p[0].ex[0], { name: 'Squat', sets: '3', w: '135', r: '', m: '', d: '' });
  assert.equal(L.isPlanned(p[0]), true); assert.equal(L.isPlanned(p[1]), false);
  assert.equal(L.cleanPlan(undefined).length, 7);
});
test('backup keeps workout time, day name and routine', () => {
  const c = L.cleanBackup({ app: 'workout-tracker', plan: [{ label: 'Back' }],
    workouts: [{ ...wo('a', '2026-12-01', 'Squat', s(1, 1)), dur: 1800, label: 'Legs' }] });
  assert.equal(c.workouts[0].dur, 1800); assert.equal(c.workouts[0].label, 'Legs'); assert.equal(c.plan[0].label, 'Back');
  assert.equal(L.cleanBackup({ app: 'workout-tracker', workouts: [] }).plan, null);
});
test('one-off changes: skip or swap a single date, routine untouched', () => {
  const plan = L.cleanPlan([{ label: 'Legs' }]); // Mondays
  const o = L.cleanOverrides({ '2026-12-28': { skip: true }, '2027-01-04': { label: 'Arms', ex: [{ name: 'Bicep Curl' }] },
    '2026-12-30': { label: 'Cardio' }, 'junk': { skip: true }, '2027-01-11': 'x' });
  assert.deepEqual(Object.keys(o).sort(), ['2026-12-28', '2026-12-30', '2027-01-04']);
  assert.equal(L.dayStatus('2026-12-28', '2026-12-22', plan, [], o), 'skipped');
  assert.equal(L.planFor('2027-01-04', plan, o).day.label, 'Arms'); assert.equal(L.planFor('2027-01-04', plan, o).once, true);
  assert.equal(L.dayStatus('2026-12-30', '2026-12-22', plan, [], o), 'planned'); // a Wednesday rest day, planned once
  assert.equal(L.planFor('2027-01-18', plan, o).day.label, 'Legs'); assert.equal(L.planFor('2027-01-18', plan, o).once, false);
  assert.equal(L.dayStatus('2026-12-28', '2026-12-22', plan, [wo('a', '2026-12-28', 'Squat', s(1, 1))], o), 'done');
  assert.deepEqual(L.cleanBackup({ app: 'workout-tracker', workouts: [], overrides: o }).overrides['2026-12-28'], { skip: true });
});
test('supersets: missing tags stay standalone; a tagged pair stays paired', () => {
  const plain = [{ name: 'Squat', sets: [] }, { name: 'Bench Press', sets: [] }];
  assert.deepEqual(L.exerciseBlocks(plain).map(b => b.type), ['one', 'one']);
  assert.equal(L.cleanGroupTag({ name: 'Squat' }), null);
  const grouped = L.groupExercises(plain, [0, 1]);
  assert.equal(grouped[0].g, 'A'); assert.equal(grouped[0].n, 1);
  assert.equal(grouped[1].g, 'A'); assert.equal(grouped[1].n, 2);
  assert.equal(L.exerciseBlocks(grouped)[0].type, 'ss');
  const split = L.ungroupExercises(grouped, 'A');
  assert.equal(split[0].g, undefined); assert.equal(L.exerciseBlocks(split).every(b => b.type === 'one'), true);
  const leftover = L.normalizeGroups([{ name: 'Squat', sets: [], g: 'A', n: 1 }]);
  assert.equal(leftover[0].g, undefined);
});
test('backup keeps superset tags and drops bad ones', () => {
  const c = L.cleanBackup({ app: 'workout-tracker', workouts: [{
    id: 'a', date: '2026-12-01', at: 0, ex: [
      { name: 'Bench Press', g: 'A', n: 1, sets: [s(135, 10)] },
      { name: 'Barbell Row', g: 'a', n: '2', sets: [s(95, 10)] },
      { name: 'Squat', g: 'nope', n: 1, sets: [s(225, 5)] },
    ],
  }] });
  assert.equal(c.workouts[0].ex[0].g, 'A'); assert.equal(c.workouts[0].ex[1].n, 2);
  assert.equal(c.workouts[0].ex[2].g, undefined);
  const old = L.cleanBackup({ app: 'workout-tracker', workouts: [wo('b', '2026-12-02', 'Squat', s(200, 5))] });
  assert.equal(old.workouts[0].ex[0].g, undefined);
});
test('notes import: common lines, set lists, and supersets', () => {
  const a = L.parseNotes('Bench press 3x10 135\nSquat 5 sets of 5 @ 225\nPull-up 3x8', L.EXERCISES, 'lb');
  assert.equal(a.unread.length, 0);
  assert.equal(a.ex[0].name, 'Bench Press'); assert.equal(a.ex[0].sets.length, 3);
  assert.equal(a.ex[0].sets[0].w, 135); assert.equal(a.ex[0].sets[0].r, 10);
  assert.equal(a.ex[1].name, 'Squat'); assert.equal(a.ex[1].sets.length, 5); assert.equal(a.ex[1].sets[0].w, 225);
  assert.equal(a.ex[2].name, 'Pull-up'); assert.equal(a.ex[2].sets[0].r, 8); assert.equal(a.ex[2].sets[0].w, null);

  const b = L.parseNotes('Push day\nBench 135x10\n135x8\n135x8', L.EXERCISES, 'lb');
  assert.equal(b.label, 'Push day');
  assert.equal(b.ex[0].sets.length, 3);
  assert.deepEqual(b.ex[0].sets.map(s => [s.w, s.r]), [[135, 10], [135, 8], [135, 8]]);

  const c = L.parseNotes('SS: Bench Press / Barbell Row\nA1 Bench Press 3x10 135\nA2 Barbell Row 3x10 95', L.EXERCISES, 'lb');
  assert.equal(c.ex.length, 2); assert.equal(c.ex[0].g, 'A'); assert.equal(c.ex[1].sets[0].w, 95);
  const d = L.parseNotes('A1 Bench Press 3 x 10 135\nA2 Barbell Row 3x10 95', L.EXERCISES, 'lb');
  assert.equal(d.ex[0].g, 'A'); assert.equal(d.ex[1].n, 2);
  assert.equal(L.exerciseBlocks(d.ex)[0].type, 'ss');

  const e = L.parseNotes('Superset\nBicep Curl 3x12 30\nTricep Pushdown 3x12 40', L.EXERCISES, 'lb');
  assert.equal(e.ex[0].g, 'A'); assert.equal(e.ex[1].g, 'A');

  const f = L.parseNotes('Bench press 3x10 135\nthis is not a lift', L.EXERCISES, 'lb');
  assert.equal(f.ex.length, 1); assert.equal(f.unread[0].text, 'this is not a lift');
});
test('rest clock: counts up without a target, down with one, then shows time over', () => {
  assert.deepEqual(L.restText(42, 0), { text: 'Resting 0:42', over: false });
  assert.deepEqual(L.restText(30, 90), { text: 'Rest 1:00 left', over: false });
  assert.deepEqual(L.restText(90, 90), { text: 'Rest over · 0:00', over: true });
  assert.deepEqual(L.restText(125, 90), { text: 'Rest over · 0:35', over: true });
});
