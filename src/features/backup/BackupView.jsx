import { useRef, useState } from 'react';
import { useWorkoutStore } from '../../store/useWorkoutStore.jsx';
import { BottomSheet } from '../../components/BottomSheet.jsx';
import { niceDay } from '../../lib/format.js';
import { backupDue, isEmpty, markBackup, mergeBackup, parseBackup, replaceBackup, sendBackup } from './backup.js';

function useExport() {
  const { state, updateState, toast } = useWorkoutStore();
  return async mode => {
    try {
      if (await sendBackup(state, mode)) {
        updateState(markBackup);
        toast('Backup created');
      }
    } catch (e) {
      toast(e.message || 'Could not create backup');
    }
  };
}

export function BackupReminder() {
  const { state } = useWorkoutStore();
  const save = useExport();
  if (!backupDue(state)) return null;
  return (
    <div className="card" style={{ marginTop: 16 }}>
      <p>{state.planChanged
        ? 'Your routine has changed since your last backup. It is only saved on this phone.'
        : 'Your workouts and routine are only saved on this phone. Save a backup to keep them safe.'}</p>
      <button type="button" className="link" onClick={() => save()}>Save a backup</button>
    </div>
  );
}

export function BackupView({ onBack }) {
  const { state, updateState, toast } = useWorkoutStore();
  const save = useExport();
  const input = useRef(null);
  const [pending, setPending] = useState(null);
  const canShare = typeof navigator !== 'undefined' && !!navigator.canShare && !!navigator.share &&
    navigator.canShare({ files: [new File(['{}'], 'workouts.json', { type: 'application/json' })] });

  const read = async e => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setPending(parseBackup(await file.text(), state));
    } catch (err) {
      toast(err.message || 'That file is not a workout backup');
    }
  };

  const restore = replace => {
    updateState(prev => replace || isEmpty(prev) ? replaceBackup(prev, pending) : mergeBackup(prev, pending));
    toast('Restored ' + pending.workouts.length + ' workout' + (pending.workouts.length === 1 ? '' : 's'));
    setPending(null);
  };

  return (
    <>
      <div className="row head">
        <h1>Backup &amp; Restore</h1>
        {onBack && <button type="button" className="link" onClick={onBack}>Back</button>}
      </div>
      <BackupReminder />
      <div className="card">
        <p className="muted">Workouts are saved only on this phone. Keep a backup in Files or iCloud Drive.</p>
        <p style={{ margin: '12px 0' }}>{state.lastBackup ? 'Last backup: ' + niceDay(state.lastBackup) : 'No backup yet'}</p>
        <button type="button" className="btn primary" onClick={() => save()}>Save a backup</button>
        {canShare && <button type="button" className="btn" onClick={() => save('download')}>Download backup file</button>}
      </div>
      <div className="card">
        <p className="muted">Restore a backup from this version or the previous version of the app.</p>
        <button type="button" className="btn" onClick={() => input.current?.click()}>Restore from a backup</button>
        <input ref={input} type="file" accept=".json,application/json" aria-label="Backup file" hidden onChange={read} />
      </div>
      <BottomSheet open={!!pending} title="Restore backup" onClose={() => setPending(null)}>
        {pending && (
          <>
            <p>This backup contains <b>{pending.workouts.length} workout{pending.workouts.length === 1 ? '' : 's'}</b>.</p>
            <p className="muted" style={{ margin: '8px 0 16px' }}>
              Merging keeps your other data. Workouts with the same ID are replaced by the backup version.
              Replacing removes all current saved data except your workout in progress.
            </p>
            <button type="button" className="btn primary" onClick={() => restore(false)}>Merge backup</button>
            <button type="button" className="btn bad" onClick={() => restore(true)}>Replace all data</button>
          </>
        )}
      </BottomSheet>
    </>
  );
}
