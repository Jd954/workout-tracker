import { lastSets } from '../../lib/logic.js';
import { useWorkoutStore } from '../../store/useWorkoutStore.jsx';
import { ExerciseNoteBadge } from '../exercise-notes/ExerciseNoteBadge.jsx';
import { SetRows } from './SetRows.jsx';

export function SupersetCard({ block, onPlate }) {
  const { state, addSetToDraft, removeExerciseFromDraft, ungroupDraftSuperset } = useWorkoutStore();

  return (
    <section className="card ss">
      <div className="row">
        <span className="badge">Superset {block.g}</span>
        <button type="button" className="link" onClick={() => ungroupDraftSuperset(block.g)}>Split</button>
      </div>

      {block.items.map((it, k) => {
        const prev = lastSets(state.workouts, it.ex.name, state.draft.date, state.draft.id);
        const note = state.exerciseNotes?.[it.ex.name];
        return (
          <div key={it.i} className="ss-item">
            <div className="ss-name">
              <strong>{block.g}{k + 1} · {it.ex.name}</strong>
              <button type="button" className="link bad" aria-label={`Remove ${it.ex.name}`} onClick={() => removeExerciseFromDraft(it.i)}>✕</button>
            </div>
            {/* Mount point: exercise-notes */}
            <ExerciseNoteBadge exerciseName={it.ex.name} note={note} />
            <SetRows ex={it.ex} exIndex={it.i} prev={prev} onPlate={onPlate} />
          </div>
        );
      })}

      <div className="card-actions">
        <button type="button" className="link" onClick={() => block.items.forEach(it => addSetToDraft(it.i))}>
          + Add round
        </button>
      </div>
    </section>
  );
}
