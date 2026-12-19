const L = Logic;
const KEY = 'workout-tracker-v1';
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const fmt = n => n.toLocaleString('en-US', { maximumFractionDigits: 1 });
const today = () => L.dayString(new Date());
const niceDay = (s, opts = { weekday: 'short', month: 'short', day: 'numeric' }) => {
  if (s.slice(0, 4) !== today().slice(0, 4)) opts = { ...opts, year: 'numeric' };
  return L.parseDay(s).toLocaleDateString('en-US', opts);
};

const state = { unit: 'lb', custom: [], workouts: [], draft: null, lastBackup: null };
const ui = { tab: 'log', exercise: null, metric: null, range: '90', query: '' };
let loadFailed = false;

try { Object.assign(state, JSON.parse(localStorage.getItem(KEY)) || {}); }
catch (e) { loadFailed = true; } // keep unreadable data in place instead of overwriting it

function save() {
  if (loadFailed) { toast('Saved data could not be read, so changes are not being saved'); return false; }
  try { localStorage.setItem(KEY, JSON.stringify(state)); return true; }
  catch (e) { toast('Could not save: phone storage is full or blocked'); return false; }
}

const allExercises = () => [...L.EXERCISES, ...state.custom];
const kindOf = name => (allExercises().find(e => e.name === name) || { kind: 'weight' }).kind;
const fieldsFor = kind => ({
  weight: [['w', state.unit], ['r', 'reps']],
  body: [['w', `+${state.unit} (optional)`], ['r', 'reps']],
  cardio: [['m', 'minutes'], ['d', 'miles']],
})[kind];
const metricUnit = id => ({ top: state.unit, e1rm: state.unit, volume: state.unit, reps: 'reps', totalReps: 'reps', minutes: 'min', distance: 'mi' })[id];

function setText(kind, s) {
  if (kind === 'cardio') return [s.m ? `${fmt(s.m)} min` : '', s.d ? `${fmt(s.d)} mi` : ''].filter(Boolean).join(', ');
  const w = L.convert(s.w, s.u, state.unit);
  if (kind === 'body') return w ? `${s.r} (+${fmt(w)})` : `${s.r}`;
  return `${fmt(w || 0)}×${s.r}`;
}
const setsText = (name, sets) => sets.map(s => setText(kindOf(name), s)).join(kindOf(name) === 'cardio' ? ' · ' : ', ');

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 3500);
}

/* ---------- Log ---------- */

const blankSet = () => ({ w: '', r: '', m: '', d: '', done: false });

function startDraft(names = []) {
  state.draft = { id: null, date: today(), at: Date.now(), rest: null, ex: [] };
  names.forEach(addExercise);
}

function addExercise(name) {
  const d = state.draft, last = L.lastSets(state.workouts, name, d.date, d.id);
  d.ex.push({ name, sets: Array.from({ length: last ? last.sets.length : kindOf(name) === 'cardio' ? 1 : 3 }, blankSet) });
}

// What an empty box will log: the set above if filled in, otherwise last time's numbers.
function hint(ex, i, field) {
  const last = L.lastSets(state.workouts, ex.name, state.draft.date, state.draft.id);
  for (let j = i - 1; j >= 0; j--) {
    const typed = ex.sets[j][field];
    if (typed === '') continue;
    const same = last && last.sets[j] && last.sets[i] && shown(last.sets[j], field) === L.num(typed);
    return same ? shown(last.sets[i], field) : L.num(typed);
  }
  if (!last) return null;
  return shown(last.sets[Math.min(i, last.sets.length - 1)], field);
}
const shown = (s, field) => (field === 'w' ? L.convert(s.w, s.u, state.unit) : s[field]) ?? null;

function resolveSet(ex, i) {
  const out = { u: state.unit };
  for (const f of ['w', 'r', 'm', 'd']) out[f] = ex.sets[i][f] === '' ? hint(ex, i, f) : L.num(ex.sets[i][f]);
  return out;
}

