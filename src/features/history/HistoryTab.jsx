// Owned by slice: history
import { useMemo } from 'react';
import { byDate, duration, exerciseBlocks } from '../../lib/logic.js';
import { niceDay, setsText } from '../../lib/format.js';
import { useWorkoutStore } from '../../store/useWorkoutStore.jsx';

export function HistoryTab() {
  const { state, kindOf } = useWorkoutStore();
  const sorted = useMemo(() => [...state.workouts].sort(byDate).reverse(), [state.workouts]);

  return (
    <>
      <div className="row head">
        <h1>History</h1>
        <span className="muted">{sorted.length} logged</span>
      </div>
      {sorted.length === 0 ? (
        <div className="card">
          <p className="muted">No workouts logged yet. Start one on the Workout tab.</p>
        </div>
      ) : (
        sorted.map(w => (
          <article key={w.id} className="card">
            <div className="row">
              <h2>{w.label || niceDay(w.date)}</h2>
              <span className="muted">{w.label ? niceDay(w.date) : ''}{w.dur ? ` · ${duration(w.dur)}` : ''}</span>
            </div>
            <div style={{ marginTop: 8 }}>
              {exerciseBlocks(w.ex).map((b, bi) => (
                <div key={bi} style={{ marginTop: bi ? 6 : 0 }}>
                  {b.type === 'ss' && <span className="badge" style={{ marginBottom: 4 }}>Superset {b.g}</span>}
                  {b.items.map((it, k) => (
                    <p key={it.i} className="muted small">
                      <strong style={{ color: 'var(--ink)' }}>
                        {b.type === 'ss' ? `${b.g}${k + 1} ` : ''}{it.ex.name}
                      </strong>{' '}
                      {setsText(kindOf(it.ex.name), it.ex.sets, state.unit)}
                    </p>
                  ))}
                </div>
              ))}
            </div>
          </article>
        ))
      )}
    </>
  );
}
