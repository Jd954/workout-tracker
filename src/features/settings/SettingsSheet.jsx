import { lazy, Suspense, useEffect, useState } from 'react';
import { duration } from '../../lib/logic.js';
import { REST_OPTIONS } from '../../lib/storage.js';
import { useWorkoutStore } from '../../store/useWorkoutStore.jsx';
import { BottomSheet } from '../../components/BottomSheet.jsx';

// Mount point: backup (slice 10). BackupView({ onBack }) is loaded on demand.
const BackupView = lazy(() => import('../backup/BackupView.jsx').then(m => ({ default: m.BackupView })));
const PlateSettings = lazy(() => import('../plate-calculator/PlateCalculatorView.jsx').then(m => ({ default: m.PlateSettings })));

export function SettingsSheet({ open, onClose, plateSettings, onPlateSettings, loadPlates, onOpenPlates }) {
  const { state, setUnit, setRestAlert } = useWorkoutStore();
  const [backup, setBackup] = useState(false);
  useEffect(() => { if (open) loadPlates?.(); }, [open]);

  if (backup) {
    return (
      <BottomSheet open={open} title="Backup & Restore" onClose={() => { setBackup(false); onClose(); }}>
        <Suspense fallback={null}>
          <div data-mount="backup"><BackupView onBack={() => setBackup(false)} /></div>
        </Suspense>
      </BottomSheet>
    );
  }

  return (
    <BottomSheet open={open} title="Settings" onClose={onClose}>
      <div className="row setting">
        <span>Units</span>
        <div className="seg" style={{ width: 140 }}>
          {['lb', 'kg'].map(u => (
            <button key={u} type="button" aria-pressed={state.unit === u} onClick={() => setUnit(u)}>{u}</button>
          ))}
        </div>
      </div>
      <div className="row setting">
        <span>Rest timer</span>
        <select aria-label="Rest timer" value={state.restAlert} onChange={e => setRestAlert(Number(e.target.value))}>
          {REST_OPTIONS.map(sec => <option key={sec} value={sec}>{sec ? duration(sec) : 'Off'}</option>)}
        </select>
      </div>
      <p className="section">Bar & plates</p>
      <Suspense fallback={null}>
        {plateSettings && <PlateSettings unit={state.unit} settings={plateSettings} onChange={onPlateSettings} />}
      </Suspense>
      <button type="button" className="list-row" onClick={onOpenPlates}>
        <b>Plate calculator</b><span className="muted">›</span>
      </button>
      <button type="button" className="list-row" onClick={() => setBackup(true)}>
        <b>Backup & Restore</b><span className="muted">›</span>
      </button>
    </BottomSheet>
  );
}