function logView() {
  if (!state.draft) return startView();
  const d = state.draft;
  return `
    <div class="row head"><h1>${d.id ? 'Edit workout' : 'Workout'}</h1>
      <input type="date" id="date" aria-label="Workout date" value="${d.date}" max="${today()}"></div>
    ${d.ex.map(exerciseCard).join('')}
    <button class="btn" data-act="pick">+ Add exercise</button>
    ${d.ex.length ? `<button class="btn primary" data-act="finish">${d.id ? 'Save changes' : 'Finish workout'}</button>` : ''}
    <button class="btn bad" data-act="discard">${d.id ? 'Cancel editing' : 'Discard'}</button>
    <p class="muted" id="rest" style="text-align:center;margin-top:12px"></p>`;
}

function exerciseCard(ex, i) {
  const kind = kindOf(ex.name), fields = fieldsFor(kind);
  const last = L.lastSets(state.workouts, ex.name, state.draft.date, state.draft.id);
  return `<section class="card">
    <div class="row"><div><h2>${esc(ex.name)}</h2>
      <p class="muted">${last ? `Last time (${niceDay(last.date, { month: 'short', day: 'numeric' })}): ${setsText(ex.name, last.sets)}` : 'First time logging this'}</p></div>
      <button class="link bad" data-act="remove-ex" data-i="${i}" aria-label="Remove ${esc(ex.name)}">✕</button></div>
    <div class="sets">
      <span class="h">Set</span><span class="h">${fields[0][1]}</span><span class="h">${fields[1][1]}</span><span class="h">Done</span>
      ${ex.sets.map((s, j) => `
        <button class="n" data-act="remove-set" data-i="${i}" data-j="${j}" aria-label="Remove set ${j + 1}">${j + 1}</button>
        ${fields.map(([f, label]) => `<input inputmode="${f === 'r' ? 'numeric' : 'decimal'}" autocomplete="off" class="${s.done ? 'done' : ''}"
          data-i="${i}" data-j="${j}" data-f="${f}" aria-label="Set ${j + 1} ${label}" value="${esc(s[f])}" placeholder="${hint(ex, j, f) ?? ''}">`).join('')}
        <button class="tick ${s.done ? 'done' : ''}" data-act="tick" data-i="${i}" data-j="${j}" aria-pressed="${s.done}" aria-label="Set ${j + 1} done">✓</button>`).join('')}
    </div>
    <button class="link" data-act="add-set" data-i="${i}">+ Add set</button>
  </section>`;
}

function startView() {
  // Most recent distinct workouts, offered as one-tap repeats
  const seen = new Set(), repeats = [];
  for (const w of [...state.workouts].sort(L.byDate).reverse()) {
    const names = [...new Set(w.ex.map(e => e.name))], key = [...names].sort().join('|');
    if (seen.has(key)) continue;
    seen.add(key); repeats.push({ w, names });
    if (repeats.length === 4) break;
  }
  const stale = state.workouts.length >= 5 && (!state.lastBackup || L.addDays(state.lastBackup, 30) < today());
  return `
    <div class="row head"><h1>Workouts</h1><button class="link" data-act="settings">Settings</button></div>
    <button class="btn primary" data-act="start">Start workout</button>
    ${repeats.length ? `<h2 class="section">Repeat a workout</h2>
      ${repeats.map(({ w, names }) => `<button class="card item" data-act="repeat" data-id="${esc(w.id)}">
        <span><b>${names.map(esc).join(', ')}</b><span class="muted">Last done ${niceDay(w.date)}</span></span><span class="link row">Start</span></button>`).join('')}`
      : `<p class="muted" style="margin-top:16px">Add an exercise, type your weight and reps, and tap ✓. Next time your last numbers are already filled in.</p>`}
    ${stale ? `<div class="card" style="margin-top:24px"><p>Your workouts are only saved on this phone.</p><button class="link" data-act="export">Save a backup</button></div>` : ''}`;
}

