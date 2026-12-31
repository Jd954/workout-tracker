import { useEffect, useState } from 'react';
import { BottomSheet } from '../../components/BottomSheet.jsx';

export function SupersetPickerSheet({ open, exercises, initialIndex, onClose, onConfirm }) {
  const [selected, setSelected] = useState([]);

  useEffect(() => {
    if (open) {
      setSelected(typeof initialIndex === 'number' ? [initialIndex] : []);
    }
  }, [open, initialIndex]);

  const toggle = idx => {
    setSelected(prev => prev.includes(idx) ? prev.filter(i => i !== idx) : [...prev, idx]);
  };

  return (
    <BottomSheet open={open} title="Add superset" onClose={onClose}>
      <p className="muted" style={{ marginBottom: 12 }}>
        Pick 2 or more exercises to alternate in one superset card.
      </p>
      {exercises.length < 2 ? (
        <p className="muted">Add at least two exercises to your workout first.</p>
      ) : (
        <>
          {exercises.map((ex, i) => {
            const on = selected.includes(i);
            return (
              <button
                key={i}
                type="button"
                className="card item"
                aria-pressed={on}
                onClick={() => toggle(i)}
              >
                <b>{ex.name}</b>
                <span className="muted">{on ? 'Selected' : 'Tap to pair'}</span>
              </button>
            );
          })}
          <button
            type="button"
            className="btn primary"
            disabled={selected.length < 2}
            onClick={() => { onConfirm(selected); onClose(); }}
          >
            Make superset ({selected.length})
          </button>
        </>
      )}
    </BottomSheet>
  );
}
