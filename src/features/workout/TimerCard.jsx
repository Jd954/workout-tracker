import { useEffect, useState } from 'react';
import { duration, restText } from '../../lib/logic.js';
import { useWorkoutStore } from '../../store/useWorkoutStore.jsx';

export function TimerCard({ draft }) {
  const { state, startWorkoutTimer, cycleRestAlert } = useWorkoutStore();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!draft?.started || draft.ended) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [draft?.started, draft?.ended]);

  if (!draft || draft.id) return null;

  if (!draft.started) {
    return (
      <div className="card">
        <button type="button" className="btn primary" onClick={startWorkoutTimer}>
          Start Workout
        </button>
        <p className="muted" style={{ textAlign: 'center', marginTop: 8 }}>
          Add your exercises, then tap Start Workout when you begin.
        </p>
      </div>
    );
  }

  const sets = draft.ex.flatMap(e => e.sets);
  const done = sets.filter(s => s.done).length;
  const pct = sets.length ? Math.round((done / sets.length) * 100) : 0;
  const elapsedSec = ((draft.ended || now) - draft.started) / 1000;
  const restSec = draft.rest && !draft.ended ? Math.max(0, Math.floor((now - draft.rest) / 1000)) : null;
  const rest = restSec !== null ? restText(restSec, state.restAlert) : null;

  return (
    <div className={`card timer-card${draft.ended ? ' finished' : ''}`}>
      <div className="row">
        <span>
          <span className="muted">
            {draft.ended ? 'Finished in' : <><i className="live" />Workout time</>}
          </span>
          <b className={`clock${draft.ended ? ' up' : ''}`}>{duration(elapsedSec)}</b>
        </span>
        <span className="rest-box">
          {rest && <span className={`rest-label${rest.over ? ' over' : ''}`}>{rest.text}</span>}
          {!draft.ended && (
            <button
              type="button"
              className="chip"
              onClick={cycleRestAlert}
              aria-label={`Rest alert: ${state.restAlert ? duration(state.restAlert) : 'off'}. Tap to change`}
            >
              {state.restAlert ? `🔔 ${duration(state.restAlert)}` : '🔕 Off'}
            </button>
          )}
        </span>
      </div>
      <div className="bar-track" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Sets done">
        <div className="bar-fill" style={{ width: `${pct}%` }} />
      </div>
      <p className="muted small">{done} of {sets.length} sets done</p>
    </div>
  );
}
