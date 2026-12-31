import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { byDate, duration, exerciseBlocks, planFor } from '../../lib/logic.js';
import { today, niceDay } from '../../lib/format.js';
import { useWorkoutStore } from '../../store/useWorkoutStore.jsx';
import { TimerCard } from './TimerCard.jsx';
import { ExerciseCard } from './ExerciseCard.jsx';
import { SupersetCard } from './SupersetCard.jsx';
const ExercisePickerSheet = lazy(() => import('./ExercisePickerSheet.jsx').then(m => ({ default: m.ExercisePickerSheet })));
const SupersetPickerSheet = lazy(() => import('./SupersetPickerSheet.jsx').then(m => ({ default: m.SupersetPickerSheet })));
import { RestBar } from './RestBar.jsx';
import { SessionNote } from '../exercise-notes/ExerciseNoteBadge.jsx';
import { TemplatesSection } from '../templates/TemplatesSection.jsx';

// Settings and plates load only when opened, keeping the first screen small.
const SettingsSheet = lazy(() => import('../settings/SettingsSheet.jsx').then(m => ({ default: m.SettingsSheet })));
const PlateSheet = lazy(() => import('../plate-calculator/PlateCalculatorView.jsx').then(m => ({ default: m.PlateSheet })));
const loadPlateLib = () => import('../../lib/plates.js');

