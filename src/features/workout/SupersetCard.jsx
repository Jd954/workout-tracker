import { lastSets } from '../../lib/logic.js';
import { fieldsFor, setsText, niceDay } from '../../lib/format.js';
import { useWorkoutStore } from '../../store/useWorkoutStore.jsx';
import { ExerciseNoteBadge } from '../exercise-notes/ExerciseNoteBadge.jsx';

export function SupersetCard({ block }) {
  const {
    state,
    kindOf,
    getHint,
    addSetToDraft,
    removeExerciseFromDraft,
    updateSetField,
    toggleSetDone,
    ungroupDraftSuperset,
  } = useWorkoutStore();

  const maxSets = Math.max(...block.items.map(it => it.ex.sets.length));

  return (
    <section className="card ss">
      <div className="row">
        <div>
          <span className="badge">Superset {block.g}</span>
          <h2 style={{ marginTop: 4 }}>{block.items.map(it => it.ex.name).join(' + ')}</h2>
        </div>
        <button type="button" className="link" onClick={() => ungroupDraftSuperset(block.g)}>
          Split
        </button>
      </div>

      {block.items.map((it, k) => {
        const kind = kindOf(it.ex.name);
        const last = lastSets(state.workouts, it.ex.name, state.draft.date, state.draft.id);
        const note = state.exerciseNotes?.[it.ex.name];
        return (
          <div key={it.i} className="ss-name">
            <div>
              <strong>{block.g}{k + 1} · {it.ex.name}</strong>
              {last && (
                <p className="muted small">
                  Last ({niceDay(last.date)}): {setsText(kind, last.sets, state.unit)}
                </p>
              )}
              <ExerciseNoteBadge exerciseName={it.ex.name} note={note} />
            </div>
            <button
              type="button"
              className="link bad"
              aria-label={`Remove ${it.ex.name}`}
              onClick={() => removeExerciseFromDraft(it.i)}
            >
              ✕
            </button>
          </div>
        );
      })}

      {Array.from({ length: maxSets }, (_, round) => (
        <div key={round} className="ss-sets">
          <p className="muted small" style={{ fontWeight: 600 }}>Round {round + 1}</p>
          {block.items.map((it, k) => {
            const s = it.ex.sets[round];
            if (!s) return null;
            const kind = kindOf(it.ex.name);
            const fields = fieldsFor(kind, state.unit);
            const [f0] = fields[0];
            const [f1] = fields[1];
            const h0 = getHint(it.ex, round, f0);
            const h1 = getHint(it.ex, round, f1);
            return (
              <div key={it.i} className="sets" style={{ marginTop: 6 }}>
                <span className="n" style={{ display: 'grid', placeItems: 'center', fontSize: 13 }}>
                  {block.g}{k + 1}
                </span>
                <input
                  inputMode={f0 === 'w' || kind === 'cardio' ? 'decimal' : 'numeric'}
                  autoComplete="off"
                  className={s.done ? 'done' : ''}
                  aria-label={`${it.ex.name} set ${round + 1} ${fields[0][1]}`}
                  placeholder={h0 !== null && h0 !== undefined ? String(h0) : fields[0][1]}
                  value={s[f0]}
                  onChange={e => updateSetField(it.i, round, f0, e.target.value)}
                />
                <input
                  inputMode={kind === 'cardio' ? 'decimal' : 'numeric'}
                  autoComplete="off"
                  className={s.done ? 'done' : ''}
                  aria-label={`${it.ex.name} set ${round + 1} ${fields[1][1]}`}
                  placeholder={h1 !== null && h1 !== undefined ? String(h1) : fields[1][1]}
                  value={s[f1]}
                  onChange={e => updateSetField(it.i, round, f1, e.target.value)}
                />
                <button
                  type="button"
                  className={`tick${s.done ? ' done' : ''}`}
                  aria-pressed={s.done}
                  aria-label={`Mark ${block.g}${k + 1} set ${round + 1} ${s.done ? 'not done' : 'done'}`}
                  onClick={() => toggleSetDone(it.i, round)}
                >
                  ✓
                </button>
              </div>
            );
          })}
        </div>
      ))}

      <div className="card-actions">
        <button
          type="button"
          className="link"
          onClick={() => block.items.forEach(it => addSetToDraft(it.i))}
        >
          + Add round
        </button>
      </div>
    </section>
  );
}
