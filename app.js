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

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const state = { unit: 'lb', custom: [], workouts: [], plan: L.cleanPlan(null), overrides: {}, draft: null, lastBackup: null,
  planChanged: false, restAlert: 90 };
const REST_OPTIONS = [0, 60, 90, 120, 180]; // seconds; 0 = no alert
const ui = { tab: 'log', exercise: null, metric: null, range: '90', query: '', month: today().slice(0, 7), pickFor: null,
  importing: false, importText: '', importPreview: null, ssPick: [] };
let loadFailed = false;
// One-shot animations, applied by the next render() and then cleared.
const fx = { enter: false, pop: null, celebrate: false, newEx: false, month: 0 };
const buzz = p => navigator.vibrate && navigator.vibrate(p); // a small tap on phones that support it

try { Object.assign(state, JSON.parse(localStorage.getItem(KEY)) || {}); }
catch (e) { loadFailed = true; } // keep unreadable data in place instead of overwriting it
state.plan = L.cleanPlan(state.plan);
state.overrides = L.cleanOverrides(state.overrides);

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
// "3 × 10 @ 135 lb" for a planned target; empty when nothing was planned.
function targetText(name, t) {
  const n = k => L.num(t[k]), kind = kindOf(name);
  if (kind === 'cardio') return [n('m') ? `${fmt(n('m'))} min` : '', n('d') ? `${fmt(n('d'))} mi` : ''].filter(Boolean).join(', ');
  const sets = n('sets'), r = n('r'), w = n('w');
  let out = sets && r ? `${fmt(sets)} × ${fmt(r)}` : sets ? `${fmt(sets)} sets` : r ? `${fmt(r)} reps` : '';
  if (w) out += `${out ? ' ' : ''}${kind === 'body' ? '+' : '@ '}${fmt(w)} ${state.unit}`;
  return out;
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

function startDraft(names = [], label = '') {
  state.draft = { id: null, date: today(), at: Date.now(), rest: null, started: null, ended: null, label, ex: [] };
  names.forEach(n => addExercise(n));
}

// Starts a workout from what is planned on a date: its exercises, set counts and target numbers.
function startPlan(date) {
  const p = L.planFor(date, state.plan, state.overrides).day;
  startDraft([], p.label);
  for (const e of p.ex) {
    addExercise(e.name);
    const ex = state.draft.ex[state.draft.ex.length - 1], n = L.num(e.sets);
    if (n >= 1) ex.sets = Array.from({ length: Math.min(20, Math.round(n)) }, blankSet);
    const t = {};
    for (const f of ['sets', 'w', 'r', 'm', 'd']) if (L.num(e[f])) t[f] = L.num(e[f]);
    if (Object.keys(t).length) ex.target = t;
  }
}

const elapsed = d => ((d.ended || Date.now()) - d.started) / 1000;

// The workout clock stops the moment every set is ticked, and picks up again if one is unticked or added.
function syncTimer() {
  const d = state.draft;
  if (!d || d.id || !d.started) return;
  const done = L.allSetsDone(d.ex);
  if (done && !d.ended) { d.ended = Date.now(); fx.celebrate = true; buzz([30, 60, 30]); toast(`All sets done. Workout time ${L.duration(elapsed(d))}`); }
  else if (!done && d.ended) d.ended = null;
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
  if (ex.target && ex.target[field]) return ex.target[field];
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
  if (ui.importPreview) return importPreviewView();
  if (ui.importText !== null && ui.importing) return importPasteView();
  if (!state.draft) return startView();
  const d = state.draft;
  return `
    <div class="row head"><h1>${d.id ? 'Edit workout' : d.label ? esc(d.label) : 'Workout'}</h1>
      <input type="date" id="date" aria-label="Workout date" value="${d.date}" max="${today()}"></div>
    ${timerCard(d)}
    ${L.exerciseBlocks(d.ex).map(b => b.type === 'ss' ? supersetCard(b) : exerciseCard(b.items[0].ex, b.items[0].i)).join('')}
    <button class="btn" data-act="pick">+ Add exercise</button>
    <button class="btn" data-act="ss-add">Add superset</button>
    ${d.ex.length ? `<button class="btn primary" data-act="finish">${d.id ? 'Save changes' : 'Finish workout'}</button>` : ''}
    <button class="btn bad" data-act="discard">${d.id ? 'Cancel editing' : 'Discard'}</button>`;
}

function timerCard(d) {
  if (d.id) return '';
  if (!d.started) return `<div class="card"><button class="btn primary" data-act="timer-start">Start Workout</button>
    <p class="muted" style="text-align:center;margin-top:8px">Add your exercises, then tap Start Workout when you begin.</p></div>`;
  const sets = d.ex.flatMap(e => e.sets), done = sets.filter(x => x.done).length, pct = sets.length ? Math.round(done / sets.length * 100) : 0;
  return `<div class="card timer-card${d.ended ? ' finished' : ''}">
    <div class="row"><span><span class="muted">${d.ended ? 'Finished in' : '<i class="live"></i>Workout time'}</span>
      <b id="clock" class="clock${d.ended ? ' up' : ''}">${L.duration(elapsed(d))}</b></span>
      <span class="rest-box"><span id="rest"></span>${d.ended ? '' : `<button class="chip" data-act="rest-cycle" aria-label="Rest alert: ${state.restAlert ? L.duration(state.restAlert) : 'off'}. Tap to change">${state.restAlert ? `🔔 ${L.duration(state.restAlert)}` : '🔕 Off'}</button>`}</span></div>
    <div class="bar-track" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Sets done">
      <div id="bar" data-pct="${pct}" style="width:${ui.lastPct ?? pct}%"></div></div>
    <p class="muted small">${done} of ${sets.length} sets done</p></div>`;
}

function exerciseCard(ex, i) {
  const kind = kindOf(ex.name), fields = fieldsFor(kind);
  const last = L.lastSets(state.workouts, ex.name, state.draft.date, state.draft.id);
  return `<section class="card ex">
    <div class="row"><div><h2>${esc(ex.name)}</h2>
      ${ex.target ? `<p class="muted plan-line">Plan: ${targetText(ex.name, ex.target)}</p>` : ''}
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
    <button class="btn" data-act="ss-pick" data-i="${i}">Add superset</button>
  </section>`;
}

function setRow(ex, i, j, fields) {
  const s = ex.sets[j];
  return `<button class="n" data-act="remove-set" data-i="${i}" data-j="${j}" aria-label="Remove set ${j + 1}">${j + 1}</button>
    ${fields.map(([f, label]) => `<input inputmode="${f === 'r' ? 'numeric' : 'decimal'}" autocomplete="off" class="${s.done ? 'done' : ''}"
      data-i="${i}" data-j="${j}" data-f="${f}" aria-label="${esc(ex.name)} set ${j + 1} ${label}" value="${esc(s[f])}" placeholder="${hint(ex, j, f) ?? ''}">`).join('')}
    <button class="tick ${s.done ? 'done' : ''}" data-act="tick" data-i="${i}" data-j="${j}" aria-pressed="${s.done}" aria-label="${esc(ex.name)} set ${j + 1} done">✓</button>`;
}

function supersetCard(block) {
  const rounds = Math.max(...block.items.map(it => it.ex.sets.length), 0);
  const rows = [];
  for (let j = 0; j < rounds; j++) {
    for (const it of block.items) {
      if (!it.ex.sets[j]) continue;
      const kind = kindOf(it.ex.name), fields = fieldsFor(kind);
      const tag = `${block.g}${it.ex.n || ''}`;
      rows.push(`<div class="ss-name"><b>${esc(tag)}</b> ${esc(it.ex.name)}
        <button class="link bad" data-act="remove-ex" data-i="${it.i}" aria-label="Remove ${esc(it.ex.name)}">✕</button></div>
        <div class="sets ss-sets">
          <span class="h">Set</span><span class="h">${fields[0][1]}</span><span class="h">${fields[1][1]}</span><span class="h">Done</span>
          ${setRow(it.ex, it.i, j, fields)}
        </div>`);
    }
  }
  return `<section class="card ex ss">
    <div class="row"><div><h2>Superset ${esc(block.g)}</h2>
      <p class="muted">${block.items.map(it => `${esc(block.g)}${it.ex.n} ${esc(it.ex.name)}`).join(' · ')}</p></div></div>
    ${rows.join('')}
    <button class="link" data-act="add-round" data-g="${esc(block.g)}">+ Add set</button>
    <button class="btn" data-act="ss-pick" data-i="${block.items[0].i}">Add to this superset</button>
    <button class="btn" data-act="ss-split" data-g="${esc(block.g)}">Split superset</button>
  </section>`;
}

function historyTable(w) {
  return `<table>${L.exerciseBlocks(w.ex).map(b => {
    if (b.type !== 'ss') {
      const e = b.items[0].ex;
      return `<tr><td>${esc(e.name)}</td><td>${setsText(e.name, e.sets)}</td></tr>`;
    }
    return `<tr><td colspan="2" class="ss-head">Superset ${esc(b.g)}</td></tr>` +
      b.items.map(it => `<tr><td>${esc(b.g)}${it.ex.n} ${esc(it.ex.name)}</td><td>${setsText(it.ex.name, it.ex.sets)}</td></tr>`).join('');
  }).join('')}</table>`;
}

function ssPickSheet(i) {
  const ex = state.draft.ex, tag = L.cleanGroupTag(ex[i]);
  const choices = ex.map((e, k) => ({ e, k })).filter(({ e, k }) => k !== i && (!tag || !L.cleanGroupTag(e) || L.cleanGroupTag(e).g !== tag.g));
  openSheet(`<div class="row"><h2>${tag ? 'Add to this superset' : 'Add superset'}</h2>
    <button class="link" data-act="close">Close</button></div>
    <p class="muted" style="margin-bottom:8px">${tag ? 'Choose an exercise to add to' : 'Pair'} ${esc(ex[i].name)} with:</p>
    ${choices.length ? choices.map(({ e, k }) => `<button class="item" data-act="ss-join" data-i="${i}" data-k="${k}"><b>${esc(e.name)}</b></button>`).join('')
      : '<p class="muted">Add another exercise first, then tap Add superset again.</p>'}`);
}

function ssAddSheet() {
  const ex = state.draft.ex;
  if (ex.length < 2) {
    openSheet(`<div class="row"><h2>Add superset</h2><button class="link" data-act="close">Close</button></div>
      <p class="muted">Add at least two exercises, then tap Add superset and choose which ones to pair.</p>
      <button class="btn" data-act="pick">+ Add exercise</button>`);
    return;
  }
  const selected = new Set(ui.ssPick || []);
  openSheet(`<div class="row"><h2>Add superset</h2><button class="link" data-act="close">Close</button></div>
    <p class="muted" style="margin-bottom:8px">Tap two or more exercises, then tap Make superset.</p>
    ${ex.map((e, i) => `<button class="item" data-act="ss-toggle" data-i="${i}" aria-pressed="${selected.has(i)}">
      <b>${esc(e.name)}</b><span class="muted">${selected.has(i) ? 'Selected' : ''}</span></button>`).join('')}
    <button class="btn primary" data-act="ss-make" ${selected.size < 2 ? 'disabled' : ''}>Make superset</button>`);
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
  const stale = backupDue();
  const tp = todayPlan().day, planned = L.isPlanned(tp);
  return `
    <div class="row head"><h1>Workouts</h1><button class="link" data-act="settings">Settings</button></div>
    ${planned ? `<section class="card"><p class="muted">Today's plan</p><h2>${esc(tp.label || 'Workout')}</h2>
      <p class="muted">${tp.ex.length ? tp.ex.map(e => esc(e.name)).join(', ') : 'Choose your exercises at the gym'}</p>
      <button class="btn primary" data-act="plan-start" data-date="${today()}" style="margin-top:12px">Set up ${esc(tp.label || "today's workout")}</button></section>` : ''}
    <button class="btn${planned ? '' : ' primary'}" data-act="start">New workout</button>
    <button class="btn" data-act="notes">Import from Notes</button>
    ${repeats.length ? `<h2 class="section">Repeat a workout</h2>
      ${repeats.map(({ w, names }) => `<button class="card item" data-act="repeat" data-id="${esc(w.id)}">
        <span><b>${names.map(esc).join(', ')}</b><span class="muted">Last done ${niceDay(w.date)}</span></span><span class="link row">Start</span></button>`).join('')}`
      : `<p class="muted" style="margin-top:16px">Add an exercise, type your weight and reps, and tap ✓. Next time your last numbers are already filled in.</p>`}
    ${stale ? backupCard() : ''}`;
}

function importPasteView() {
  return `<div class="row head"><h1>Import from Notes</h1><button class="link" data-act="notes-cancel">Cancel</button></div>
    <p class="muted" style="margin-bottom:10px">Paste a workout from Apple Notes. You can edit it before anything is saved.</p>
    <textarea id="notes" class="notes" placeholder="Bench press 3x10 135&#10;Squat 5 sets of 5 @ 225">${esc(ui.importText)}</textarea>
    <button class="btn primary" data-act="notes-preview">Preview</button>
    <button class="btn" data-act="notes-file">Choose a text file</button>`;
}

function previewSetValue(s, field) {
  const v = s[field];
  return v === null || v === undefined ? '' : String(v);
}

function importPreviewView() {
  const p = ui.importPreview;
  const cards = L.exerciseBlocks(p.ex).map(b => {
    if (b.type !== 'ss') return `<section class="card">${previewExCard(b.items[0].ex, b.items[0].i)}</section>`;
    return `<section class="card ex ss"><h2>Superset ${esc(b.g)}</h2>
      ${b.items.map(it => previewExCard(it.ex, it.i, `${b.g}${it.ex.n}`)).join('')}</section>`;
  }).join('');
  return `<div class="row head"><h1>Preview</h1><button class="link" data-act="notes-back">Back</button></div>
    <input type="text" id="import-label" class="wide" maxlength="40" value="${esc(p.label)}" placeholder="Workout name, optional" aria-label="Workout name">
    <input type="date" id="import-date" class="wide" value="${p.date}" max="${today()}" aria-label="Workout date">
    ${p.ex.length ? cards : '<div class="card"><p>No exercises were found. Go back and edit the note.</p></div>'}
    ${p.unread.length ? `<section class="card"><h2>Could not read</h2>
      <p class="muted" style="margin:6px 0 8px">These lines were left out. Fix them in the note, or save the rest.</p>
      ${p.unread.map(u => `<p class="unread">Line ${u.line}: ${esc(u.text)}</p>`).join('')}</section>` : ''}
    <button class="btn primary" data-act="notes-save">Save to History</button>
    <button class="btn" data-act="notes-log">Log this now</button>`;
}

function previewExCard(ex, i, tag) {
  const kind = kindOf(ex.name), fields = fieldsFor(kind);
  return `<div class="preview-ex">
    <label class="muted">${tag ? esc(tag) + ' ' : ''}Exercise</label>
    <input type="text" class="wide" data-iname="${i}" maxlength="60" value="${esc(ex.name)}" aria-label="Exercise name">
    <div class="sets">
      <span class="h">Set</span><span class="h">${fields[0][1]}</span><span class="h">${fields[1][1]}</span><span class="h"></span>
      ${ex.sets.map((s, j) => `<span class="n">${j + 1}</span>
        ${fields.map(([f]) => `<input inputmode="${f === 'r' ? 'numeric' : 'decimal'}" data-pi="${i}" data-pj="${j}" data-pfld="${f}"
          value="${esc(previewSetValue(s, f))}" aria-label="Set ${j + 1}">`).join('')}
        <span></span>`).join('')}
    </div>
  </div>`;
}

function parsedPreview(text) {
  const parsed = L.parseNotes(text, allExercises(), state.unit);
  return {
    label: parsed.label, date: today(), unread: parsed.unread,
    ex: parsed.ex.map(e => ({
      name: e.name, ...(e.g ? { g: e.g, n: e.n } : {}),
      sets: (e.sets.length ? e.sets : [{ w: '', r: '', m: '', d: '', u: state.unit }]).map(s => ({
        w: previewSetValue(s, 'w'), r: previewSetValue(s, 'r'), m: previewSetValue(s, 'm'), d: previewSetValue(s, 'd'),
        u: s.u || state.unit,
      })),
    })),
  };
}

function previewExercises() {
  return L.normalizeGroups(ui.importPreview.ex.map(e => ({
    name: e.name.trim().slice(0, 60),
    ...(L.cleanGroupTag(e) || {}),
    sets: e.sets.map(s => ({ w: L.num(s.w), r: L.num(s.r), m: L.num(s.m), d: L.num(s.d), u: s.u || state.unit }))
      .filter(s => L.validSet(kindOf(e.name), s)),
  })).filter(e => e.name && e.sets.length));
}

function rememberNames(ex) {
  const known = new Set(allExercises().map(e => e.name));
  for (const e of ex) if (!known.has(e.name)) {
    state.custom.push({ name: e.name, kind: e.sets.every(s => s.w === null) ? 'body' : 'weight' });
    known.add(e.name);
  }
}

function confirmUnread() {
  const n = ui.importPreview.unread.length;
  return !n || confirm(`${n} line${n > 1 ? 's' : ''} could not be read and will be left out. Save the rest?`);
}

function finish() {
  const d = state.draft;
  // Count ticked sets, plus sets that were typed in but never ticked
  const ex = L.normalizeGroups(d.ex.map(e => ({
    name: e.name,
    ...(L.cleanGroupTag(e) || {}),
    sets: e.sets.map((s, i) => [s, resolveSet(e, i)])
      .filter(([s, r]) => (s.done || s.r !== '' || s.m !== '' || s.d !== '') && L.validSet(kindOf(e.name), r)).map(([, r]) => r),
  })).filter(e => e.sets.length));
  if (!ex.length) return toast('Log at least one set first');
  const skipped = d.ex.length - ex.length;
  if (skipped && !confirm(`${skipped} exercise${skipped > 1 ? 's have' : ' has'} no logged sets and won't be saved. Finish anyway?`)) return;
  const dur = d.id ? d.dur : d.started ? Math.round(elapsed(d)) : null;
  const workout = { id: d.id || `${Date.now()}`, date: d.date, at: d.at, ...(dur ? { dur } : {}), ...(d.label ? { label: d.label } : {}), ex };
  const before = { workouts: state.workouts, draft: d };
  state.workouts = state.workouts.filter(w => w.id !== workout.id).concat(workout);
  state.draft = null;
  if (!save()) { Object.assign(state, before); return; }
  const prs = L.records(state.workouts, workout, kindOf, state.unit);
  ui.tab = d.id ? 'history' : 'log'; fx.enter = true;
  render(); scrollTo(0, 0);
  toast(prs.length ? `Saved. New best: ${prs.join(', ')}` : 'Workout saved');
}

// forKey: a plan key (routine weekday or one-off date) to add to, or null for the open workout.
function pickSheet(forKey = null) {
  ui.pickFor = forKey;
  const used = new Map();
  state.workouts.forEach(w => w.ex.forEach(e => used.set(e.name, (used.get(e.name) || 0) + 1)));
  openSheet(`<div class="row"><h2>Add exercise</h2>
    ${forKey === null ? '<button class="link" data-act="close">Close</button>' : `<button class="link" data-act="plan-day" data-key="${forKey}">Back</button>`}</div>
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
  f.svg(`<path class="draw" pathLength="1" d="${pts.map((p, i) => `${i ? 'L' : 'M'}${x(i)} ${f.y(p.value)}`).join('')}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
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
    return `<path class="bar grow" style="animation-delay:${i * 25}ms" data-i="${i}" fill="var(--accent)" d="M${l} ${y0}V${y + 4}q0-4 4-4h${w - 8}q4 0 4 4V${y0}z"/>`;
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

/* ---------- Planner ---------- */

// A backup is due once there is something worth keeping (5 workouts or a routine) and either
// none was ever made, the last is over 30 days old, or the routine changed since.
function backupDue() {
  const hasPlan = state.plan.some(L.isPlanned) || Object.keys(state.overrides).length > 0;
  if (state.workouts.length < 5 && !hasPlan) return false;
  return !state.lastBackup || L.addDays(state.lastBackup, 30) < today() || (hasPlan && state.planChanged);
}
const backupCard = () => `<div class="card" style="margin-top:24px"><p>${state.planChanged
  ? 'Your routine has changed since your last backup. It is only saved on this phone.'
  : 'Your workouts and routine are only saved on this phone.'}</p><button class="link" data-act="export">Save a backup</button></div>`;

function planView() {
  const [y, m] = ui.month.split('-').map(Number), t = today();
  const title = new Date(y, m - 1, 1, 12).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  return `<div class="head"><h1>Planner</h1></div>
    <section class="card">
      <div class="row"><button class="link" data-act="month" data-n="-1" aria-label="Previous month">‹</button><h2>${title}</h2>
        <button class="link" data-act="month" data-n="1" aria-label="Next month">›</button></div>
      <div class="cal">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(d => `<span class="h">${d}</span>`).join('')}
        ${L.monthGrid(y, m - 1).map(s => (s ? calCell(s, t) : '<span></span>')).join('')}</div>
      <p class="muted legend"><span><i class="dot done"></i>Done</span><span><i class="dot missed"></i>Missed</span><span><i class="dot planned"></i>Planned</span></p>
      <p class="muted" style="font-size:13px;margin-top:4px">Tap a date to skip it or change it just once. <i>Italic</i> = changed for that day only.</p>
    </section>
    <h2 class="section">Weekly routine</h2>
    <p class="muted" style="margin-bottom:10px">Repeats every week. Tap a day to choose its workout.</p>
    ${DAYS.map((name, i) => { const p = state.plan[i]; return `<button class="card item" data-act="plan-day" data-key="${i}">
      <span><b>${name}${p.label ? ` · ${esc(p.label)}` : ''}</b>
        <span class="muted">${p.ex.length ? p.ex.map(e => esc(e.name)).join(', ') : p.label ? 'Exercises chosen at the gym' : 'Rest day'}</span></span>
      <span class="link row">Edit</span></button>`; }).join('')}
    ${backupDue() ? backupCard() : ''}`;
}

// A plan key is a weekday ("0" = Monday) for the weekly routine, or a date for that day only.
const isDate = key => String(key).length === 10;
const planDay = key => (isDate(key) ? state.overrides[key] : state.plan[key]);
const keyName = key => (isDate(key) ? `${niceDay(key, { weekday: 'long', month: 'short', day: 'numeric' })} only` : DAYS[key]);
const copyDay = day => ({ label: day ? day.label : '', ex: day ? day.ex.map(e => ({ ...e })) : [] });
const todayPlan = () => L.planFor(today(), state.plan, state.overrides);

function calCell(s, t) {
  const st = L.dayStatus(s, t, state.plan, state.workouts, state.overrides), p = L.planFor(s, state.plan, state.overrides);
  const ws = state.workouts.filter(w => w.date === s);
  const label = st === 'done' ? ((ws.find(w => w.label) || {}).label || ws[0].ex[0].name)
    : st === 'skipped' ? 'Skipped' : st === 'rest' ? '' : p.day.label || 'Workout';
  const word = { done: 'done', missed: 'missed', planned: 'planned', rest: 'rest day', skipped: 'skipped' }[st];
  return `<button class="day ${st}${p.once ? ' once' : ''}${s === t ? ' today' : ''}" data-act="cal-day" data-date="${s}"
    aria-label="${niceDay(s)}, ${word}${p.once && !p.skip ? ' (this day only)' : ''}${label && st !== 'skipped' ? `: ${esc(label)}` : ''}">
    <span class="num">${Number(s.slice(8))}</span><span class="lbl">${esc(label)}</span></button>`;
}

function planCard(day, heading) {
  return `<div class="card inset"><p class="muted">${heading}</p><h2>${esc(day.label || 'Workout')}</h2>
    ${day.ex.length ? `<table>${day.ex.map(e => `<tr><td>${esc(e.name)}</td><td>${targetText(e.name, e) || '<span class="muted">Decide on the day</span>'}</td></tr>`).join('')}</table>`
      : '<p class="muted">Exercises chosen at the gym</p>'}</div>`;
}

function calDaySheet(s) {
  const dow = L.weekday(s), routine = state.plan[dow], p = L.planFor(s, state.plan, state.overrides);
  const ws = state.workouts.filter(w => w.date === s), usual = L.isPlanned(routine) ? esc(routine.label || 'a workout') : 'a rest day';
  let plan;
  if (p.skip) plan = `<div class="card inset"><p class="muted">Skipped this day only</p><p>Usually ${usual} (every ${DAYS[dow]}).</p></div>
    <button class="btn" data-act="once-reset" data-date="${s}">Undo skip</button>`;
  else if (p.once) plan = (L.isPlanned(p.day) ? planCard(p.day, 'Changed for this day only') : `<p class="muted section">Rest day, this day only.</p>`) +
    `<button class="btn" data-act="plan-day" data-key="${s}">Edit this day</button>
    <button class="btn" data-act="once-reset" data-date="${s}">Back to the usual (${usual})</button>`;
  else plan = (L.isPlanned(p.day) ? planCard(p.day, `Planned · every ${DAYS[dow]}`) +
      `<button class="btn" data-act="once-skip" data-date="${s}">Skip this day only</button>
      <button class="btn" data-act="once-edit" data-date="${s}">Change this day only</button>`
    : `<p class="muted section">${DAYS[dow]} is a rest day in your routine.</p>
      <button class="btn" data-act="once-edit" data-date="${s}">Plan a workout for this day only</button>`) +
    `<button class="btn" data-act="plan-day" data-key="${dow}">Edit the ${DAYS[dow]} routine</button>`;
  openSheet(`<div class="row"><h2>${niceDay(s, { weekday: 'long', month: 'long', day: 'numeric' })}</h2><button class="link" data-act="close">Close</button></div>
    ${ws.map(w => `<div class="card inset"><p class="muted good">Logged${w.dur ? ` · ⏱ ${L.duration(w.dur)}` : ''}</p><h2>${esc(w.label || 'Workout')}</h2>
      ${historyTable(w)}</div>`).join('')}
    ${s === today() && L.isPlanned(p.day) && !state.draft && !ws.length ? `<button class="btn primary" data-act="plan-start" data-date="${s}" style="margin-bottom:10px">Set up this workout</button>` : ''}
    ${plan}`);
}

function planDaySheet(key) {
  const p = planDay(key), once = isDate(key);
  openSheet(`<div class="row"><h2>${keyName(key)}</h2><button class="link" data-act="${once ? 'cal-day' : 'close'}" data-date="${once ? key : ''}">Done</button></div>
    ${once ? '<p class="muted" style="margin-bottom:8px">This changes this date only. Your weekly routine stays the same.</p>' : ''}
    <input type="text" id="plan-label" data-key="${key}" class="wide" maxlength="40" value="${esc(p.label)}"
      placeholder="Name it, e.g. Legs, Back, Cardio" aria-label="${keyName(key)} workout name">
    ${p.ex.length ? '<p class="muted" style="margin-bottom:8px">Targets are optional. Leave them blank to decide at the gym.</p>'
      : '<p class="muted" style="margin-bottom:12px">Add exercises now, or just name the day and pick them at the gym.</p>'}
    ${p.ex.map((e, k) => planExRow(key, e, k)).join('')}
    <button class="btn" data-act="plan-pick" data-key="${key}">+ Add exercise</button>
    ${once ? `<button class="btn bad" data-act="once-reset" data-date="${key}">Back to the usual routine</button>`
      : L.isPlanned(p) ? `<button class="btn bad" data-act="plan-clear" data-key="${key}">Make it a rest day</button>` : ''}`);
}

function planExRow(key, e, k) {
  const kind = kindOf(e.name);
  const boxes = kind === 'cardio' ? [['m', 'minutes'], ['d', 'miles']]
    : [['sets', 'sets'], ['r', 'reps'], ['w', kind === 'body' ? `+${state.unit}` : state.unit]];
  return `<div class="card inset"><div class="row"><b>${esc(e.name)}</b>
      <button class="link bad" data-act="plan-remove" data-key="${key}" data-k="${k}" aria-label="Remove ${esc(e.name)}">✕</button></div>
    <div class="pfs" style="grid-template-columns:repeat(${boxes.length},1fr)">${boxes.map(([f, label]) => `<label class="pf"><span>${label}</span>
      <input inputmode="${f === 'w' || kind === 'cardio' ? 'decimal' : 'numeric'}" autocomplete="off" data-key="${key}" data-k="${k}" data-pf="${f}"
        value="${esc(e[f])}" placeholder="–" aria-label="${esc(e.name)} ${label}"></label>`).join('')}</div></div>`;
}

/* ---------- History and settings ---------- */

const workoutMeta = w => (w.label || w.dur ? `<p class="muted">${[w.label && esc(w.label), w.dur && `⏱ ${L.duration(w.dur)}`].filter(Boolean).join(' · ')}</p>` : '');

function historyView() {
  const ws = [...state.workouts].sort(L.byDate).reverse();
  return `<div class="head"><h1>History</h1></div>` + (ws.length ? ws.map(w => `<section class="card">
      <div class="row"><div><h2>${niceDay(w.date)}</h2>${workoutMeta(w)}</div><span><button class="link" data-act="edit" data-id="${esc(w.id)}">Edit</button>
        <button class="link bad" data-act="delete" data-id="${esc(w.id)}">Delete</button></span></div>
      ${historyTable(w)}</section>`).join('')
    : `<div class="card"><p>Finished workouts are listed here.</p></div>`);
}

function settingsSheet() {
  openSheet(`<div class="row"><h2>Settings</h2><button class="link" data-act="close">Close</button></div>
    <p class="muted">Weight unit</p>${segment('unit', [['lb', 'lb'], ['kg', 'kg']], state.unit)}
    <p class="muted section">Rest alert: a sound and buzz when your rest between sets is up</p>
    ${segment('restAlert', REST_OPTIONS.map(v => [String(v), v ? L.duration(v) : 'Off']), String(state.restAlert))}
    <p class="muted section">Workouts are saved only on this phone. Keep a backup in Files or iCloud Drive${state.lastBackup ? `. Last backup: ${niceDay(state.lastBackup)}` : ''}.</p>
    <button class="btn" data-act="export">Save a backup</button>
    <button class="btn" data-act="import">Restore from a backup</button>`);
}

async function exportBackup() {
  const { unit, custom, workouts, plan, overrides } = state;
  const name = `workouts-${today()}.json`;
  const file = new File([JSON.stringify({ app: 'workout-tracker', unit, custom, workouts, plan, overrides }, null, 1)], name, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file] }); }
    catch (e) { if (e.name !== 'AbortError') toast('Could not open the share menu'); return; }
  } else {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
  state.lastBackup = today(); state.planChanged = false;
  if (save()) toast('Backup created');
  closeSheet(); render();
}

