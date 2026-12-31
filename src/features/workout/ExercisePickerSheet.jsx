import { useMemo, useState } from 'react';
import { BottomSheet } from '../../components/BottomSheet.jsx';
import { useWorkoutStore } from '../../store/useWorkoutStore.jsx';

export function ExercisePickerSheet({ open, onClose, onPick }) {
  const { allExercises, state, addCustomExercise } = useWorkoutStore();
  const [query, setQuery] = useState('');
  const [newKind, setNewKind] = useState('weight');

  const sorted = useMemo(() => {
    const counts = new Map();
    for (const w of state.workouts) {
      for (const e of w.ex) counts.set(e.name, (counts.get(e.name) || 0) + 1);
    }
    const q = query.trim().toLowerCase();
    return allExercises
      .filter(e => !q || e.name.toLowerCase().includes(q))
      .sort((a, b) => (counts.get(b.name) || 0) - (counts.get(a.name) || 0) || a.name.localeCompare(b.name));
  }, [allExercises, state.workouts, query]);

  const trimmed = query.trim();
  const exactExists = trimmed && allExercises.some(e => e.name.toLowerCase() === trimmed.toLowerCase());

  const handleCreate = () => {
    if (!trimmed) return;
    addCustomExercise(trimmed, newKind);
    onPick(trimmed);
    setQuery('');
    onClose();
  };

  return (
    <BottomSheet open={open} title="Add exercise" onClose={onClose}>
      <input
        type="search"
        className="wide"
        placeholder="Search or type a new exercise"
        value={query}
        onChange={e => setQuery(e.target.value)}
        autoFocus
      />
      {trimmed && !exactExists && (
        <div className="card inset">
          <p className="muted" style={{ marginBottom: 8 }}>Create "{trimmed}"</p>
          <div className="seg" style={{ marginBottom: 10 }}>
            {[['weight', 'Weights'], ['body', 'Bodyweight'], ['cardio', 'Cardio']].map(([k, label]) => (
              <button
                key={k}
                type="button"
                aria-pressed={newKind === k}
                onClick={() => setNewKind(k)}
              >
                {label}
              </button>
            ))}
          </div>
          <button type="button" className="btn primary" onClick={handleCreate}>
            Add "{trimmed}"
          </button>
        </div>
      )}
      <div>
        {sorted.map(e => (
          <button
            key={e.name}
            type="button"
            className="list-row"
            onClick={() => { onPick(e.name); setQuery(''); onClose(); }}
          >
            <b>{e.name}</b>
            <span className="muted">{e.kind}</span>
          </button>
        ))}
      </div>
    </BottomSheet>
  );
}
