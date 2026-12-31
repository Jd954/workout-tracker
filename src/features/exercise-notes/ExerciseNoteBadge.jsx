import { useState } from 'react';
import { useWorkoutStore } from '../../store/useWorkoutStore.jsx';
import './notes.css';

export function withNote(obj, value) {
  const next = { ...obj };
  const note = typeof value === 'string' ? value.trim() : '';
  if (note) next.note = note;
  else delete next.note;
  return next;
}

function NoteField({ value, label, placeholder, empty, onSave, onChange, dataName }) {
  const [draft, setDraft] = useState(null);
  const [initial, setInitial] = useState('');
  if (draft !== null) {
    return (
      <div className="note-edit">
        <textarea aria-label={label} placeholder={placeholder} maxLength={500} autoFocus
          value={draft} onChange={e => { setDraft(e.target.value); if (onChange) onChange(e.target.value); }} />
        <div className="card-actions">
          <button type="button" className="link" onClick={() => { onSave(draft.trim()); setDraft(null); }}>Save note</button>
          <button type="button" className="link" onClick={() => { if (onChange) onSave(initial); setDraft(null); }}>Cancel</button>
        </div>
      </div>
    );
  }
  return (
    <button type="button" className={'note-line' + (value ? '' : ' note-empty')}
      aria-label={value ? label + ': ' + value : label}
      data-exercise-note={dataName} onClick={() => { setInitial(value || ''); setDraft(value || ''); }}>
      {value || empty}
    </button>
  );
}

export function ExerciseNoteBadge({ exerciseName, note }) {
  const { state, setExerciseNote } = useWorkoutStore();
  return (
    <NoteField
      value={state.exerciseNotes?.[exerciseName] ?? note ?? ''}
      label={'Note for ' + exerciseName}
      placeholder="Seat height, grip, or form cue"
      empty="+ Add note"
      dataName={exerciseName}
      onSave={v => setExerciseNote(exerciseName, v)}
    />
  );
}

export function SessionNote() {
  const { state, updateState } = useWorkoutStore();
  if (!state.draft) return null;
  return (
    <NoteField
      value={state.draft.note || ''}
      label="Session note"
      placeholder="Only for this workout"
      empty="+ Add session note"
      onChange={v => updateState(prev => prev.draft ? { ...prev, draft: { ...prev.draft, note: v } } : prev)}
      onSave={v => updateState(prev => prev.draft ? { ...prev, draft: withNote(prev.draft, v) } : prev)}
    />
  );
}
