import { useState } from 'react';
import { duration } from '../../lib/logic.js';
import { REST_OPTIONS } from '../../lib/storage.js';
import { useWorkoutStore } from '../../store/useWorkoutStore.jsx';
import { BodyMetricsView } from '../body-metrics/BodyMetricsView.jsx';
import { PlateCalculatorView } from '../plate-calculator/PlateCalculatorView.jsx';
import { NotesImportView } from '../notes-import/NotesImportView.jsx';
import { ScreenshotPlanView } from '../screenshot-plan/ScreenshotPlanView.jsx';
import { BackupView } from '../backup/BackupView.jsx';

const SUB_VIEWS = {
  body: BodyMetricsView,
  plates: PlateCalculatorView,
  notes: NotesImportView,
  screenshot: ScreenshotPlanView,
  backup: BackupView,
};

export function MoreTab() {
  const { state, setUnit, setRestAlert } = useWorkoutStore();
  const [sub, setSub] = useState(null);

  if (sub && SUB_VIEWS[sub]) {
    const View = SUB_VIEWS[sub];
    return <View onBack={() => setSub(null)} />;
  }

  return (
    <>
      <div className="row head">
        <h1>More</h1>
      </div>

      <p className="section">Tools</p>
      <div className="card">
        <button type="button" className="list-row" onClick={() => setSub('body')}>
          <div><b>Body Weight & Measurements</b><span className="muted">Track weight and body stats</span></div>
          <span className="muted">›</span>
        </button>
        <button type="button" className="list-row" onClick={() => setSub('plates')}>
          <div><b>Plate Calculator</b><span className="muted">Plates per side for any bar weight</span></div>
          <span className="muted">›</span>
        </button>
      </div>

      <p className="section">Import & Data</p>
      <div className="card">
        <button type="button" className="list-row" onClick={() => setSub('screenshot')}>
          <div><b>Screenshot to Plan</b><span className="muted">Turn a workout photo into a plan</span></div>
          <span className="muted">›</span>
        </button>
        <button type="button" className="list-row" onClick={() => setSub('notes')}>
          <div><b>Import from Notes</b><span className="muted">Paste from Apple Notes or text file</span></div>
          <span className="muted">›</span>
        </button>
        <button type="button" className="list-row" onClick={() => setSub('backup')}>
          <div><b>Backup & Restore</b><span className="muted">{state.workouts.length} workouts saved locally</span></div>
          <span className="muted">›</span>
        </button>
      </div>

      <p className="section">Settings</p>
      <div className="card">
        <div className="row" style={{ marginBottom: 12 }}>
          <span>Units</span>
          <div className="seg" style={{ width: 140 }}>
            {['lb', 'kg'].map(u => (
              <button key={u} type="button" aria-pressed={state.unit === u} onClick={() => setUnit(u)}>
                {u}
              </button>
            ))}
          </div>
        </div>
        <div className="row">
          <span>Rest alert</span>
          <select
            aria-label="Rest alert"
            value={state.restAlert}
            onChange={e => setRestAlert(Number(e.target.value))}
          >
            {REST_OPTIONS.map(sec => (
              <option key={sec} value={sec}>{sec ? duration(sec) : 'Off'}</option>
            ))}
          </select>
        </div>
      </div>
    </>
  );
}
