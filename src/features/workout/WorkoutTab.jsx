import { useMemo, useState } from 'react';
import { byDate, exerciseBlocks, planFor } from '../../lib/logic.js';
import { today, niceDay } from '../../lib/format.js';
import { useWorkoutStore } from '../../store/useWorkoutStore.jsx';
import { TimerCard } from './TimerCard.jsx';
import { ExerciseCard } from './ExerciseCard.jsx';
import { SupersetCard } from './SupersetCard.jsx';
import { ExercisePickerSheet } from './ExercisePickerSheet.jsx';
import { SupersetPickerSheet } from './SupersetPickerSheet.jsx';
import { SessionNote } from '../exercise-notes/ExerciseNoteBadge.jsx';
import { TemplatesSection } from '../templates/TemplatesSection.jsx';

export function WorkoutTab() {
  const {
    state,
    startDraft,
    startPlan,
    updateDraftDate,
    addExerciseToDraft,
    groupDraftSupersets,
    finishWorkout,
    discardDraft,
  } = useWorkoutStore();

  const [pickOpen, setPickOpen] = useState(false);
  const [ssSheet, setSsSheet] = useState({ open: false, initialIndex: null });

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

  if (!state.draft) {
    return (
      <>
        <div className="row head">
          <h1>Workout</h1>
          <span className="muted">{niceDay(today())}</span>
        </div>

        <button type="button" className="btn primary" onClick={() => startDraft()}>
          New Workout
        </button>

        {todayPlan && (
          <div className="card" style={{ marginTop: 12 }}>
            <p className="muted">Today's plan</p>
            <h2 style={{ marginTop: 4 }}>{todayPlan.label || 'Planned workout'}</h2>
            <p className="muted small">{todayPlan.ex.map(e => e.name).join(', ')}</p>
            <button type="button" className="btn" onClick={() => startPlan(today())}>
              Start planned workout
            </button>
          </div>
        )}

        <TemplatesSection />

        {recentRepeats.length > 0 && (
          <>
            <p className="section">Recent Workouts</p>
            {recentRepeats.map(({ w, names }) => (
              <button
                key={w.id}
                type="button"
                className="card item"
                onClick={() => startDraft(names, w.label || '')}
              >
                <div>
                  <b>{w.label || names.slice(0, 3).join(', ')}</b>
                  <span className="muted">{niceDay(w.date)} · {w.ex.length} exercises</span>
                </div>
                <span className="muted">Repeat</span>
              </button>
            ))}
          </>
        )}
      </>
    );
  }

  const d = state.draft;
  const blocks = exerciseBlocks(d.ex);

  return (
    <>
      <div className="row head">
        <h1>{d.id ? 'Edit workout' : d.label || 'Workout'}</h1>
        <input
          type="date"
          aria-label="Workout date"
          value={d.date}
          max={today()}
          onChange={e => updateDraftDate(e.target.value)}
        />
      </div>

      <TimerCard draft={d} />

      {blocks.map(b =>
        b.type === 'ss' ? (
          <SupersetCard key={`ss-${b.g}-${b.items[0].i}`} block={b} />
        ) : (
          <ExerciseCard
            key={`ex-${b.items[0].i}-${b.items[0].ex.name}`}
            ex={b.items[0].ex}
            exIndex={b.items[0].i}
            onOpenSuperset={idx => setSsSheet({ open: true, initialIndex: idx })}
          />
        )
      )}

      <button type="button" className="btn" onClick={() => setPickOpen(true)}>
        + Add exercise
      </button>
      <button
        type="button"
        className="btn"
        onClick={() => setSsSheet({ open: true, initialIndex: null })}
      >
        Add superset
      </button>
      <SessionNote />
      {d.ex.length > 0 && (
        <button type="button" className="btn primary" onClick={finishWorkout}>
          {d.id ? 'Save changes' : 'Finish workout'}
        </button>
      )}
      <button
        type="button"
        className="btn bad"
        onClick={() => {
          if (!d.ex.length || window.confirm('Discard this workout?')) discardDraft();
        }}
      >
        {d.id ? 'Cancel editing' : 'Discard'}
      </button>

      <ExercisePickerSheet
        open={pickOpen}
        onClose={() => setPickOpen(false)}
        onPick={addExerciseToDraft}
      />
      <SupersetPickerSheet
        open={ssSheet.open}
        exercises={d.ex}
        initialIndex={ssSheet.initialIndex}
        onClose={() => setSsSheet({ open: false, initialIndex: null })}
        onConfirm={groupDraftSupersets}
      />
    </>
  );
}