function finish() {
  const d = state.draft;
  // Count ticked sets, plus sets that were typed in but never ticked
  const ex = d.ex.map(e => ({
    name: e.name,
    sets: e.sets.map((s, i) => [s, resolveSet(e, i)])
      .filter(([s, r]) => (s.done || s.r !== '' || s.m !== '' || s.d !== '') && L.validSet(kindOf(e.name), r)).map(([, r]) => r),
  })).filter(e => e.sets.length);
  if (!ex.length) return toast('Log at least one set first');
  const skipped = d.ex.length - ex.length;
  if (skipped && !confirm(`${skipped} exercise${skipped > 1 ? 's have' : ' has'} no logged sets and won't be saved. Finish anyway?`)) return;
  const workout = { id: d.id || `${Date.now()}`, date: d.date, at: d.at, ex };
  const before = { workouts: state.workouts, draft: d };
  state.workouts = state.workouts.filter(w => w.id !== workout.id).concat(workout);
  state.draft = null;
  if (!save()) { Object.assign(state, before); return; }
  const prs = L.records(state.workouts, workout, kindOf, state.unit);
  ui.tab = d.id ? 'history' : 'log';
  render(); scrollTo(0, 0);
  toast(prs.length ? `Saved. New best: ${prs.join(', ')}` : 'Workout saved');
}

function pickSheet() {
  const used = new Map();
  state.workouts.forEach(w => w.ex.forEach(e => used.set(e.name, (used.get(e.name) || 0) + 1)));
  openSheet(`<div class="row"><h2>Add exercise</h2><button class="link" data-act="close">Close</button></div>
    <input type="search" id="search" class="wide" placeholder="Search or type a new one" aria-label="Search exercises" maxlength="60">
    <div id="results"></div>`);
  const draw = () => {
    const q = $('#search').value.trim(), lq = q.toLowerCase();
    const all = allExercises().sort((a, b) => (used.get(b.name) || 0) - (used.get(a.name) || 0) || a.name.localeCompare(b.name));
    const hits = all.filter(e => e.name.toLowerCase().includes(lq));
    const exact = all.some(e => e.name.toLowerCase() === lq);
    $('#results').innerHTML = hits.map(e => `<button class="item" data-act="choose" data-name="${esc(e.name)}"><b>${esc(e.name)}</b>
        <span class="muted">${used.has(e.name) ? `${used.get(e.name)}×` : ''}</span></button>`).join('') +
      (q && !exact ? `<p class="muted section">Create “${esc(q)}” as:</p>` +
        [['weight', 'Weights'], ['body', 'Bodyweight'], ['cardio', 'Cardio']].map(([k, label]) =>
          `<button class="btn" data-act="create" data-kind="${k}" data-name="${esc(q)}">${label}</button>`).join('') : '');
  };
  $('#search').addEventListener('input', draw); draw();
}

/* ---------- Progress ---------- */

