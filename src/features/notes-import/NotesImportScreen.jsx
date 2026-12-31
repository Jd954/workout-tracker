// Owned by slice: notes-import
import { useState } from 'react';
import { useWorkoutStore } from '../../store/useWorkoutStore.jsx';
import { today } from '../../lib/format.js';
import { parsePlan } from '../screenshot-plan/parsePlan.js';
import { PlanPreview } from '../screenshot-plan/PlanPreview.jsx';
import { daysToNamedPlan, daysToTemplates, emptyDays } from '../screenshot-plan/planImport.js';
import { looksLikePlan, notesPreview, previewToTemplate, previewToWorkout } from './notesImport.js';
import '../screenshot-plan/import.css';

export function NotesImportScreen({ onBack }) {
  const store = useWorkoutStore();
  const { state, allExercises, kindOf, toast, importWorkouts, saveTemplate, saveNamedPlan, startFromTemplate, updateDraftDate, addCustomExercise } = store;
  const [text, setText] = useState('');
  const [mode, setMode] = useState(null); // 'plan' | 'workout'
  const [days, setDays] = useState(null);
  const [preview, setPreview] = useState(null);
  const [planName, setPlanName] = useState('Imported plan');

  const review = (raw = text) => {
    const planDays = parsePlan(raw);
    if (looksLikePlan(raw, planDays)) {
      setDays(planDays);
      setMode('plan');
      setPreview(null);
    } else {
      setPreview(notesPreview(raw, allExercises, state.unit, today()));
      setMode('workout');
      setDays(planDays.length ? planDays : null);
    }
  };

  const onFile = async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const raw = await file.text();
    setText(raw);
    review(raw);
  };

  const savePlan = kind => {
    if (!days) return;
    if (emptyDays(days).length) return toast('Remove or fill days with no exercises');
    const now = Date.now();
    if (kind !== 'plan') daysToTemplates(days, now).reverse().forEach(saveTemplate); // each one goes on top, so start with the last day
    if (kind !== 'templates') saveNamedPlan(daysToNamedPlan(days, planName, 'notes', now));
    toast(kind === 'templates' ? 'Saved as templates' : 'Saved plan');
    setMode(null); setDays(null); setText('');
  };

  const remember = ex => {
    const known = new Set(allExercises.map(e => e.name));
    for (const e of ex) {
      if (!known.has(e.name)) {
        addCustomExercise(e.name, e.sets.every(s => s.w === null) ? 'body' : 'weight');
        known.add(e.name);
      }
    }
  };

  const confirmUnread = () => {
    const n = preview.unread.length;
    return !n || window.confirm(n + ' line' + (n > 1 ? 's' : '') + ' could not be read and will be left out. Save the rest?');
  };

  const saveHistory = () => {
    if (!confirmUnread()) return;
    const ex = previewToWorkout(preview, kindOf, state.unit);
    if (!ex.length) return toast('Add at least one set before saving');
    if (state.draft && !window.confirm('You have a workout in progress. Save this import to History and keep logging?')) return;
    remember(ex);
    importWorkouts([{ id: String(Date.now()), date: preview.date, at: Date.now(), ...(preview.label ? { label: preview.label.slice(0, 40) } : {}), ex }]);
    toast('Workout saved');
    setMode(null); setPreview(null); setText('');
  };

  const logNow = () => {
    if (!confirmUnread()) return;
    if (state.draft && !window.confirm('You have a workout in progress. Discard it and log this one?')) return;
    const tpl = previewToTemplate(preview);
    if (!tpl.ex.length) return toast('Add at least one exercise first');
    startFromTemplate(tpl);
    updateDraftDate(preview.date);
    toast('Ready to log. Open Workout.');
    setMode(null); setPreview(null); setText('');
  };

  const setEx = (i, patch) => setPreview(p => ({ ...p, ex: p.ex.map((e, j) => (j === i ? { ...e, ...patch } : e)) }));

  return (
    <>
      <div className="row head">
        <h1>{mode ? 'Preview' : 'Import from Notes'}</h1>
        <button type="button" className="link" onClick={() => { if (mode) { setMode(null); } else onBack(); }}>{mode ? 'Back' : 'Cancel'}</button>
      </div>

      {!mode && (
        <>
          <p className="muted" style={{ marginBottom: 10 }}>Paste a workout or a plan from Apple Notes. You can edit it before anything is saved.</p>
          <textarea className="wide" rows={8} value={text} onChange={e => setText(e.target.value)}
            placeholder={'Bench press 3x10 135\nSquat 5 sets of 5 @ 225'} aria-label="Notes text"
            style={{ minHeight: 160, padding: 12, border: 0, borderRadius: 10, background: 'var(--field)' }} />
          <button type="button" className="btn primary" onClick={() => review()} disabled={!text.trim()}>Preview</button>
          <label className="btn" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            Choose a text file
            <input type="file" accept=".txt,text/plain" hidden onChange={onFile} />
          </label>
        </>
      )}

      {mode === 'plan' && days && (
        <>
          <input type="text" className="wide" maxLength={60} value={planName} aria-label="Plan name" onChange={e => setPlanName(e.target.value)} />
          <PlanPreview days={days} onChange={setDays} />
          <button type="button" className="btn primary" onClick={() => savePlan('both')}>Save plan</button>
          <button type="button" className="btn" onClick={() => savePlan('templates')}>Save as templates</button>
          {preview === null && (
            <button type="button" className="btn" onClick={() => { setPreview(notesPreview(text, allExercises, state.unit, today())); setMode('workout'); }}>
              Treat as one workout
            </button>
          )}
        </>
      )}

      {mode === 'workout' && preview && (
        <>
          <input type="text" className="wide" maxLength={40} value={preview.label} placeholder="Workout name, optional" aria-label="Workout name"
            onChange={e => setPreview(p => ({ ...p, label: e.target.value }))} />
          <input type="date" className="wide" value={preview.date} max={today()} aria-label="Workout date"
            onChange={e => { if (e.target.value && e.target.value <= today()) setPreview(p => ({ ...p, date: e.target.value })); }} />
          {preview.ex.length ? preview.ex.map((e, i) => (
            <section className="card" key={i}>
              <div className="row">
                <input type="text" className="wide" maxLength={60} value={e.name} aria-label="Exercise name"
                  onChange={ev => setEx(i, { name: ev.target.value })} style={{ marginBottom: 0 }} />
                <button type="button" className="link bad" aria-label={'Remove ' + e.name}
                  onClick={() => setPreview(p => ({ ...p, ex: p.ex.filter((_, j) => j !== i) }))}>✕</button>
              </div>
              {e.g && <p className="muted small">Superset {e.g}{e.n}</p>}
              {e.sets.map((s, j) => (
                <div className="plan-ex" key={j}>
                  <span className="muted">Set {j + 1}</span>
                  <input inputMode="decimal" aria-label={'Set ' + (j + 1) + ' weight'} value={s.w}
                    onChange={ev => setEx(i, { sets: e.sets.map((x, k) => k === j ? { ...x, w: ev.target.value } : x) })} />
                  <input inputMode="numeric" aria-label={'Set ' + (j + 1) + ' reps'} value={s.r}
                    onChange={ev => setEx(i, { sets: e.sets.map((x, k) => k === j ? { ...x, r: ev.target.value } : x) })} />
                  <span />
                </div>
              ))}
            </section>
          )) : <div className="card"><p>No exercises were found. Go back and edit the note.</p></div>}
          {preview.unread.length > 0 && (
            <section className="card">
              <h2>Could not read</h2>
              <p className="muted small">These lines were left out. Fix them in the note, or save the rest.</p>
              {preview.unread.map(u => <p key={u.line} className="small">Line {u.line}: {u.text}</p>)}
            </section>
          )}
          <button type="button" className="btn primary" onClick={saveHistory}>Save to History</button>
          <button type="button" className="btn" onClick={logNow}>Log this now</button>
          {days && days.length > 0 && (
            <button type="button" className="btn" onClick={() => setMode('plan')}>Treat as a plan</button>
          )}
        </>
      )}
    </>
  );
}