function importBackup() {
  const input = Object.assign(document.createElement('input'), { type: 'file', accept: '.json,application/json' });
  input.onchange = async () => {
    try {
      const data = L.cleanBackup(JSON.parse(await input.files[0].text()));
      const ids = new Set(data.workouts.map(w => w.id)), known = new Set(allExercises().map(e => e.name));
      const before = { workouts: state.workouts, custom: state.custom, plan: state.plan, overrides: state.overrides };
      const toUnit = day => { (day.ex || []).forEach(e => { if (e.w) e.w = String(L.convert(Number(e.w), data.unit, state.unit)); }); return day; };
      // One-off changes from the backup fill only dates that have none here
      state.overrides = { ...Object.fromEntries(Object.entries(data.overrides).map(([k, v]) => [k, toUnit(v)])), ...state.overrides };
      state.workouts = state.workouts.filter(w => !ids.has(w.id)).concat(data.workouts);
      state.custom = state.custom.concat(data.custom.filter(c => !known.has(c.name)));
      // Routine days from the backup fill only days that are empty here
      if (data.plan) state.plan = state.plan.map((p, i) => {
        if (L.isPlanned(p) || !L.isPlanned(data.plan[i])) return p;
        return toUnit(data.plan[i]);
      });
      if (!save()) { Object.assign(state, before); return; }
      closeSheet(); render(); toast(`Restored ${data.workouts.length} workouts`);
    } catch (e) { toast('That file is not a workout backup'); }
  };
  input.click();
}