function progressView() {
  const ws = state.workouts;
  if (!ws.length) return `<div class="head"><h1>Progress</h1></div><div class="card"><p>Your charts appear here after your first workout.</p></div>`;
  const counts = new Map();
  ws.forEach(w => new Set(w.ex.map(e => e.name)).forEach(n => counts.set(n, (counts.get(n) || 0) + 1)));
  const names = [...counts.keys()].sort((a, b) => counts.get(b) - counts.get(a) || a.localeCompare(b));
  if (!counts.has(ui.exercise)) ui.exercise = names[0];
  const metrics = L.METRICS[kindOf(ui.exercise)];
  if (!metrics.some(m => m[0] === ui.metric)) ui.metric = metrics[0][0];

  const streak = L.weekStreak(ws, today());
  const thisWeek = ws.filter(w => L.weekStart(w.date) === L.weekStart(today())).length;
  const tile = (v, label) => `<div class="card"><p class="muted">${label}</p><p class="v">${v}</p></div>`;
  return `<div class="head"><h1>Progress</h1></div>
    <div class="tiles">${tile(thisWeek, 'This week')}${tile(streak, 'Week streak')}${tile(fmt(ws.length), 'All workouts')}</div>
    <section class="card">
      <select id="exercise" class="wide" aria-label="Exercise">${names.map(n => `<option ${n === ui.exercise ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
      ${segment('range', [['30', '1M'], ['90', '3M'], ['365', '1Y'], ['all', 'All']], ui.range)}
      ${segment('metric', metrics, ui.metric)}
      ${exerciseProgress()}
    </section>
    <section class="card"><h2>Workouts per week</h2><p class="muted">Last 12 weeks</p><div class="chart" id="weeks"></div></section>`;
}

const segment = (key, opts, on) => `<div class="seg">${opts.map(([v, label]) =>
  `<button data-act="set" data-key="${key}" data-v="${v}" aria-pressed="${v === on}">${label}</button>`).join('')}</div>`;

function currentPoints() {
  const from = ui.range === 'all' ? '' : L.addDays(today(), -Number(ui.range));
  return L.series(state.workouts, ui.exercise, ui.metric, state.unit).filter(p => p.date >= from);
}

function exerciseProgress() {
  const pts = currentPoints(), unit = metricUnit(ui.metric);
  if (!pts.length) return `<p class="muted" style="margin-top:16px">Nothing logged in this period. Try a longer one.</p>`;
  const first = pts[0].value, last = pts[pts.length - 1].value, diff = last - first;
  const change = pts.length < 2 ? 'Log this again to see a trend'
    : diff === 0 ? `No change since ${niceDay(pts[0].date, { month: 'short', day: 'numeric' })}`
    : `<span class="${diff > 0 ? 'up' : ''}">${diff > 0 ? '▲ Up' : '▼ Down'} ${fmt(Math.abs(diff))} ${unit}${first ? ` (${fmt(Math.abs(diff) / first * 100)}%)` : ''}</span> since ${niceDay(pts[0].date, { month: 'short', day: 'numeric' })}`;
  return `<p class="big" style="margin-top:16px">${fmt(last)} <span class="muted">${unit}, latest</span></p>
    <p class="muted">${change}</p>
    <div class="chart" id="trend"></div>
    <details><summary>See every session</summary><table><tr><th>Date</th><th>Sets</th><th>${esc(L.METRICS[kindOf(ui.exercise)].find(m => m[0] === ui.metric)[1])}</th></tr>
      ${[...pts].reverse().map(p => `<tr><td>${niceDay(p.date, { month: 'short', day: 'numeric' })}</td><td>${setsText(ui.exercise, p.sets)}</td><td>${fmt(p.value)} ${unit}</td></tr>`).join('')}</table></details>`;
}

function drawCharts() {
  const trend = $('#trend'), weeks = $('#weeks');
  if (trend) drawTrend(trend, currentPoints(), metricUnit(ui.metric));
  if (weeks) drawWeeks(weeks, L.weeklyCounts(state.workouts, today(), 12));
}

const axisLabel = v => (v >= 10000 ? `${fmt(v / 1000)}K` : fmt(v));

function frame(el, tickVals, H, label) {
  const W = el.clientWidth, m = { l: 44, r: 12, t: 44, b: 24 };
  const lo = tickVals[0], hi = tickVals[tickVals.length - 1];
  const y = v => H - m.b - (v - lo) / (hi - lo) * (H - m.b - m.t);
  const grid = tickVals.map((t, i) => `<line x1="${m.l}" x2="${W - m.r}" y1="${y(t)}" y2="${y(t)}" stroke="var(--${i ? 'grid' : 'axis'})"/>
    <text x="${m.l - 8}" y="${y(t) + 4}" text-anchor="end">${axisLabel(t)}</text>`).join('');
  return { W, m, y, svg: body => { el.innerHTML = `<svg height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">${grid}${body}</svg><div class="tip" hidden></div>`; } };
}

function drawTrend(el, pts, unit) {
  const vals = pts.map(p => p.value);
  const f = frame(el, L.ticks(Math.min(...vals), Math.max(...vals)), 230, `${ui.exercise} over time, latest ${fmt(vals[vals.length - 1])} ${unit}`);
  const t = pts.map(p => L.parseDay(p.date).getTime()), span = t[t.length - 1] - t[0];
  const x = i => (span ? f.m.l + 8 + (t[i] - t[0]) / span * (f.W - f.m.l - f.m.r - 16) : (f.m.l + f.W - f.m.r) / 2);
  const short = { month: 'short', day: 'numeric' }, n = pts.length - 1;
  const dots = pts.length <= 20 ? pts.map((_, i) => i) : [n];
  f.svg(`<path d="${pts.map((p, i) => `${i ? 'L' : 'M'}${x(i)} ${f.y(p.value)}`).join('')}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
    <line class="cross" y1="${f.m.t}" y2="${230 - f.m.b}" stroke="var(--axis)" visibility="hidden"/>
    ${dots.map(i => `<circle cx="${x(i)}" cy="${f.y(pts[i].value)}" r="4" fill="var(--accent)" stroke="var(--card)" stroke-width="2"/>`).join('')}
    <circle class="spot" r="6" fill="var(--accent)" stroke="var(--card)" stroke-width="2" visibility="hidden"/>
    ${n ? `<text x="${x(0)}" y="224">${niceDay(pts[0].date, short)}</text>` : ''}<text x="${x(n)}" y="224" text-anchor="${n ? 'end' : 'middle'}">${niceDay(pts[n].date, short)}</text>`);
  const cross = el.querySelector('.cross'), spot = el.querySelector('.spot');
  hover(el, pts.map((_, i) => x(i)), i => `${niceDay(pts[i].date, short)}: ${fmt(pts[i].value)} ${unit}`, i => {
    for (const e of [cross, spot]) e.setAttribute('visibility', i === null ? 'hidden' : 'visible');
    if (i === null) return;
    cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i));
    spot.setAttribute('cx', x(i)); spot.setAttribute('cy', f.y(pts[i].value));
  });
}

