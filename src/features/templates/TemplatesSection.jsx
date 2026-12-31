// Owned by slice: templates
import { useWorkoutStore } from '../../store/useWorkoutStore.jsx';

export function TemplatesSection() {
  const { state, startFromTemplate } = useWorkoutStore();
  const templates = state.templates || [];

  return (
    <>
      <p className="section">Templates</p>
      {templates.length === 0 ? (
        <div className="card">
          <div className="row">
            <h3>Workout Templates</h3>
            <span className="badge">Phase 2</span>
          </div>
          <p className="muted small">
            Save routines like "Push Day" with supersets and launch them in one tap.
          </p>
        </div>
      ) : (
        templates.map(t => (
          <button
            key={t.id}
            type="button"
            className="card item"
            onClick={() => startFromTemplate(t)}
          >
            <div>
              <b>{t.name}</b>
              <span className="muted">{t.ex.map(e => e.name).join(', ')}</span>
            </div>
            <span className="link">Start</span>
          </button>
        ))
      )}
    </>
  );
}