export function WorkoutTab({ minimized = false, onMinimize, onResume }) {
  const {
    state,
    startDraft,
    startPlan,
    updateDraftDate,
    addExerciseToDraft,
    groupDraftSupersets,
    updateSetField,
    finishWorkout,
    discardDraft,
  } = useWorkoutStore();

  const [pickOpen, setPickOpen] = useState(false);
  const [ssSheet, setSsSheet] = useState({ open: false, initialIndex: null });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [plate, setPlate] = useState(null); // { exIndex, setIdx, value } or { standalone: true }
  const [plateSettings, setPlateSettings] = useState(null);
  const [now, setNow] = useState(() => Date.now());

  const d = state.draft;
  const running = !!(d && !d.id && d.started && !d.ended);
  useEffect(() => {
    if (!running || minimized) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running, minimized]);

  const todayPlan = useMemo(() => planFor(today(), state.plan, state.overrides).day, [state.plan, state.overrides]);

  const recentRepeats = useMemo(() => {
    const seen = new Set();
    const out = [];
    for (const w of [...state.workouts].sort(byDate).reverse()) {
      const names = [...new Set(w.ex.map(e => e.name))];
      const key = [...names].sort().join('|');
      if (!names.length || seen.has(key)) continue;
      seen.add(key);
      out.push({ w, names });
      if (out.length >= 3) break;
    }
    return out;
  }, [state.workouts]);

  const openPlate = async p => {
    if (!plateSettings) setPlateSettings((await loadPlateLib()).loadPlateSettings());
    setPlate(p);
  };
  const savePlates = async next => {
    setPlateSettings(next);
    (await loadPlateLib()).savePlateSettings(next);
  };

  const sheets = (
    <Suspense fallback={null}>
      {settingsOpen && (
        <SettingsSheet
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          plateSettings={plateSettings}
          onPlateSettings={savePlates}
          loadPlates={async () => { if (!plateSettings) setPlateSettings((await loadPlateLib()).loadPlateSettings()); }}
          onOpenPlates={() => { setSettingsOpen(false); openPlate({ standalone: true }); }}
        />
      )}
      {plate && plateSettings && (
        <PlateSheet
          open
          target={plate.value || ''}
          unit={state.unit}
          settings={plateSettings}
          onSettings={savePlates}
          onClose={() => setPlate(null)}
          onUse={plate.standalone ? undefined : v => updateSetField(plate.exIndex, plate.setIdx, 'w', v)}
        />
      )}
    </Suspense>
  );

  if (!d || minimized) {
    return (
      <>
        <div className="row head">
          <h1>Log</h1>
          <span className="head-right">
            <span className="muted">{niceDay(today())}</span>
            <button type="button" className="icon-btn" aria-label="Settings" onClick={() => setSettingsOpen(true)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
              </svg>
            </button>
          </span>
        </div>

        {todayPlan && (
          <div className="card">
            <p className="muted">Today's plan</p>
            <h2 style={{ marginTop: 4 }}>{todayPlan.label || 'Planned workout'}</h2>
            <p className="muted small">{todayPlan.ex.map(e => e.name).join(', ')}</p>
            <button type="button" className="btn primary" onClick={() => { startPlan(today()); onResume?.(); }}>
              Start planned workout
            </button>
          </div>
        )}

        <button type="button" className={`btn${todayPlan ? '' : ' primary'}`} onClick={() => { startDraft(); onResume?.(); }}>
          New Workout
        </button>

        {/* Mount point: templates (slice 1) */}
        {(state.templates || []).length > 0 && <TemplatesSection onOpenLog={onResume} />}

        {recentRepeats.length > 0 && (
          <>
            <p className="section">Recent Workouts</p>
            {recentRepeats.map(({ w, names }) => (
              <button key={w.id} type="button" className="card item" onClick={() => { startDraft(names, w.label || ''); onResume?.(); }}>
                <div>
                  <b>{w.label || names.slice(0, 3).join(', ')}</b>
                  <span className="muted">{niceDay(w.date)} · {w.ex.length} exercises</span>
                </div>
                <span className="muted">Repeat</span>
              </button>
            ))}
          </>
        )}
        {sheets}
      </>
    );
  }

  const blocks = exerciseBlocks(d.ex);
  const elapsed = d.started ? ((d.ended || now) - d.started) / 1000 : 0;

  return (
    <div className="active-workout" role="dialog" aria-modal="true" aria-label="Active workout">
      <div className="aw-head">
        <button type="button" className="icon-btn" aria-label="Minimize workout" onClick={onMinimize}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
        </button>
        <div className="aw-title">
          <b>{d.id ? 'Edit workout' : d.label || 'Workout'}</b>
          {d.started && !d.id && <span className="muted">{duration(elapsed)}</span>}
        </div>
        {d.ex.length > 0 ? (
          <button type="button" className="link" onClick={finishWorkout}>{d.id ? 'Save' : 'Finish'}</button>
        ) : <span className="icon-btn" />}
      </div>

      <div className="aw-body">
        <div className="row aw-date">
          <input type="date" aria-label="Workout date" value={d.date} max={today()} onChange={e => updateDraftDate(e.target.value)} />
        </div>

        <TimerCard draft={d} />

        {blocks.map(b =>
          b.type === 'ss' ? (
            <SupersetCard key={`ss-${b.g}-${b.items[0].i}`} block={b} onPlate={openPlate} />
          ) : (
            <ExerciseCard
              key={`ex-${b.items[0].i}-${b.items[0].ex.name}`}
              ex={b.items[0].ex}
              exIndex={b.items[0].i}
              onOpenSuperset={idx => setSsSheet({ open: true, initialIndex: idx })}
              onPlate={openPlate}
            />
          )
        )}

        <div className="two-btns">
          <button type="button" className="btn" onClick={() => setPickOpen(true)}>+ Add exercise</button>
          <button type="button" className="btn" onClick={() => setSsSheet({ open: true, initialIndex: null })}>Add superset</button>
        </div>
        <SessionNote />
        {d.ex.length > 0 && (
          <button type="button" className="btn primary" onClick={finishWorkout}>
            {d.id ? 'Save changes' : 'Finish workout'}
          </button>
        )}
        <button
          type="button"
          className="btn bad"
          onClick={() => { if (!d.ex.length || window.confirm('Discard this workout?')) discardDraft(); }}
        >
          {d.id ? 'Cancel editing' : 'Discard'}
        </button>
      </div>

      <RestBar draft={d} restAlert={state.restAlert} />

      <Suspense fallback={null}>
        {pickOpen && <ExercisePickerSheet open={pickOpen} onClose={() => setPickOpen(false)} onPick={addExerciseToDraft} />}
        {ssSheet.open && (
          <SupersetPickerSheet
            open={ssSheet.open}
            exercises={d.ex}
            initialIndex={ssSheet.initialIndex}
            onClose={() => setSsSheet({ open: false, initialIndex: null })}
            onConfirm={groupDraftSupersets}
          />
        )}
      </Suspense>
      {sheets}
    </div>
  );
}

export function ResumeBar({ onResume }) {
  const { state } = useWorkoutStore();
  const d = state.draft;
  if (!d) return null;
  const sets = d.ex.flatMap(e => e.sets);
  const done = sets.filter(s => s.done).length;
  return (
    <button type="button" className="resume-bar" onClick={onResume}>
      <b>{d.label || (d.id ? 'Editing workout' : 'Workout in progress')}</b>
      <span>{done}/{sets.length} sets · Resume</span>
    </button>
  );
}