function drawWeeks(el, data) {
  const max = Math.max(...data.map(d => d.count)), step = Math.max(1, Math.ceil(max / 4));
  const tickVals = Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
  if (tickVals.length < 2) tickVals.push(1);
  const f = frame(el, tickVals, 170, 'Workouts per week, last 12 weeks');
  const band = (f.W - f.m.l - f.m.r) / data.length, w = Math.min(24, band - 6), x = i => f.m.l + band * (i + .5), y0 = f.y(0);
  const label = d => niceDay(d.week, { month: 'short', day: 'numeric' });
  f.svg(data.map((d, i) => {
    if (!d.count) return '';
    const l = x(i) - w / 2, y = f.y(d.count);
    return `<path class="bar" data-i="${i}" fill="var(--accent)" d="M${l} ${y0}V${y + 4}q0-4 4-4h${w - 8}q4 0 4 4V${y0}z"/>`;
  }).join('') + `<text x="${f.m.l}" y="164">${label(data[0])}</text><text x="${f.W - f.m.r}" y="164" text-anchor="end">This week</text>`);
  hover(el, data.map((_, i) => x(i)), i => `Week of ${label(data[i])}: ${data[i].count}`, i =>
    el.querySelectorAll('.bar').forEach(b => b.setAttribute('opacity', i === null || Number(b.dataset.i) === i ? 1 : .4)));
}

function hover(el, xs, text, mark) {
  const tip = el.querySelector('.tip');
  const move = e => {
    const px = e.clientX - el.getBoundingClientRect().left;
    const i = xs.reduce((b, x, k) => (Math.abs(x - px) < Math.abs(xs[b] - px) ? k : b), 0);
    tip.textContent = text(i); tip.hidden = false;
    tip.style.left = `${Math.max(0, Math.min(el.clientWidth - tip.offsetWidth, xs[i] - tip.offsetWidth / 2))}px`;
    mark(i);
  };
  el.onpointermove = move; el.onpointerdown = move;
  el.onpointerleave = () => { tip.hidden = true; mark(null); };
}

