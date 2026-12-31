// Owned by slice: templates
import { useState } from 'react';
import { BottomSheet } from '../../components/BottomSheet.jsx';
import { ExercisePickerSheet } from '../workout/ExercisePickerSheet.jsx';
import { useWorkoutStore } from '../../store/useWorkoutStore.jsx';

const fromWorkout = (w, name) => ({
  name: (name || w.label || 'Workout').slice(0, 60),
  ex: w.ex.map(e => ({
    name: e.name,
    sets: Math.max(1, e.sets.length),
    ...(e.g && e.n ? { g: e.g, n: e.n } : {}),
  })),
});

export function TemplatesPanel({ onOpenLog }) {
  const { state, startFromTemplate, saveTemplate, deleteTemplate, toast } = useWorkoutStore();
  const templates = state.templates || [];
  const [menu, setMenu] = useState(null);
  const [edit, setEdit] = useState(null);
  const [pick, setPick] = useState(false);

  const start = t => {
    if (state.draft && !window.confirm('You have a workout in progress. Discard it and start this template?')) return;
    startFromTemplate(t);
    if (onOpenLog) onOpenLog();
    else toast('Started ' + t.name + '.');
  };

  const saveEdit = () => {
    const name = edit.name.trim();
    if (!name) return toast('Name the template');
    if (!edit.ex.length) return toast('Add at least one exercise');
    saveTemplate({ ...edit, name: name.slice(0, 60) });
    setEdit(null);
    toast('Template saved');
  };

  return (
    <>
      <div className="row section">
        <p className="section" style={{ margin: 0 }}>Templates</p>
        <button type="button" className="link" onClick={() => setEdit({ name: '', ex: [] })}>New template</button>
      </div>

      {state.draft && state.draft.ex.length > 0 && (
        <button type="button" className="btn" onClick={() => {
          saveTemplate(fromWorkout(state.draft, state.draft.label || 'Workout'));
          toast('Saved current workout as a template');
        }}>Save current workout as template</button>
      )}
      {!state.draft && state.workouts.length > 0 && (
        <button type="button" className="btn" onClick={() => {
          const last = [...state.workouts].sort((a, b) => b.date.localeCompare(a.date) || (b.at || 0) - (a.at || 0))[0];
          saveTemplate(fromWorkout(last));
          toast('Saved last workout as a template');
        }}>Save last workout as template</button>
      )}

      {templates.length === 0 ? (
        <div className="card"><p className="muted">No templates yet. Make one, or save a workout.</p></div>
      ) : templates.map(t => (
        <div className="card" key={t.id}>
          <div className="row">
            <div>
              <b>{t.name}</b>
              <p className="muted small">{t.ex.length} exercises · {t.ex.slice(0, 3).map(e => e.name).join(', ')}</p>
            </div>
            <button type="button" className="link" aria-label={'More for ' + t.name} onClick={() => setMenu(t)}>⋯</button>
          </div>
          <button type="button" className="btn primary" onClick={() => start(t)}>Start</button>
        </div>
      ))}

      <BottomSheet open={!!menu} title={menu ? menu.name : 'Template'} onClose={() => setMenu(null)}>
        {menu && (
          <>
            <button type="button" className="btn" onClick={() => { setEdit({ ...menu, ex: menu.ex.map(e => ({ ...e })) }); setMenu(null); }}>Edit</button>
            <button type="button" className="btn" onClick={() => {
              saveTemplate({ ...menu, id: undefined, name: (menu.name + ' copy').slice(0, 60), ex: menu.ex.map(e => ({ ...e })) });
              setMenu(null);
              toast('Template duplicated');
            }}>Duplicate</button>
            <button type="button" className="btn bad" onClick={() => {
              if (!window.confirm('Delete ' + menu.name + '?')) return;
              deleteTemplate(menu.id);
              setMenu(null);
              toast('Template deleted');
            }}>Delete</button>
          </>
        )}
      </BottomSheet>

      <BottomSheet open={!!edit} title={edit && edit.id ? 'Edit template' : 'New template'} onClose={() => setEdit(null)}>
        {edit && (
          <>
            <input type="text" className="wide" maxLength={60} value={edit.name} placeholder="Template name" aria-label="Template name"
              onChange={e => setEdit({ ...edit, name: e.target.value })} />
            {edit.ex.map((e, i) => (
              <div className="row" key={i} style={{ marginBottom: 8 }}>
                <span>{e.g ? e.g + e.n + ' ' : ''}{e.name}</span>
                <span className="row" style={{ gap: 8 }}>
                  <input inputMode="numeric" aria-label={e.name + ' sets'} value={e.sets} style={{ width: 56, textAlign: 'center' }}
                    onChange={ev => setEdit({ ...edit, ex: edit.ex.map((x, j) => j === i ? { ...x, sets: ev.target.value } : x) })} />
                  <button type="button" className="link bad" aria-label={'Remove ' + e.name}
                    onClick={() => setEdit({ ...edit, ex: edit.ex.filter((_, j) => j !== i) })}>✕</button>
                </span>
              </div>
            ))}
            <button type="button" className="btn" onClick={() => setPick(true)}>+ Add exercise</button>
            <button type="button" className="btn primary" onClick={saveEdit}>Save template</button>
          </>
        )}
      </BottomSheet>

      <ExercisePickerSheet open={pick} onClose={() => setPick(false)} onPick={name => {
        setEdit(cur => cur ? { ...cur, ex: [...cur.ex, { name, sets: 3 }] } : cur);
      }} />
    </>
  );
}