/* ---------- Wiring ---------- */

let sheetTimer;
function openSheet(html) {
  const sh = $('#sheet');
  clearTimeout(sheetTimer); sh.classList.remove('closing');
  sh.innerHTML = html; if (!sh.open) sh.showModal();
}
// Slides the sheet down, then closes it.
function closeSheet() {
  const sh = $('#sheet');
  if (!sh.open) return;
  sh.classList.add('closing'); clearTimeout(sheetTimer);
  sheetTimer = setTimeout(() => { sh.classList.remove('closing'); sh.close(); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 190);
}

function render() {
  $('#view').innerHTML = { log: logView, plan: planView, progress: progressView, history: historyView }[ui.tab]();
  document.querySelectorAll('#tabs button').forEach(b =>
    b.dataset.tab === ui.tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  drawCharts(); showClocks(); applyFx(); syncWakeLock();
}

function applyFx() {
  const v = $('#view');
  if (fx.enter) { v.classList.remove('enter'); void v.offsetWidth; v.classList.add('enter'); setTimeout(() => v.classList.remove('enter'), 800); }
  if (fx.pop) { const t = v.querySelector(`.tick[data-i="${fx.pop[0]}"][data-j="${fx.pop[1]}"]`); if (t) t.classList.add('pop'); }
  if (fx.newEx) { const c = v.querySelectorAll('section.ex'); if (c.length) c[c.length - 1].classList.add('rise'); }
  if (fx.month) { const c = v.querySelector('.cal'); if (c) c.classList.add(fx.month > 0 ? 'from-right' : 'from-left'); }
  const card = v.querySelector('.timer-card');
  if (fx.celebrate && card) {
    card.classList.add('celebrate');
    const colors = ['var(--accent)', 'var(--good)', 'var(--bad)', '#f2b400'];
    card.insertAdjacentHTML('beforeend', Array.from({ length: 18 }, (_, i) => {
      const a = (i / 18) * Math.PI * 2, r = 70 + Math.random() * 60;
      return `<span class="confetti" style="--x:${Math.cos(a) * r}px;--y:${Math.sin(a) * r - 30}px;--r:${Math.random() * 540}deg;background:${colors[i % 4]}"></span>`;
    }).join(''));
  }
  // Grow the progress bar from where it was
  const bar = $('#bar');
  if (bar) { const to = bar.dataset.pct; requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.width = `${to}%`; })); ui.lastPct = to; }
  else ui.lastPct = undefined;
  Object.assign(fx, { enter: false, pop: null, celebrate: false, newEx: false, month: 0 });
}

