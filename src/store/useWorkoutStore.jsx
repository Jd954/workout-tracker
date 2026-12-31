import { createContext, useContext, useState, useCallback, useMemo, useRef } from 'react';
import {
  EXERCISES,
  convert,
  num,
  validSet,
  lastSets,
  records,
  planFor,
  allSetsDone,
  duration,
  groupExercises,
  ungroupExercises,
  normalizeGroups,
} from '../lib/logic.js';
import {
  loadState,
  saveState,
  REST_OPTIONS,
} from '../lib/storage.js';
import { today } from '../lib/format.js';
import { adjustRest, quietUntilNow } from '../features/workout/restAlert.js';

const WorkoutContext = createContext(null);

const blankSet = () => ({ w: '', r: '', m: '', d: '', done: false });
const buzz = p => typeof navigator !== 'undefined' && navigator.vibrate && navigator.vibrate(p);

export function WorkoutProvider({ children }) {
  const initial = useMemo(() => loadState(), []);
  const [state, setState] = useState(initial.state);
  const loadFailedRef = useRef(initial.loadFailed);
  const [toastMsg, setToastMsg] = useState('');
  const toastTimerRef = useRef(null);

  const toast = useCallback(msg => {
    setToastMsg(msg);
    clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(''), 3500);
  }, []);

  const updateState = useCallback(updater => {
    setState(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      const res = saveState(next, { loadFailed: loadFailedRef.current });
      if (!res.ok) {
        toast(res.reason === 'load_failed'
          ? 'Saved data could not be read, so changes are not being saved'
          : 'Could not save: storage is full or blocked');
        return prev;
      }
      return next;
    });
  }, [toast]);

  const allExercises = useMemo(() => [...EXERCISES, ...state.custom], [state.custom]);

  const kindOf = useCallback(
    name => (allExercises.find(e => e.name === name) || { kind: 'weight' }).kind,
    [allExercises]
  );

  const shown = useCallback(
    (s, field, unit) => (field === 'w' ? convert(s.w, s.u, unit) : s[field]) ?? null,
    []
  );

  const getHint = useCallback((ex, setIdx, field, st = state) => {
    if (!st.draft) return null;
    const last = lastSets(st.workouts, ex.name, st.draft.date, st.draft.id);
    for (let j = setIdx - 1; j >= 0; j--) {
      const typed = ex.sets[j][field];
      if (typed === '') continue;
      const same = last && last.sets[j] && last.sets[setIdx] && shown(last.sets[j], field, st.unit) === num(typed);
      return same ? shown(last.sets[setIdx], field, st.unit) : num(typed);
    }
    if (ex.target && ex.target[field]) return ex.target[field];
    if (!last) return null;
    return shown(last.sets[Math.min(setIdx, last.sets.length - 1)], field, st.unit);
  }, [state, shown]);

  const resolveSet = useCallback((ex, setIdx, st = state) => {
    const out = { u: st.unit };
    for (const f of ['w', 'r', 'm', 'd']) {
      if (ex.sets[setIdx][f] === '') {
        const hint = getHint(ex, setIdx, f, st);
        out[f] = typeof hint === 'string' ? num((hint.match(/\d+/) || [])[0]) : hint;
      } else {
        out[f] = num(ex.sets[setIdx][f]);
      }
    }
    return out;
  }, [state, getHint]);

  const syncDraftTimer = (draft, notify) => {
    if (!draft || draft.id || !draft.started) return draft;
    const done = allSetsDone(draft.ex);
    if (done && !draft.ended) {
      const ended = Date.now();
      buzz([30, 60, 30]);
      notify?.(`All sets done. Workout time ${duration((ended - draft.started) / 1000)}`);
      return { ...draft, ended };
    }
    if (!done && draft.ended) return quietUntilNow({ ...draft, ended: null });
    return draft;
  };

  const makeDraftExercise = (st, name, setCount, target) => {
    const last = lastSets(st.workouts, name, today(), null);
    const kind = ([...EXERCISES, ...st.custom].find(e => e.name === name) || { kind: 'weight' }).kind;
    const count = setCount || (last ? last.sets.length : kind === 'cardio' ? 1 : 3);
    const ex = { name, sets: Array.from({ length: Math.min(20, Math.max(1, count)) }, blankSet) };
    if (target && Object.keys(target).length) ex.target = target;
    return ex;
  };

  const startDraft = useCallback((names = [], label = '') => {
    updateState(prev => ({
      ...prev,
      draft: {
        id: null,
        date: today(),
        at: Date.now(),
        rest: null,
        started: null,
        ended: null,
        label,
        ex: names.map(n => makeDraftExercise(prev, n)),
      },
    }));
  }, [updateState]);

  const startPlan = useCallback((date = today()) => {
    updateState(prev => {
      const p = planFor(date, prev.plan, prev.overrides).day;
      if (!p) return prev;
      const ex = p.ex.map(e => {
        const t = {};
        for (const f of ['sets', 'w', 'r', 'm', 'd']) {
          if (f === 'r' && typeof e.r === 'string' && /^\d+-\d+$/.test(e.r.trim())) t.r = e.r.trim();
          else if (num(e[f])) t[f] = num(e[f]);
        }
        return makeDraftExercise(prev, e.name, num(e.sets) >= 1 ? Math.round(num(e.sets)) : null, t);
      });
      return {
        ...prev,
        draft: { id: null, date: today(), at: Date.now(), rest: null, started: null, ended: null, label: p.label, ex },
      };
    });
  }, [updateState]);

  const startFromTemplate = useCallback(template => {
    if (!template) return;
    updateState(prev => {
      const ex = template.ex.map(e => {
        const base = makeDraftExercise(prev, e.name, e.sets, e.target);
        return e.g && e.n ? { ...base, g: e.g, n: e.n } : base;
      });
      return {
        ...prev,
        draft: { id: null, date: today(), at: Date.now(), rest: null, started: null, ended: null, label: template.name, ex },
      };
    });
  }, [updateState]);

  const updateDraftDate = useCallback(date => {
    updateState(prev => prev.draft ? { ...prev, draft: { ...prev.draft, date } } : prev);
  }, [updateState]);

  const startWorkoutTimer = useCallback(() => {
    updateState(prev => {
      if (!prev.draft || prev.draft.started) return prev;
      buzz(15);
      return { ...prev, draft: { ...prev.draft, started: Date.now() } };
    });
  }, [updateState]);

  const cycleRestAlert = useCallback(() => {
    updateState(prev => {
      const idx = REST_OPTIONS.indexOf(prev.restAlert);
      const next = REST_OPTIONS[(idx + 1) % REST_OPTIONS.length];
      return { ...prev, restAlert: next };
    });
  }, [updateState]);

  const addExerciseToDraft = useCallback(name => {
    updateState(prev => {
      if (!prev.draft) return prev;
      const ex = [...prev.draft.ex, makeDraftExercise(prev, name)];
      return { ...prev, draft: syncDraftTimer({ ...prev.draft, ex }) };
    });
  }, [updateState]);

  const removeExerciseFromDraft = useCallback(exIdx => {
    updateState(prev => {
      if (!prev.draft) return prev;
      const ex = normalizeGroups(prev.draft.ex.filter((_, i) => i !== exIdx));
      return { ...prev, draft: syncDraftTimer({ ...prev.draft, ex }, toast) };
    });
  }, [updateState, toast]);

  const addSetToDraft = useCallback(exIdx => {
    updateState(prev => {
      if (!prev.draft) return prev;
      const ex = prev.draft.ex.map((e, i) => i === exIdx ? { ...e, sets: [...e.sets, blankSet()] } : e);
      return { ...prev, draft: syncDraftTimer({ ...prev.draft, ex }) };
    });
  }, [updateState]);

  const removeSetFromDraft = useCallback((exIdx, setIdx) => {
    updateState(prev => {
      if (!prev.draft) return prev;
      const ex = prev.draft.ex.map((e, i) => {
        if (i !== exIdx || e.sets.length <= 1) return e;
        return { ...e, sets: e.sets.filter((_, j) => j !== setIdx) };
      });
      return { ...prev, draft: syncDraftTimer({ ...prev.draft, ex }, toast) };
    });
  }, [updateState, toast]);

  const updateSetField = useCallback((exIdx, setIdx, field, value) => {
    updateState(prev => {
      if (!prev.draft) return prev;
      const ex = prev.draft.ex.map((e, i) => {
        if (i !== exIdx) return e;
        const sets = e.sets.map((s, j) => j === setIdx ? { ...s, [field]: value } : s);
        return { ...e, sets };
      });
      return { ...prev, draft: { ...prev.draft, ex } };
    });
  }, [updateState]);

  const toggleSetDone = useCallback((exIdx, setIdx) => {
    updateState(prev => {
      if (!prev.draft) return prev;
      const targetEx = prev.draft.ex[exIdx];
      if (!targetEx) return prev;
      const curSet = targetEx.sets[setIdx];
      const nextDone = !curSet.done;
      const kind = ([...EXERCISES, ...prev.custom].find(e => e.name === targetEx.name) || { kind: 'weight' }).kind;
      let nextSet = { ...curSet, done: nextDone };

      if (nextDone) {
        const resolved = resolveSet(targetEx, setIdx, prev);
        if (!validSet(kind, resolved)) {
          toast('Enter a weight and reps first');
          return prev;
        }
        // Fill empty inputs with resolved hint values so they stay visible once ticked
        for (const f of ['w', 'r', 'm', 'd']) {
          if (nextSet[f] === '' && resolved[f] !== null && resolved[f] !== undefined) {
            nextSet[f] = String(resolved[f]);
          }
        }
        buzz(15);
      }

      const ex = prev.draft.ex.map((e, i) =>
        i === exIdx ? { ...e, sets: e.sets.map((s, j) => j === setIdx ? nextSet : s) } : e
      );
      // Ticking starts a rest. Unticking that same set takes it back.
      const now = Date.now();
      if (nextDone) nextSet.tickedAt = now;
      const rest = nextDone ? { rest: now, restAdd: 0, restSkip: false } : curSet.tickedAt === prev.draft.rest ? { rest: null } : {};
      const started = nextDone && !prev.draft.started && !prev.draft.id ? now : prev.draft.started;
      const draft = syncDraftTimer({ ...prev.draft, ...rest, ex, started }, toast);
      return { ...prev, draft };
    });
  }, [updateState, resolveSet, toast]);

  const changeDraft = useCallback(change => {
    updateState(prev => (prev.draft ? { ...prev, draft: change(prev.draft, prev) } : prev));
  }, [updateState]);
  const changeRest = useCallback(sec => changeDraft((d, s) => adjustRest(d, s.restAlert, sec)), [changeDraft]);
  const skipRest = useCallback(() => changeDraft(d => ({ ...d, restSkip: true })), [changeDraft]);
  const restAlerted = useCallback(due => changeDraft(d => ({ ...d, restAlerted: due })), [changeDraft]);

  const groupDraftSupersets = useCallback(indexes => {
    updateState(prev => {
      if (!prev.draft) return prev;
      return { ...prev, draft: { ...prev.draft, ex: groupExercises(prev.draft.ex, indexes) } };
    });
  }, [updateState]);

  const ungroupDraftSuperset = useCallback(letter => {
    updateState(prev => {
      if (!prev.draft) return prev;
      return { ...prev, draft: { ...prev.draft, ex: ungroupExercises(prev.draft.ex, letter) } };
    });
  }, [updateState]);

  const finishWorkout = useCallback(() => {
    let savedOk = false;
    updateState(prev => {
      const d = prev.draft;
      if (!d) return prev;
      const end = d.ended || Date.now(); // before the question below, which can stay open for a while
      const kOf = name => ([...EXERCISES, ...prev.custom].find(e => e.name === name) || { kind: 'weight' }).kind;
      const ex = [];
      let skipped = 0;
      for (const e of d.ex) {
        const k = kOf(e.name);
        const sets = e.sets
          .map((s, j) => [s, resolveSet(e, j, prev)])
          .filter(([s, r]) => (s.done || s.r !== '' || s.m !== '' || s.d !== '') && validSet(k, r))
          .map(([, r]) => r);
        if (sets.length) {
          ex.push({ name: e.name, ...(e.g && e.n ? { g: e.g, n: e.n } : {}), sets });
        } else {
          skipped++;
        }
      }
      if (!ex.length) {
        toast('Log at least one set before finishing');
        return prev;
      }
      if (skipped && typeof window !== 'undefined' && !window.confirm(`${skipped} exercise${skipped > 1 ? 's have' : ' has'} no logged sets and won't be saved. Finish anyway?`)) {
        return prev;
      }
      const dur = d.started ? Math.max(1, Math.floor((end - d.started) / 1000)) : undefined;
      const w = {
        id: d.id || `w-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        date: d.date,
        at: d.at || Date.now(),
        ...(dur ? { dur } : {}),
        ...(d.label ? { label: d.label } : {}),
        ...(typeof d.note === 'string' && d.note.trim() ? { note: d.note.trim() } : {}),
        ex: normalizeGroups(ex),
      };
      const workouts = d.id
        ? prev.workouts.map(x => x.id === d.id ? w : x)
        : [...prev.workouts, w];
      const prs = records(workouts, w, kOf, prev.unit);
      toast(prs.length ? `Saved. New best: ${prs.join(', ')}` : 'Workout saved');
      savedOk = true;
      return { ...prev, workouts, draft: null };
    });
    return savedOk;
  }, [updateState, resolveSet, toast]);

  const discardDraft = useCallback(() => {
    updateState(prev => ({ ...prev, draft: null }));
  }, [updateState]);

  const addCustomExercise = useCallback((name, kind = 'weight') => {
    const clean = name.trim().slice(0, 60);
    if (!clean) return false;
    updateState(prev => {
      if ([...EXERCISES, ...prev.custom].some(e => e.name.toLowerCase() === clean.toLowerCase())) return prev;
      return { ...prev, custom: [...prev.custom, { name: clean, kind }] };
    });
    return true;
  }, [updateState]);

  // Settings & cross-slice mutators
  const setUnit = useCallback(unit => updateState(prev => ({ ...prev, unit: unit === 'kg' ? 'kg' : 'lb' })), [updateState]);
  const setRestAlert = useCallback(sec => updateState(prev => ({ ...prev, restAlert: Number(sec) || 0, draft: prev.draft && quietUntilNow(prev.draft) })), [updateState]);

  const saveTemplate = useCallback(tpl => {
    updateState(prev => {
      const exists = prev.templates.some(t => t.id === tpl.id);
      const item = { ...tpl, id: tpl.id || `tpl-${Date.now()}`, updatedAt: Date.now() };
      return {
        ...prev,
        templates: exists ? prev.templates.map(t => t.id === item.id ? item : t) : [item, ...prev.templates],
      };
    });
  }, [updateState]);

  const deleteTemplate = useCallback(id => {
    updateState(prev => ({ ...prev, templates: prev.templates.filter(t => t.id !== id) }));
  }, [updateState]);

  const addBodyMetric = useCallback(entry => {
    updateState(prev => ({
      ...prev,
      bodyMetrics: prev.bodyMetrics.some(m => m.id === entry.id) ? prev.bodyMetrics.map(m => m.id === entry.id ? entry : m) : [{ ...entry, id: entry.id || `bm-${Date.now()}` }, ...prev.bodyMetrics],
    }));
  }, [updateState]);

  const deleteBodyMetric = useCallback(id => {
    updateState(prev => ({ ...prev, bodyMetrics: prev.bodyMetrics.filter(m => m.id !== id) }));
  }, [updateState]);

  const setExerciseNote = useCallback((name, note) => {
    updateState(prev => {
      const next = { ...prev.exerciseNotes };
      if (note && note.trim()) next[name] = note.trim().slice(0, 500);
      else delete next[name];
      return { ...prev, exerciseNotes: next };
    });
  }, [updateState]);

  const savePlanDay = useCallback((dayIndex, dayObj) => {
    updateState(prev => {
      const plan = prev.plan.map((d, i) => i === dayIndex ? dayObj : d);
      return { ...prev, plan, planChanged: true };
    });
  }, [updateState]);

  const saveOverride = useCallback((date, overrideObj) => {
    updateState(prev => {
      const overrides = { ...prev.overrides };
      if (overrideObj) overrides[date] = overrideObj;
      else delete overrides[date];
      return { ...prev, overrides, planChanged: true };
    });
  }, [updateState]);

  const saveNamedPlan = useCallback(namedPlan => {
    updateState(prev => {
      const item = { ...namedPlan, id: namedPlan.id || `plan-${Date.now()}`, createdAt: namedPlan.createdAt || Date.now() };
      const exists = prev.plans.some(p => p.id === item.id);
      return {
        ...prev,
        plans: exists ? prev.plans.map(p => p.id === item.id ? item : p) : [item, ...prev.plans],
      };
    });
  }, [updateState]);

  const deleteNamedPlan = useCallback(id => {
    updateState(prev => ({ ...prev, plans: prev.plans.filter(p => p.id !== id) }));
  }, [updateState]);

  const importWorkouts = useCallback(list => {
    updateState(prev => ({ ...prev, workouts: [...prev.workouts, ...list] }));
  }, [updateState]);

  const deleteWorkout = useCallback(id => {
    updateState(prev => ({ ...prev, workouts: prev.workouts.filter(w => w.id !== id) }));
  }, [updateState]);

  const exportBackupData = useCallback(() => {
    const data = exportBackup(state);
    updateState(prev => ({ ...prev, lastBackup: today(), planChanged: false }));
    return data;
  }, [state, updateState]);

  const restoreBackupData = useCallback(raw => {
    const next = restoreBackup(raw, state);
    updateState(next);
    toast(`Restored ${next.workouts.length} workouts`);
    return next;
  }, [state, updateState, toast]);

  const value = useMemo(() => ({
    state,
    updateState,
    allExercises,
    kindOf,
    getHint,
    resolveSet,
    toast,
    toastMsg,
    startDraft,
    startPlan,
    startFromTemplate,
    updateDraftDate,
    startWorkoutTimer,
    cycleRestAlert,
    addExerciseToDraft,
    removeExerciseFromDraft,
    addSetToDraft,
    removeSetFromDraft,
    updateSetField,
    toggleSetDone,
    changeRest,
    skipRest,
    restAlerted,
    groupDraftSupersets,
    ungroupDraftSuperset,
    finishWorkout,
    discardDraft,
    addCustomExercise,
    setUnit,
    setRestAlert,
    saveTemplate,
    deleteTemplate,
    addBodyMetric,
    deleteBodyMetric,
    setExerciseNote,
    savePlanDay,
    saveOverride,
    saveNamedPlan,
    deleteNamedPlan,
    importWorkouts,
    deleteWorkout,
  }), [
    state, allExercises, kindOf, getHint, resolveSet, toast, toastMsg,
    startDraft, startPlan, startFromTemplate, updateDraftDate, startWorkoutTimer,
    cycleRestAlert, addExerciseToDraft, removeExerciseFromDraft, addSetToDraft,
    removeSetFromDraft, updateSetField, toggleSetDone, changeRest, skipRest, restAlerted, groupDraftSupersets,
    ungroupDraftSuperset, finishWorkout, discardDraft, addCustomExercise,
    setUnit, setRestAlert, saveTemplate, deleteTemplate, addBodyMetric,
    deleteBodyMetric, setExerciseNote, savePlanDay, saveOverride, saveNamedPlan,
    deleteNamedPlan, importWorkouts, deleteWorkout,
  ]);

  return <WorkoutContext.Provider value={value}>{children}</WorkoutContext.Provider>;
}

export function useWorkoutStore() {
  const ctx = useContext(WorkoutContext);
  if (!ctx) throw new Error('useWorkoutStore must be used inside WorkoutProvider');
  return ctx;
}
