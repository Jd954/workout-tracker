import { lastSets } from '../../lib/logic.js';
import { targetText } from '../../lib/format.js';
import { useWorkoutStore } from '../../store/useWorkoutStore.jsx';
import { ExerciseNoteBadge } from '../exercise-notes/ExerciseNoteBadge.jsx';
import { SetRows } from './SetRows.jsx';

export function ExerciseCard({ ex, exIndex, onOpenSuperset, onPlate }) {
  const { state, kindOf, addSetToDraft, removeExerciseFromDraft } = useWorkoutStore();
  const kind = kindOf(ex.name);
  const prev = lastSets(state.workouts, ex.name, state.draft.date, state.draft.id);
  const target = targetText(kind, ex.target, state.unit);
  const note = state.exerciseNotes?.[ex.name];

  return (
    <section className="card">
      <div className="row">
        <h2>{ex.name}</h2>
        <button type="button" className="link bad" aria-label={`Remove ${ex.name}`} onClick={() => removeExerciseFromDraft(exIndex)}>
          Remove
        </button>
      </div>
      {target && <p className="muted small">Target: {target}</p>}
      {/* Mount point: exercise-notes (persistent note under the exercise name) */}
      <ExerciseNoteBadge exerciseName={ex.name} note={note} />

      <SetRows ex={ex} exIndex={exIndex} prev={prev} onPlate={onPlate} />

      <div className="card-actions">
        <button type="button" className="link" onClick={() => addSetToDraft(exIndex)}>+ Add set</button>
        <button type="button" className="link" onClick={() => onOpenSuperset(exIndex)}>Add superset</button>
      </div>
    </section>
  );
}