function showClocks() {
  const d = state.draft, clock = $('#clock'), rest = $('#rest');
  if (clock && d && d.started && !d.ended) clock.textContent = L.duration(elapsed(d));
  const s = d && d.rest && !d.ended ? Math.floor((Date.now() - d.rest) / 1000) : null;
  // Rest alert: once per rest, the first time the clock passes the target
  if (s !== null && state.restAlert && s >= state.restAlert && d.restAlerted !== d.rest) {
    d.restAlerted = d.rest; save();
    if (s < state.restAlert + 60) restAlarm(); // skip the noise if the app was away for a long time
  }
  if (!rest) return;
  const r = s !== null && s < 3600 ? L.restText(s, state.restAlert) : null;
  rest.textContent = r ? r.text : '';
  rest.className = r && r.over ? 'rest-over' : 'muted';
}

/* ---------- Rest alarm and keeping the screen on ---------- */

let audio;
// Phones only play sound after a tap, so the audio is switched on during one (ticking a set).
function unlockAudio() {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
  } catch (e) { audio = null; }
}
function restAlarm() {
  buzz([200, 100, 200, 100, 200]);
  toast('Rest is up. Time for your next set');
  if (!audio) return;
  const t0 = audio.currentTime;
  [0, 0.22, 0.44].forEach((t, i) => {
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = 'sine'; o.frequency.value = i === 2 ? 1175 : 880;
    g.gain.setValueAtTime(0.0001, t0 + t);
    g.gain.exponentialRampToValueAtTime(0.35, t0 + t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + t + 0.18);
    o.connect(g).connect(audio.destination); o.start(t0 + t); o.stop(t0 + t + 0.2);
  });
}

