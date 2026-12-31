import { lastSets } from '../../lib/logic.js';
import { fieldsFor, setsText, targetText, niceDay } from '../../lib/format.js';
import { useWorkoutStore } from '../../store/useWorkoutStore.jsx';
import { ExerciseNoteBadge } from '../exercise-notes/ExerciseNoteBadge.jsx';

export function ExerciseCard({ ex, exIndex, onOpenSuperset }) {
  const {
    state,
    kindOf,
    getHint,
    addSetToDraft,
    removeSetFromDraft,
    removeExerciseFromDraft,
    updateSetField,
    toggleSetDone,
  } = useWorkoutStore();

  const kind = kindOf(ex.name);
  const fields = fieldsFor(kind, state.unit);
  const last = lastSets(state.workouts, ex.name, state.draft.date, state.draft.id);
  const target = targetText(kind, ex.target, state.unit);
  const note = state.exerciseNotes?.[ex.name];

  return (
    <section className="card">
      <div className="row">
        <h2>{ex.name}</h2>
        <button
          type="button"
          className="link bad"
          aria-label={`Remove ${ex.name}`}
          onClick={() => removeExerciseFromDraft(exIndex)}
        >
          Remove
        </button>
      </div>
      {target && <p className="muted small">Target: {target}</p>}
      {last && (
        <p className="muted small">
          Last ({niceDay(last.date)}): {setsText(kind, last.sets, state.unit)}
        </p>
      )}
      <ExerciseNoteBadge exerciseName={ex.name} note={note} />

      <div className="sets">
        <span className="h">Set</span>
        <span className="h">{fields[0][1]}</span>
        <span className="h">{fields[1][1]}</span>
        <span className="h">Done</span>
        {ex.sets.map((s, j) => {
          const [f0] = fields[0];
          const [f1] = fields[1];
          const h0 = getHint(ex, j, f0);
          const h1 = getHint(ex, j, f1);
          return (
            <div key={j} style={{ display: 'contents' }}>
              <button
                type="button"
                className="n"
                title={ex.sets.length > 1 ? 'Tap to remove set' : undefined}
                onClick={() => ex.sets.length > 1 && removeSetFromDraft(exIndex, j)}
              >
                {j + 1}
              </button>
              <input
                inputMode={f0 === 'w' || kind === 'cardio' ? 'decimal' : 'numeric'}
                autoComplete="off"
                className={s.done ? 'done' : ''}
                aria-label={`${ex.name} set ${j + 1} ${fields[0][1]}`}
                placeholder={h0 !== null && h0 !== undefined ? String(h0) : ''}
                value={s[f0]}
                onChange={e => updateSetField(exIndex, j, f0, e.target.value)}
              />
              <input
                inputMode={kind === 'cardio' ? 'decimal' : 'numeric'}
                autoComplete="off"
                className={s.done ? 'done' : ''}
                aria-label={`${ex.name} set ${j + 1} ${fields[1][1]}`}
                placeholder={h1 !== null && h1 !== undefined ? String(h1) : ''}
                value={s[f1]}
                onChange={e => updateSetField(exIndex, j, f1, e.target.value)}
              />
              <button
                type="button"
                className={`tick${s.done ? ' done' : ''}`}
                aria-pressed={s.done}
                aria-label={`Mark set ${j + 1} ${s.done ? 'not done' : 'done'}`}
                onClick={() => toggleSetDone(exIndex, j)}
              >
                ✓
              </button>
            </div>
          );
        })}
      </div>

      <div className="card-actions">
        <button type="button" className="link" onClick={() => addSetToDraft(exIndex)}>+ Add set</button>
        <button type="button" className="link" onClick={() => onOpenSuperset(exIndex)}>Add superset</button>
      </div>
    </section>
  );
}
