// Owned by slice: exercise-notes
export function ExerciseNoteBadge({ exerciseName, note }) {
  if (!note) return null;
  return (
    <p className="muted small" data-exercise-note={exerciseName}>
      Note: {note}
    </p>
  );
}