/* ---------- History and settings ---------- */

function historyView() {
  const ws = [...state.workouts].sort(L.byDate).reverse();
  return `<div class="head"><h1>History</h1></div>` + (ws.length ? ws.map(w => `<section class="card">
      <div class="row"><h2>${niceDay(w.date)}</h2><span><button class="link" data-act="edit" data-id="${esc(w.id)}">Edit</button>
        <button class="link bad" data-act="delete" data-id="${esc(w.id)}">Delete</button></span></div>
      <table>${w.ex.map(e => `<tr><td>${esc(e.name)}</td><td>${setsText(e.name, e.sets)}</td></tr>`).join('')}</table></section>`).join('')
    : `<div class="card"><p>Finished workouts are listed here.</p></div>`);
}

function settingsSheet() {
  openSheet(`<div class="row"><h2>Settings</h2><button class="link" data-act="close">Close</button></div>
    <p class="muted">Weight unit</p>${segment('unit', [['lb', 'lb'], ['kg', 'kg']], state.unit)}
    <p class="muted section">Workouts are saved only on this phone. Keep a backup in Files or iCloud Drive${state.lastBackup ? `. Last backup: ${niceDay(state.lastBackup)}` : ''}.</p>
    <button class="btn" data-act="export">Save a backup</button>
    <button class="btn" data-act="import">Restore from a backup</button>`);
}

async function exportBackup() {
  const { unit, custom, workouts } = state;
  const name = `workouts-${today()}.json`;
  const file = new File([JSON.stringify({ app: 'workout-tracker', unit, custom, workouts }, null, 1)], name, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file] }); }
    catch (e) { if (e.name !== 'AbortError') toast('Could not open the share menu'); return; }
  } else {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
  state.lastBackup = today();
  if (save()) toast('Backup created');
  $('#sheet').close(); render();
}

function importBackup() {
  const input = Object.assign(document.createElement('input'), { type: 'file', accept: '.json,application/json' });
  input.onchange = async () => {
    try {
      const data = L.cleanBackup(JSON.parse(await input.files[0].text()));
      const ids = new Set(data.workouts.map(w => w.id)), known = new Set(allExercises().map(e => e.name));
      const before = { workouts: state.workouts, custom: state.custom };
      state.workouts = state.workouts.filter(w => !ids.has(w.id)).concat(data.workouts);
      state.custom = state.custom.concat(data.custom.filter(c => !known.has(c.name)));
      if (!save()) { Object.assign(state, before); return; }
      $('#sheet').close(); render(); toast(`Restored ${data.workouts.length} workouts`);
    } catch (e) { toast('That file is not a workout backup'); }
  };
  input.click();
}

/* ---------- Wiring ---------- */

function openSheet(html) { $('#sheet').innerHTML = html; if (!$('#sheet').open) $('#sheet').showModal(); }