// Keeps the screen awake while the workout clock runs, so the rest alert can go off.
let wakeLock = null, wakePending = false;
async function syncWakeLock() {
  const d = state.draft, want = !!(d && d.started && !d.ended && document.visibilityState === 'visible');
  if (!navigator.wakeLock || wakePending) return;
  if (want && !wakeLock) {
    wakePending = true;
    try { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); }
    catch (e) { /* not allowed right now, e.g. battery saver */ }
    wakePending = false;
  } else if (!want && wakeLock) { wakeLock.release(); wakeLock = null; }
}
document.addEventListener('visibilitychange', () => { showClocks(); syncWakeLock(); });
setInterval(showClocks, 1000);

const changed = () => { syncTimer(); save(); render(); };
// Saves a plan change and redraws the calendar behind the open sheet.
const savedPlan = key => { state.planChanged = true; save(); if (ui.tab === 'plan') render(); planDaySheet(key); };
const savedDay = date => { state.planChanged = true; save(); if (ui.tab === 'plan') render(); calDaySheet(date); };
// Remember when an empty routine day first gets a plan, so earlier weeks don't show as missed.
const markSince = key => { if (!isDate(key) && !L.isPlanned(state.plan[key])) state.plan[key].since = today(); };
const actions = {
  tab: d => { if (ui.tab !== d.tab) fx.enter = true; ui.tab = d.tab; ui.importing = false; ui.importPreview = null; render(); scrollTo(0, 0); },
  notes: () => {
    if (state.draft && !confirm('You have a workout in progress. Importing will leave it open until you finish or discard it. Continue?')) return;
    ui.importing = true; ui.importPreview = null; ui.importText = ui.importText || '';
    render(); scrollTo(0, 0);
  },
  'notes-cancel': () => { ui.importing = false; ui.importPreview = null; render(); },
  'notes-preview': () => {
    const text = ($('#notes') && $('#notes').value) || ui.importText;
    ui.importText = text;
    if (!text.trim()) return toast('Paste a workout first');
    ui.importPreview = parsedPreview(text);
    render(); scrollTo(0, 0);
  },
  'notes-back': () => { ui.importPreview = null; ui.importing = true; render(); },
  'notes-file': () => {
    const input = Object.assign(document.createElement('input'), { type: 'file', accept: '.txt,text/plain' });
    input.onchange = async () => {
      try {
        ui.importText = await input.files[0].text();
        ui.importPreview = parsedPreview(ui.importText);
        render(); scrollTo(0, 0);
      } catch (e) { toast('Could not read that file'); }
    };
    input.click();
  },
  'notes-save': () => {
    const p = ui.importPreview;
    if (!confirmUnread()) return;
    const ex = previewExercises();
    if (!ex.length) return toast('Add at least one set before saving');
    if (state.draft && !confirm('You have a workout in progress. Save this import to History and keep logging?')) return;
    rememberNames(ex);
    const workout = { id: `${Date.now()}`, date: p.date, at: Date.now(), ...(p.label ? { label: p.label.slice(0, 40) } : {}), ex };
    const before = state.workouts;
    state.workouts = state.workouts.concat(workout);
    if (!save()) { state.workouts = before; return; }
    ui.importing = false; ui.importPreview = null; ui.importText = '';
    ui.tab = 'history'; fx.enter = true; render(); scrollTo(0, 0);
    toast('Workout saved');
  },
  'notes-log': () => {
    const p = ui.importPreview;
    if (!confirmUnread()) return;
    if (state.draft && !confirm('You have a workout in progress. Discard it and log this one?')) return;
    const ex = previewExercises();
    if (!ex.length && !p.ex.length) return toast('Add at least one exercise first');
    rememberNames(p.ex.filter(e => e.name.trim()));
    startDraft([], p.label);
    state.draft.date = p.date;
    state.draft.ex = p.ex.filter(e => e.name.trim()).map(e => ({
      name: e.name.trim().slice(0, 60),
      ...(L.cleanGroupTag(e) || {}),
      sets: (e.sets.length ? e.sets : [blankSet()]).map(s => ({
        w: previewSetValue(s, 'w'), r: previewSetValue(s, 'r'), m: previewSetValue(s, 'm'), d: previewSetValue(s, 'd'), done: false,
      })),
    }));
    state.draft.ex = L.normalizeGroups(state.draft.ex);
    ui.importing = false; ui.importPreview = null; ui.importText = '';
    changed(); scrollTo(0, 0);
  },
  start: () => { startDraft(); fx.enter = true; changed(); pickSheet(); },
  'rest-cycle': () => {
    state.restAlert = REST_OPTIONS[(REST_OPTIONS.indexOf(state.restAlert) + 1) % REST_OPTIONS.length];
    toast(state.restAlert ? `Rest alert after ${L.duration(state.restAlert)}` : 'Rest alert off'); save(); render();
  },
  'timer-start': () => { unlockAudio(); state.draft.started = Date.now(); buzz(20); changed(); },
  'plan-start': d => {
    if (state.draft && !confirm('You have a workout in progress. Discard it and start this one?')) return;
    startPlan(d.date); ui.tab = 'log'; fx.enter = true;
    closeSheet(); changed(); scrollTo(0, 0);
    if (!state.draft.ex.length) pickSheet();
  },
  month: d => {
    const [y, m] = ui.month.split('-').map(Number), dt = new Date(y, m - 1 + Number(d.n), 1, 12);
    ui.month = L.dayString(dt).slice(0, 7); fx.month = Number(d.n); render();
  },
  'cal-day': d => calDaySheet(d.date),
  'plan-day': d => planDaySheet(d.key),
  'plan-pick': d => pickSheet(d.key),
  'plan-remove': d => { planDay(d.key).ex.splice(d.k, 1); savedPlan(d.key); },
  'plan-clear': d => {
    if (!confirm(`Clear ${DAYS[d.key]} and make it a rest day?`)) return;
    state.plan[d.key] = { label: '', ex: [] }; savedPlan(d.key);
  },
  // One-off changes: the weekly routine is left alone
  'once-skip': d => { state.overrides[d.date] = { skip: true }; savedDay(d.date); },
  'once-edit': d => { state.overrides[d.date] = copyDay(L.planFor(d.date, state.plan, state.overrides).day); savedPlan(d.date); },
  'once-reset': d => { delete state.overrides[d.date]; savedDay(d.date); },
  repeat: d => {
    const w = state.workouts.find(x => x.id === d.id);
    startDraft();
    for (const e of w.ex) {
      addExercise(e.name);
      const tag = L.cleanGroupTag(e), added = state.draft.ex[state.draft.ex.length - 1];
      if (tag) { added.g = tag.g; added.n = tag.n; }
    }
    state.draft.ex = L.normalizeGroups(state.draft.ex);
    changed(); scrollTo(0, 0);
  },
  pick: () => { closeSheet(); pickSheet(); },
  choose: d => {
    if (ui.pickFor !== null) {
      markSince(ui.pickFor);
      planDay(ui.pickFor).ex.push({ name: d.name, sets: '', w: '', r: '', m: '', d: '' });
      return savedPlan(ui.pickFor);
    }
    addExercise(d.name); fx.newEx = true; closeSheet(); changed();
  },
  create: d => { state.custom.push({ name: d.name, kind: d.kind }); actions.choose(d); },
  'add-set': d => { state.draft.ex[d.i].sets.push(blankSet()); changed(); },
  'add-round': d => {
    state.draft.ex.forEach(e => { const tag = L.cleanGroupTag(e); if (tag && tag.g === d.g) e.sets.push(blankSet()); });
    changed();
  },
  'ss-add': () => { ui.ssPick = []; ssAddSheet(); },
  'ss-pick': d => ssPickSheet(Number(d.i)),
  'ss-toggle': d => {
    const i = Number(d.i), set = new Set(ui.ssPick || []);
    if (set.has(i)) set.delete(i); else set.add(i);
    ui.ssPick = [...set];
    ssAddSheet();
  },
  'ss-make': () => {
    if ((ui.ssPick || []).length < 2) return toast('Choose at least two exercises');
    state.draft.ex = L.groupExercises(state.draft.ex, ui.ssPick);
    ui.ssPick = [];
    closeSheet(); changed();
  },
  'ss-join': d => {
    state.draft.ex = L.groupExercises(state.draft.ex, [Number(d.i), Number(d.k)]);
    closeSheet(); changed();
  },
  'ss-split': d => { state.draft.ex = L.ungroupExercises(state.draft.ex, d.g); changed(); },
  'remove-set': d => {
    if (!confirm(`Remove set ${Number(d.j) + 1}?`)) return;
    state.draft.ex[d.i].sets.splice(d.j, 1); changed();
  },
  'remove-ex': d => {
    if (!confirm(`Remove ${state.draft.ex[d.i].name}?`)) return;
    state.draft.ex.splice(d.i, 1);
    state.draft.ex = L.normalizeGroups(state.draft.ex);
    changed();
  },
  tick: d => {
    const ex = state.draft.ex[d.i], s = ex.sets[d.j];
    if (!s.done) {
      const r = resolveSet(ex, Number(d.j)), kind = kindOf(ex.name);
      if (!L.validSet(kind, r)) return toast(kind === 'cardio' ? 'Enter minutes or miles first' : kind === 'body' ? 'Enter reps first' : 'Enter weight and reps first');
      for (const [f] of fieldsFor(kind)) s[f] = r[f] === null ? '' : String(r[f]);
      if (!state.draft.id) { state.draft.rest = Date.now(); state.draft.started = state.draft.started || Date.now(); }
      fx.pop = [d.i, d.j]; buzz(12); unlockAudio();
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
    state.draft = { id: w.id, date: w.date, at: w.at, rest: null, dur: w.dur, label: w.label || '', ex: w.ex.map(e => ({ name: e.name,
      ...(L.cleanGroupTag(e) || {}),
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
    if (d.key === 'restAlert') { state.restAlert = Number(d.v); save(); render(); return settingsSheet(); }
    if (d.key !== 'unit') { ui[d.key] = d.v; return render(); }
    if (d.v === state.unit) return;
    // Numbers already typed in an open workout move to the new unit too
    if (state.draft) state.draft.ex.forEach(e => {
      e.sets.forEach(s => { if (L.num(s.w) !== null) s.w = String(L.convert(L.num(s.w), state.unit, d.v)); });
      if (e.target && e.target.w) e.target.w = L.convert(e.target.w, state.unit, d.v);
    });
    [...state.plan, ...Object.values(state.overrides)].forEach(p => (p.ex || []).forEach(e => { if (L.num(e.w)) e.w = String(L.convert(L.num(e.w), state.unit, d.v)); }));
    state.unit = d.v; changed(); settingsSheet();
  },
  settings: settingsSheet, close: () => closeSheet(), export: exportBackup, import: importBackup,
};

document.addEventListener('click', e => {
  if (e.target === $('#sheet')) return closeSheet(); // tap outside the sheet
  const b = e.target.closest('[data-act]');
  if (b) actions[b.dataset.act](b.dataset);
});
document.addEventListener('input', e => {
  const { i, j, f, key, k, pf, pi, pj, pfld, iname } = e.target.dataset;
  if (e.target.id === 'notes') { ui.importText = e.target.value; return; }
  if (e.target.id === 'import-label' && ui.importPreview) { ui.importPreview.label = e.target.value; return; }
  if (iname !== undefined && ui.importPreview) { ui.importPreview.ex[iname].name = e.target.value; return; }
  if (pfld && ui.importPreview) { ui.importPreview.ex[pi].sets[pj][pfld] = e.target.value; return; }
  if (e.target.id === 'plan-label') { markSince(key); planDay(key).label = e.target.value; state.planChanged = true; return save(); }
  if (pf) { planDay(key).ex[k][pf] = e.target.value; state.planChanged = true; return save(); }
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
  if (e.target.id === 'import-date' && ui.importPreview && e.target.value && e.target.value <= today()) ui.importPreview.date = e.target.value;
});
addEventListener('resize', drawCharts);
let swipeX = null;
document.addEventListener('touchstart', e => { swipeX = e.target.closest('.cal') ? e.touches[0].clientX : null; }, { passive: true });
document.addEventListener('touchend', e => {
  if (swipeX === null) return;
  const dx = e.changedTouches[0].clientX - swipeX; swipeX = null;
  if (Math.abs(dx) > 50) actions.month({ n: dx < 0 ? 1 : -1 });
});
$('#sheet').addEventListener('close', () => { if (ui.tab === 'plan') render(); }); // show routine edits

render();
if (loadFailed) toast('Saved data could not be read. Nothing has been overwritten.');
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').then(reg => reg.update()).catch(() => {});
}
