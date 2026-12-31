import { useState } from 'react';
import { useWorkoutStore } from '../../store/useWorkoutStore.jsx';
import { BottomSheet } from '../../components/BottomSheet.jsx';
import { fmt, niceDay, today } from '../../lib/format.js';
import { Choice, Trend } from '../progress/Charts.jsx';
import { BODY, bodyUnit, bodyValue, newest, bodySeries, bodyForm, parseBody } from './body.js';
import '../progress/progress.css';

const keys = Object.keys(BODY);

function Editor({ entry, onClose }) {
  const { state, addBodyMetric, deleteBodyMetric, toast } = useWorkoutStore();
  const unit = state.unit;
  const [form, setForm] = useState(() => bodyForm(entry, unit, today()));
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(false);
  const set = k => e => { setError(''); setForm(f => ({ ...f, [k]: e.target.value })); }
  const field = k => (
    <label key={k}>{BODY[k]} ({bodyUnit(k, unit)})
      <input type="text" inputMode="decimal" autoComplete="off" value={form[k]} onChange={set(k)} />
    </label>
  );
  const save = e => {
    e.preventDefault();
    const result = parseBody(form, unit, today(), entry);
    if (result.error) { setError(result.error); return; }
    if (entry) addBodyMetric(result.entry);
    else addBodyMetric({ ...result.entry, id: `bm-${Date.now()}-${Math.random().toString(36).slice(2, 7)}` });
    toast(entry ? 'Entry updated' : 'Entry saved');
    onClose();
  };
  return (
    <BottomSheet open title={entry ? 'Edit body entry' : 'Log body entry'} onClose={onClose}>
      <form className="pg pg-form" onSubmit={save} noValidate>
        {field('weight')}
        <label>Date<input type="date" required value={form.date} max={today()} onChange={set('date')} /></label>
        <details open={!!entry && keys.slice(1).some(k => entry[k] != null)}>
          <summary>More measurements</summary>
          <div className="pg-grid">{keys.slice(1).map(field)}</div>
        </details>
        <label>Note (optional)<input type="text" maxLength={200} value={form.note} onChange={set('note')} /></label>
        {error && <p className="bad" role="alert">{error}</p>}
        <button type="submit" className="btn primary">Save</button>
        {entry && (confirm ? <div className="pg-grid">
          <button type="button" className="btn" onClick={() => setConfirm(false)}>Keep entry</button>
          <button type="button" className="btn bad" onClick={() => { deleteBodyMetric(entry.id); toast('Entry deleted'); onClose(); }}>Delete</button>
        </div> : <button type="button" className="btn bad" onClick={() => setConfirm(true)}>Delete entry</button>)}
      </form>
    </BottomSheet>
  );
}

export function BodyMetricsView({ onBack, embedded = false }) {
  const { state, setUnit } = useWorkoutStore();
  const unit = state.unit;
  const [key, setKey] = useState('weight');
  const [editing, setEditing] = useState(null);
  const [limit, setLimit] = useState(20);
  const entries = newest(state.bodyMetrics);
  const points = bodySeries(entries, key, unit);
  const close = () => setEditing(null);
  return (
    <div className="pg">
      {!embedded && <div className="row head"><h1>Body & Measurements</h1>{onBack && <button type="button" className="link" onClick={onBack}>Back</button>}</div>}
      <section className="card">
        <div className="row">
          <h2>{BODY[key]}</h2>
          <button type="button" className="btn primary pg-log" onClick={() => setEditing({})}>+ Log</button>
        </div>
        <Choice label="Body metric" chips options={Object.entries(BODY)} value={key} onChange={setKey} />
        {points.length ? <Trend key={key + unit + entries.length} points={points} unit={bodyUnit(key, unit)} label={BODY[key]} />
          : <p className="muted pg-empty">No {key === 'bodyFat' ? 'body fat' : BODY[key].toLowerCase()} entries yet. Tap + Log to add one.</p>}
      </section>
      <div className="row pg-entries">
        <h2>Entries</h2>
        <div className="pg-units"><Choice label="Units" options={[['lb', 'lb · in'], ['kg', 'kg · cm']]} value={unit} onChange={setUnit} /></div>
      </div>
      <section className="card">
        {!entries.length && <p className="muted">Your body weight and measurements will appear here.</p>}
        {entries.slice(0, limit).map(m => (
          <button type="button" className="list-row pg-entry" key={m.id} onClick={() => setEditing({ entry: m })} aria-label={`Edit entry for ${niceDay(m.date)}`}>
            <span>
              <b>{niceDay(m.date)}</b>
              <span className="pg-values">{keys.filter(k => m[k] != null).map(k =>
                `${k === 'weight' ? '' : BODY[k] + ' '}${fmt(bodyValue(m, k, unit))}${k === 'bodyFat' ? '' : ' '}${bodyUnit(k, unit)}`).join(' · ')}</span>
              {m.note && <span className="muted pg-note">{m.note}</span>}
            </span>
            <span className="muted" aria-hidden="true">›</span>
          </button>
        ))}
        {entries.length > limit && <button type="button" className="btn" onClick={() => setLimit(l => l + 20)}>Show more</button>}
      </section>
      {editing && <Editor entry={editing.entry} onClose={close} />}
    </div>
  );
}

export default BodyMetricsView;