function render() {
  $('#view').innerHTML = { log: logView, progress: progressView, history: historyView }[ui.tab]();
  document.querySelectorAll('#tabs button').forEach(b =>
    b.dataset.tab === ui.tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  drawCharts(); showRest();
}

function showRest() {
  const el = $('#rest'), at = state.draft && state.draft.rest;
  if (!el) return;
  const s = at ? Math.floor((Date.now() - at) / 1000) : null;
  el.textContent = s !== null && s < 3600 ? `Resting ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : '';
}
setInterval(showRest, 1000);

const changed = () => { save(); render(); };
const actions = {
  tab: d => { ui.tab = d.tab; render(); scrollTo(0, 0); },
  start: () => { startDraft(); changed(); pickSheet(); },
  repeat: d => { startDraft([...new Set(state.workouts.find(w => w.id === d.id).ex.map(e => e.name))]); changed(); scrollTo(0, 0); },
  pick: pickSheet,
  choose: d => { addExercise(d.name); $('#sheet').close(); changed(); },
  create: d => { state.custom.push({ name: d.name, kind: d.kind }); actions.choose(d); },
  'add-set': d => { state.draft.ex[d.i].sets.push(blankSet()); changed(); },
  'remove-set': d => {
    if (!confirm(`Remove set ${Number(d.j) + 1}?`)) return;
    state.draft.ex[d.i].sets.splice(d.j, 1); changed();
  },
  'remove-ex': d => {
    if (!confirm(`Remove ${state.draft.ex[d.i].name}?`)) return;
    state.draft.ex.splice(d.i, 1); changed();
  },
  tick: d => {
    const ex = state.draft.ex[d.i], s = ex.sets[d.j];
    if (!s.done) {
      const r = resolveSet(ex, Number(d.j)), kind = kindOf(ex.name);
      if (!L.validSet(kind, r)) return toast(kind === 'cardio' ? 'Enter minutes or miles first' : kind === 'body' ? 'Enter reps first' : 'Enter weight and reps first');
      for (const [f] of fieldsFor(kind)) s[f] = r[f] === null ? '' : String(r[f]);
      if (!state.draft.id) state.draft.rest = Date.now();
    }
    s.done = !s.done; changed();
  },
  finish,
  discard: () => {
    const d = state.draft;
    if (d.ex.length && !confirm(d.id ? 'Cancel your changes?' : 'Discard this workout?')) return;
    if (d.id) ui.tab = 'history';
    state.draft = null; changed();
  },
  edit: d => {
    if (state.draft && !confirm('You have a workout in progress. Discard it and edit this one?')) return;
    const w = state.workouts.find(x => x.id === d.id), str = v => (v === null || v === undefined ? '' : String(v));
    state.draft = { id: w.id, date: w.date, at: w.at, rest: null, ex: w.ex.map(e => ({ name: e.name,
      sets: e.sets.map(s => ({ w: str(L.convert(s.w, s.u, state.unit)), r: str(s.r), m: str(s.m), d: str(s.d), done: true })) })) };
    ui.tab = 'log'; changed(); scrollTo(0, 0);
  },
  delete: d => {
    const w = state.workouts.find(x => x.id === d.id);
    if (!confirm(`Delete the workout from ${niceDay(w.date)}? This can't be undone.`)) return;
    state.workouts = state.workouts.filter(x => x !== w);
    if (state.draft && state.draft.id === w.id) state.draft = null;
    changed();
  },
  set: d => {
    if (d.key !== 'unit') { ui[d.key] = d.v; return render(); }
    if (d.v === state.unit) return;
    // Numbers already typed in an open workout move to the new unit too
    if (state.draft) state.draft.ex.forEach(e => e.sets.forEach(s => { if (L.num(s.w) !== null) s.w = String(L.convert(L.num(s.w), state.unit, d.v)); }));
    state.unit = d.v; changed(); settingsSheet();
  },
  settings: settingsSheet, close: () => $('#sheet').close(), export: exportBackup, import: importBackup,
};

document.addEventListener('click', e => {
  if (e.target === $('#sheet')) return $('#sheet').close(); // tap outside the sheet
  const b = e.target.closest('[data-act]');
  if (b) actions[b.dataset.act](b.dataset);
});
document.addEventListener('input', e => {
  const { i, j, f } = e.target.dataset;
  if (!f) return;
  state.draft.ex[i].sets[j][f] = e.target.value; save();
  // Refresh the grey suggestions below without redrawing (keeps the keyboard open)
  document.querySelectorAll(`#view input[data-i="${i}"][data-f="${f}"]`).forEach(inp => {
    inp.placeholder = hint(state.draft.ex[i], Number(inp.dataset.j), f) ?? '';
  });
});
document.addEventListener('change', e => {
  if (e.target.id === 'exercise') { ui.exercise = e.target.value; render(); }
  if (e.target.id === 'date') { if (e.target.value && e.target.value <= today()) state.draft.date = e.target.value; changed(); }
});
addEventListener('resize', drawCharts);

render();
if (loadFailed) toast('Saved data could not be read. Nothing has been overwritten.');
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js');
