// Owned by slice: plan
import { lazy, Suspense, useState } from 'react';
import { dayStatus, isPlanned, monthGrid, planFor, weekday } from '../../lib/logic.js';
import { DAYS, niceDay, today, fieldsFor, targetText } from '../../lib/format.js';
import { BottomSheet } from '../../components/BottomSheet.jsx';
import { ExercisePickerSheet } from '../workout/ExercisePickerSheet.jsx';
import { TemplatesSection } from '../templates/TemplatesSection.jsx';
import { ScreenshotPlanView } from '../screenshot-plan/ScreenshotPlanView.jsx';
import { NotesImportView } from '../notes-import/NotesImportView.jsx';
import { useWorkoutStore } from '../../store/useWorkoutStore.jsx';
import './plan.css';

const SharePlanSheet = lazy(() => import('../share-plan/SharePlanSheet.jsx').then(m => ({ default: m.SharePlanSheet })));

const copyDay = day => ({ label: day ? day.label : '', ex: day ? day.ex.map(e => ({ ...e })) : [] });
const isDate = key => String(key).length === 10;

export function PlanScreen({ onOpenLog }) {
  const store = useWorkoutStore();
  const { state, kindOf, savePlanDay, saveOverride, saveNamedPlan, deleteNamedPlan, startPlan, toast } = store;
  const [seg, setSeg] = useState('templates');
  const [importing, setImporting] = useState(null);
  const [month, setMonth] = useState(today().slice(0, 7));
  const [calDate, setCalDate] = useState(null);
  const [editKey, setEditKey] = useState(null);
  const [pick, setPick] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  if (importing === 'screenshot') return <ScreenshotPlanView onBack={() => setImporting(null)} />;
  if (importing === 'notes') return <NotesImportView onBack={() => setImporting(null)} />;

  const t = today();
  const [y, m] = month.split('-').map(Number);
  const title = new Date(y, m - 1, 1, 12).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const dayOf = key => (isDate(key) ? state.overrides[key] : state.plan[Number(key)]);

  const writeDay = (key, day) => {
    if (isDate(key)) saveOverride(key, day);
    else savePlanDay(Number(key), day);
  };

  const openEdit = key => {
    const existing = dayOf(key);
    if (isDate(key) && (!existing || existing.skip)) {
      saveOverride(key, copyDay(planFor(key, state.plan, state.overrides).day));
    } else if (!isDate(key) && !existing) {
      savePlanDay(Number(key), { label: '', ex: [] });
    }
    setCalDate(null);
    setEditKey(String(key));
  };

  const editing = editKey == null ? null : dayOf(editKey);
  const editDay = editing && !editing.skip ? editing : { label: '', ex: [] };

  const patchEdit = patch => {
    if (editKey == null) return;
    const prev = editDay;
    const next = { ...prev, ...patch };
    if (!isDate(editKey) && !isPlanned(prev) && isPlanned(next) && !next.since) next.since = t;
    writeDay(editKey, next);
  };

  const shiftMonth = n => {
    const dt = new Date(y, m - 1 + n, 1, 12);
    setMonth(dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0'));
  };

  const useNamed = p => {
    if (!window.confirm('Replace your weekly routine with "' + p.name + '"?')) return;
    p.days.forEach((d, i) => savePlanDay(i, { ...d, since: t }));
    toast('Weekly routine updated');
  };

  const cal = calDate;
  const dow = cal ? weekday(cal) : 0;
  const resolved = cal ? planFor(cal, state.plan, state.overrides) : null;
  const logged = cal ? state.workouts.filter(w => w.date === cal) : [];

  return (
    <>
      <div className="row head">
        <h1>Plan</h1>
        <span className="head-right"><button type="button" className="link" onClick={() => setShareOpen(true)}>Share plan</button><button type="button" className="link" onClick={() => setImporting('screenshot')}>Import</button></span>
      </div>
      <div className="seg" style={{ marginBottom: 12 }}>
        <button type="button" aria-pressed={seg === 'templates'} onClick={() => setSeg('templates')}>Templates</button>
        <button type="button" aria-pressed={seg === 'week'} onClick={() => setSeg('week')}>Week</button>
      </div>

      {seg === 'templates' && (
        <>
          <div className="row" style={{ marginBottom: 8 }}>
            <button type="button" className="btn" onClick={() => setImporting('screenshot')}>Upload screenshot(s)</button>
          </div>
          <button type="button" className="btn" onClick={() => setImporting('notes')}>Paste text</button>
          <TemplatesSection onOpenLog={onOpenLog} />
          {(state.plans || []).length > 0 && (
            <>
              <p className="section">Saved plans</p>
              {state.plans.map(p => (
                <div className="card" key={p.id}>
                  <b>{p.name}</b>
                  <p className="muted small">{p.days.filter(isPlanned).map(d => d.label || 'Workout').join(' · ')}</p>
                  <button type="button" className="btn" onClick={() => useNamed(p)}>Use as weekly routine</button>
                  <button type="button" className="btn bad" onClick={() => { if (window.confirm('Delete ' + p.name + '?')) deleteNamedPlan(p.id); }}>Delete</button>
                </div>
              ))}
            </>
          )}
        </>
      )}

      {seg === 'week' && (
        <>
          <section className="card">
            <div className="row">
              <button type="button" className="link" aria-label="Previous month" onClick={() => shiftMonth(-1)}>‹</button>
              <h2>{title}</h2>
              <button type="button" className="link" aria-label="Next month" onClick={() => shiftMonth(1)}>›</button>
            </div>
            <div className="cal">
              {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <span className="h" key={i}>{d}</span>)}
              {monthGrid(y, m - 1).map((s, i) => {
                if (!s) return <span key={i} />;
                const st = dayStatus(s, t, state.plan, state.workouts, state.overrides);
                const p = planFor(s, state.plan, state.overrides);
                const ws = state.workouts.filter(w => w.date === s);
                const label = st === 'done' ? ((ws.find(w => w.label) || {}).label || (ws[0] && ws[0].ex[0] && ws[0].ex[0].name) || '')
                  : st === 'skipped' ? 'Skipped' : st === 'rest' ? '' : (p.day && p.day.label) || 'Workout';
                return (
                  <button type="button" key={s} className={'day ' + st + (p.once ? ' once' : '') + (s === t ? ' today' : '')}
                    onClick={() => setCalDate(s)} aria-label={niceDay(s) + ', ' + st}>
                    <span className="num">{Number(s.slice(8))}</span>
                    <span className="lbl">{label}</span>
                  </button>
                );
              })}
            </div>
            <p className="muted legend"><span><i className="dot done" />Done</span><span><i className="dot missed" />Missed</span><span><i className="dot planned" />Planned</span></p>
            <p className="muted small">Tap a date to skip it or change it just once.</p>
          </section>

          <h2 className="section">Weekly routine</h2>
          <p className="muted" style={{ marginBottom: 10 }}>Repeats every week. Tap a day to choose its workout.</p>
          {DAYS.map((name, i) => {
            const p = state.plan[i] || { label: '', ex: [] };
            return (
              <button type="button" className="card item" key={name} onClick={() => openEdit(String(i))}>
                <span>
                  <b>{name}{p.label ? ' · ' + p.label : ''}</b>
                  <span className="muted">{p.ex.length ? p.ex.map(e => e.name).join(', ') : p.label ? 'Exercises chosen at the gym' : 'Rest day'}</span>
                </span>
                <span className="link">Edit</span>
              </button>
            );
          })}
        </>
      )}

      <BottomSheet open={!!cal} title={cal ? niceDay(cal, { weekday: 'long', month: 'long', day: 'numeric' }) : ''} onClose={() => setCalDate(null)}>
        {cal && resolved && (
          <>
            {logged.map(w => (
              <div className="card inset" key={w.id}>
                <p className="muted good">Logged</p>
                <h2>{w.label || 'Workout'}</h2>
              </div>
            ))}
            {cal === t && isPlanned(resolved.day) && !state.draft && !logged.length && (
              <button type="button" className="btn primary" onClick={() => { startPlan(cal); setCalDate(null); onOpenLog?.(); }}>Start this workout</button>
            )}
            {resolved.skip ? (
              <>
                <p className="muted">Skipped this day only.</p>
                <button type="button" className="btn" onClick={() => { saveOverride(cal, null); setCalDate(null); }}>Undo skip</button>
              </>
            ) : resolved.once ? (
              <>
                <p className="muted">{isPlanned(resolved.day) ? 'Changed for this day only' : 'Rest day, this day only.'}</p>
                <button type="button" className="btn" onClick={() => openEdit(cal)}>Edit this day</button>
                <button type="button" className="btn" onClick={() => { saveOverride(cal, null); setCalDate(null); }}>Back to the usual</button>
              </>
            ) : (
              <>
                <p className="muted">{isPlanned(resolved.day) ? 'Planned · every ' + DAYS[dow] : DAYS[dow] + ' is a rest day in your routine.'}</p>
                {isPlanned(resolved.day) && <button type="button" className="btn" onClick={() => { saveOverride(cal, { skip: true }); setCalDate(null); }}>Skip this day only</button>}
                <button type="button" className="btn" onClick={() => openEdit(cal)}>{isPlanned(resolved.day) ? 'Change this day only' : 'Plan a workout for this day only'}</button>
                <button type="button" className="btn" onClick={() => openEdit(String(dow))}>Edit the {DAYS[dow]} routine</button>
              </>
            )}
          </>
        )}
      </BottomSheet>

      <BottomSheet open={editKey != null} title={editKey == null ? '' : isDate(editKey) ? niceDay(editKey, { weekday: 'long', month: 'short', day: 'numeric' }) + ' only' : DAYS[Number(editKey)]} onClose={() => setEditKey(null)}>
        {editKey != null && (
          <>
            {isDate(editKey) && <p className="muted small">This changes this date only. Your weekly routine stays the same.</p>}
            <input type="text" className="wide" maxLength={40} value={editDay.label || ''} placeholder="Name it, e.g. Legs"
              aria-label="Workout name" onChange={e => patchEdit({ label: e.target.value })} />
            {editDay.ex.map((e, k) => {
              const kind = kindOf(e.name);
              const boxes = kind === 'cardio' ? [['m', 'minutes'], ['d', 'miles']] : [['sets', 'sets'], ['r', 'reps'], ['w', kind === 'body' ? '+' + state.unit : state.unit]];
              return (
                <div className="card inset" key={k}>
                  <div className="row">
                    <b>{e.name}</b>
                    <button type="button" className="link bad" aria-label={'Remove ' + e.name}
                      onClick={() => patchEdit({ ex: editDay.ex.filter((_, j) => j !== k) })}>✕</button>
                  </div>
                  <div className="pfs" style={{ gridTemplateColumns: 'repeat(' + boxes.length + ',1fr)' }}>
                    {boxes.map(([f, label]) => (
                      <label className="pf" key={f}>
                        <span>{label}</span>
                        <input inputMode={f === 'w' || kind === 'cardio' ? 'decimal' : 'numeric'} value={e[f] || ''} placeholder="–"
                          aria-label={e.name + ' ' + label}
                          onChange={ev => patchEdit({ ex: editDay.ex.map((x, j) => j === k ? { ...x, [f]: ev.target.value } : x) })} />
                      </label>
                    ))}
                  </div>
                  {targetText(kind, e, state.unit) && <p className="muted small">{targetText(kind, e, state.unit)}</p>}
                </div>
              );
            })}
            <button type="button" className="btn" onClick={() => setPick(true)}>+ Add exercise</button>
            {isDate(editKey)
              ? <button type="button" className="btn bad" onClick={() => { saveOverride(editKey, null); setEditKey(null); }}>Back to the usual routine</button>
              : isPlanned(editDay) && <button type="button" className="btn bad" onClick={() => {
                if (!window.confirm('Clear ' + DAYS[Number(editKey)] + ' and make it a rest day?')) return;
                savePlanDay(Number(editKey), { label: '', ex: [] });
                setEditKey(null);
              }}>Make it a rest day</button>}
          </>
        )}
      </BottomSheet>

      <ExercisePickerSheet open={pick} onClose={() => setPick(false)} onPick={name => {
        patchEdit({ ex: [...editDay.ex, { name, sets: '', w: '', r: '', m: '', d: '' }] });
      }} />
      {shareOpen && <Suspense fallback={null}><SharePlanSheet open={shareOpen} onClose={() => setShareOpen(false)} /></Suspense>}
    </>
  );
}
