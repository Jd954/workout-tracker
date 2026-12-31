import { useMemo, useState } from 'react';
import { duration, exerciseBlocks, normalizeGroups } from '../../lib/logic.js';
import { fieldsFor, niceDay, setText, today } from '../../lib/format.js';
import { useWorkoutStore } from '../../store/useWorkoutStore.jsx';
import { BottomSheet } from '../../components/BottomSheet.jsx';
import { ExerciseNoteBadge } from '../exercise-notes/ExerciseNoteBadge.jsx';
import { beginEdit, filterWorkouts, removeWorkout, saveEdit, undoRemove } from './history.js';
import './history.css';

const countSets = w => w.ex.reduce((n, e) => n + e.sets.length, 0);
const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');

export function HistoryTab({ onOpenLog, initialExercise = '' }) {
  const { state, kindOf, allExercises, updateState, startFromTemplate, saveTemplate, toast } = useWorkoutStore();
  const [query, setQuery] = useState('');
  const [exercise, setExercise] = useState(initialExercise);
  const [limit, setLimit] = useState(20);
  const [selected, setSelected] = useState(null);
  const [edit, setEdit] = useState(null);
  const [error, setError] = useState('');
  const [deleted, setDeleted] = useState(null);

  const list = useMemo(() => filterWorkouts(state.workouts, query, exercise), [state.workouts, query, exercise]);
  const names = useMemo(() => [...new Set(state.workouts.flatMap(w => w.ex.map(e => e.name)))].sort((a, b) => a.localeCompare(b)), [state.workouts]);
  const w = state.workouts.find(x => x.id === selected);

  const close = () => { setSelected(null); setEdit(null); setError(''); };
  const open = id => { setSelected(id); setEdit(null); setError(''); };
  const changeEx = (i, fn) => setEdit(d => ({ ...d, ex: d.ex.map((e, k) => k === i ? fn(e) : e) }));
  const blank = () => ({ w: '', r: '', m: '', d: '', u: state.unit });

  const save = e => {
    e.preventDefault();
    try {
      saveEdit(state, selected, edit, kindOf, today());
      updateState(prev => saveEdit(prev, selected, edit, kindOf, today()));
      setEdit(null);
      setError('');
      toast('Workout updated');
    } catch (err) {
      setError(err.message);
    }
  };

  const remove = () => {
    const index = state.workouts.findIndex(x => x.id === w.id);
    setDeleted({ workout: w, index, draft: state.draft?.id === w.id ? state.draft : null });
    updateState(prev => removeWorkout(prev, w.id));
    close();
  };

  const template = () => ({
    name: w.label || niceDay(w.date),
    ex: w.ex.map(e => ({
      name: e.name,
      sets: e.sets.length,
      ...(e.g && e.n ? { g: e.g, n: e.n } : {}),
    })),
  });

  return (
    <>
      <div className="row head">
        <h1>History</h1>
        <span className="muted">{plural(list.length, 'workout')}</span>
      </div>

      {deleted && (
        <div className="card row" role="status">
          <span>Workout deleted</span>
          <span className="row">
            <button type="button" className="link" onClick={() => {
              updateState(prev => undoRemove(prev, deleted));
              setDeleted(null);
            }}>Undo</button>
            <button type="button" className="link" aria-label="Dismiss undo" onClick={() => setDeleted(null)}>Done</button>
          </span>
        </div>
      )}

      {(state.workouts.length > 0 || query || exercise) && (
        <div className="h-filters">
          <input type="search" aria-label="Search history" placeholder="Search history" value={query}
            onChange={e => { setQuery(e.target.value); setLimit(20); }} />
          <select aria-label="Filter by exercise" value={exercise}
            onChange={e => { setExercise(e.target.value); setLimit(20); }}>
            <option value="">All exercises</option>
            {exercise && !names.includes(exercise) && <option value={exercise}>{exercise}</option>}
            {names.map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
      )}

      {list.length === 0 ? (
        <div className="card"><p className="muted">
          {state.workouts.length ? 'No workouts match your search.' : 'Finished workouts are listed here.'}
        </p></div>
      ) : list.slice(0, limit).map((item, i) => (
        <div key={item.id}>
          {(i === 0 || list[i - 1].date !== item.date) && <h2 className="section">{niceDay(item.date)}</h2>}
          <button type="button" className="h-list" onClick={() => open(item.id)}>
            <span className="row">
              <b>{item.label || 'Workout'}</b>
              <span className="muted">{item.dur ? duration(item.dur) + ' · ' : ''}{plural(countSets(item), 'set')}</span>
            </span>
            <p className="muted">{item.ex.map(e => e.name).join(', ')}</p>
            {item.note && <p className="muted">{item.note}</p>}
          </button>
        </div>
      ))}

      {list.length > limit && (
        <button type="button" className="btn" onClick={() => setLimit(n => n + 20)}>Show more</button>
      )}

      <BottomSheet open={!!w} title={edit ? 'Edit workout' : w ? (w.label || 'Workout') : ''} onClose={close}>
        {w && !edit && (
          <>
            <p className="muted">{niceDay(w.date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
              {w.dur ? ' · ' + duration(w.dur) : ''} · {plural(countSets(w), 'set')}</p>
            {w.note && <p className="h-text">{w.note}</p>}
            {exerciseBlocks(w.ex).map((b, bi) => (
              <div key={bi} className={'h-block' + (b.type === 'ss' ? ' superset' : '')}>
                {b.type === 'ss' && <span className="badge">Superset {b.g}</span>}
                {b.items.map((it, k) => (
                  <div key={it.i} style={k ? { marginTop: 12 } : undefined}>
                    <h3>{b.type === 'ss' ? b.g + (it.ex.n || k + 1) + ' · ' : ''}{it.ex.name}</h3>
                    <ExerciseNoteBadge exerciseName={it.ex.name} />
                    {it.ex.sets.map((s, j) => (
                      <div className="h-set view" key={j}>
                        <span className="muted">{j + 1}</span>
                        <span>{setText(kindOf(it.ex.name), s, state.unit)}
                          {kindOf(it.ex.name) === 'cardio' || (kindOf(it.ex.name) === 'body' && !s.w) ? '' : ' ' + state.unit}</span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            ))}
            <div className="h-actions">
              <button type="button" className="link" onClick={() => { setEdit(beginEdit(w, state.unit)); setError(''); }}>Edit</button>
              <button type="button" className="link" onClick={() => {
                if (state.draft) { toast('Finish or discard your current workout first'); return; }
                startFromTemplate({ ...template(), name: w.label || '' });
                close();
                if (onOpenLog) onOpenLog();
                else toast('Workout started. Open Log to continue.');
              }}>Repeat workout</button>
              <button type="button" className="link" onClick={() => { saveTemplate(template()); toast('Template saved'); }}>Save as template</button>
              <button type="button" className="link bad" onClick={remove}>Delete</button>
            </div>
          </>
        )}

        {w && edit && (
          <form onSubmit={save} noValidate>
            <label className="h-field"><span>Workout name</span>
              <input type="text" maxLength={40} value={edit.label || ''} onChange={e => setEdit({ ...edit, label: e.target.value })} />
            </label>
            <label className="h-field"><span>Date</span>
              <input type="date" max={today()} value={edit.date} onChange={e => setEdit({ ...edit, date: e.target.value })} />
            </label>
            <label className="h-field"><span>Session note</span>
              <textarea maxLength={500} value={edit.note || ''} onChange={e => setEdit({ ...edit, note: e.target.value })} />
            </label>

            {edit.ex.map((e, i) => {
              const unit = state.unit;
              const fs = fieldsFor(kindOf(e.name), unit);
              return (
                <div className="h-block" key={i}>
                  <div className="row">
                    <h3>{e.g && e.n ? e.g + e.n + ' · ' : ''}{e.name}</h3>
                    <button type="button" className="link bad" aria-label={'Remove ' + e.name}
                      onClick={() => setEdit(d => ({ ...d, ex: normalizeGroups(d.ex.filter((_, k) => k !== i)) }))}>Remove</button>
                  </div>
                  <div className="h-set muted"><span>Set</span><span>{fs[0][1]}</span><span>{fs[1][1]}</span><span /></div>
                  {e.sets.map((s, j) => (
                    <div className="h-set" key={j}>
                      <span className="muted">{j + 1}</span>
                      {fs.map(([f, label]) => (
                        <input key={f} type="text" inputMode={f === 'r' ? 'numeric' : 'decimal'} autoComplete="off"
                          aria-label={e.name + ' set ' + (j + 1) + ' ' + (f === 'w' ? (s.u || unit) : label) + (f === 'w' ? ' weight' : '')}
                          value={s[f] ?? ''}
                          onChange={ev => {
                            const value = ev.target.value;
                            changeEx(i, x => ({ ...x, sets: x.sets.map((y, k) => k === j ? { ...y, [f]: value } : y) }));
                          }} />
                      ))}
                      <button type="button" className="link bad" aria-label={'Remove ' + e.name + ' set ' + (j + 1)}
                        disabled={e.sets.length <= 1} style={{ justifyContent: 'center', opacity: e.sets.length <= 1 ? .35 : 1 }}
                        onClick={() => changeEx(i, x => ({ ...x, sets: x.sets.filter((_, k) => k !== j) }))}>✕</button>
                    </div>
                  ))}
                  <button type="button" className="link" onClick={() => changeEx(i, x => ({
                    ...x, sets: [...x.sets, { ...blank(), u: state.unit }]
                  }))}>+ Add set</button>
                </div>
              );
            })}

            <select className="wide" aria-label="Add exercise to workout" value="" style={{ marginTop: 12 }}
              onChange={e => {
                const name = e.target.value;
                if (name) setEdit(d => ({ ...d, ex: [...d.ex, { name, sets: [blank()] }] }));
              }}>
              <option value="">+ Add exercise</option>
              {allExercises.map(e => <option key={e.name} value={e.name}>{e.name}</option>)}
            </select>
            {error && <p className="bad" role="alert">{error}</p>}
            <button type="submit" className="btn primary" style={{ marginTop: 12 }}>Save changes</button>
            <button type="button" className="btn" onClick={() => { setEdit(null); setError(''); }}>Cancel</button>
          </form>
        )}
      </BottomSheet>
    </>
  );
}
