import { useState } from 'react';
import { emptyDays, suggestExerciseName } from './planImport.js';
import { useWorkoutStore } from '../../store/useWorkoutStore.jsx';

export function PlanPreview({ days, onChange, images }) {
  const { allExercises } = useWorkoutStore();
  const knownNames = allExercises.map(x => x.name);
  const [showImage, setShowImage] = useState(false);
  const flagged = new Set(emptyDays(days));
  const count = days.reduce((n, d) => n + d.exercises.length, 0);

  const setDay = (i, patch) => onChange(days.map((d, j) => (j === i ? { ...d, ...patch } : d)));
  const setEx = (i, k, patch) => setDay(i, {
    exercises: days[i].exercises.map((e, j) => (j === k ? { ...e, ...patch } : e)),
  });

  return (
    <>
      <p className="muted">{days.length} days · {count} exercises. Edit anything before saving.</p>
      {images && images.length > 0 && (
        <button type="button" className="link" onClick={() => setShowImage(v => !v)}>
          {showImage ? 'Hide original' : 'View original'}
        </button>
      )}
      {showImage && images.map((src, i) => (
        <img key={i} src={src} alt={'Original plan ' + (i + 1)} style={{ width: '100%', borderRadius: 12, margin: '8px 0' }} />
      ))}
      {days.map((d, i) => (
        <section className="card" key={i}>
          <div className="row" style={{ gap: 8 }}>
            <input type="text" aria-label={'Day ' + (i + 1) + ' label'} value={d.day} maxLength={20}
              onChange={e => setDay(i, { day: e.target.value })} style={{ width: 88 }} />
            <input type="text" aria-label={'Day ' + (i + 1) + ' name'} value={d.title} maxLength={40} placeholder="Name"
              onChange={e => setDay(i, { title: e.target.value })} style={{ flex: 1, minWidth: 0 }} />
            <button type="button" className="link bad" aria-label={'Remove ' + (d.day || 'day')}
              onClick={() => onChange(days.filter((_, j) => j !== i))}>✕</button>
          </div>
          {flagged.has(i) && <p className="bad small">This day has no exercises.</p>}
          {d.exercises.map((e, k) => {
            const suggestion = suggestExerciseName(e.name, knownNames);
            return (
              <div key={k}>
                <div className="plan-ex">
                  <input type="text" aria-label="Exercise name" value={e.name} maxLength={60}
                    onChange={ev => setEx(i, k, { name: ev.target.value })} />
                  <input inputMode="numeric" aria-label={e.name + ' sets'} value={e.sets}
                    onChange={ev => setEx(i, k, { sets: ev.target.value })} />
                  <input aria-label={e.name + ' reps'} value={e.reps}
                    onChange={ev => setEx(i, k, { reps: ev.target.value })} />
                  <button type="button" className="link bad" aria-label={'Remove ' + e.name}
                    onClick={() => setDay(i, { exercises: d.exercises.filter((_, j) => j !== k) })}>✕</button>
                </div>
                {suggestion && (
                  <button type="button" className="link small" style={{ marginBottom: 6 }}
                    onClick={() => setEx(i, k, { name: suggestion })}>
                    Did you mean "{suggestion}"?
                  </button>
                )}
              </div>
            );
          })}
          <button type="button" className="btn" onClick={() => setDay(i, { exercises: [...d.exercises, { name: '', sets: 3, reps: '' }] })}>
            + Add exercise
          </button>
        </section>
      ))}
      <button type="button" className="btn" onClick={() => onChange([...days, { day: 'Day ' + (days.length + 1), title: '', exercises: [] }])}>
        + Add day
      </button>
    </>
  );
}
