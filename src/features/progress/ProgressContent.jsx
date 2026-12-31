import { useMemo, useState } from 'react';
import { useWorkoutStore } from '../../store/useWorkoutStore.jsx';
import { weekStreak, weeklyCounts } from '../../lib/logic.js';
import { fmt, niceDay, setsText, today } from '../../lib/format.js';
import { BodyMetricsView } from '../body-metrics/BodyContent.jsx';
import { Choice, Trend, Weeks } from './Charts.jsx';
import { exerciseNames, liftData, metricUnit } from './progress.js';

const short = { month: 'short', day: 'numeric' };

function Sessions({ points, kind, unit, label }) {
  const [open, setOpen] = useState(false);
  return (
    <details onToggle={e => setOpen(e.currentTarget.open)}>
      <summary>See every session</summary>
      {open && [...points].reverse().map(p => (
        <div className="list-row" key={p.date}>
          <div><b>{niceDay(p.date, short)}</b><div className="muted">{setsText(kind, p.sets, unit)}</div></div>
          <span title={label}>{fmt(p.value)}</span>
        </div>
      ))}
    </details>
  );
}

function Lifts() {
  const { state, kindOf } = useWorkoutStore();
  const ws = state.workouts, unit = state.unit, day = today();
  const names = useMemo(() => exerciseNames(ws), [ws]);
  const [picked, setPicked] = useState(null);
  const [chosen, setChosen] = useState('e1rm');
  const [range, setRange] = useState('90');
  const name = names.includes(picked) ? picked : names[0];
  const kind = name ? kindOf(name) : 'weight';
  const data = useMemo(() => name ? liftData(ws, name, kind, chosen, range, unit, day) : null,
    [ws, name, kind, chosen, range, unit, day]);
  const weeks = weeklyCounts(ws, day, 12);

  if (!ws.length) return <div className="card"><p>Your charts appear here after your first workout.</p></div>;
  const mu = data && metricUnit(data.id, unit);
  return (
    <>
      <div className="pg-tiles">
        {[[weeks[11].count, 'This week'], [weekStreak(ws, day), 'Week streak'], [fmt(ws.length), 'All workouts']].map(([v, l]) =>
          <div className="card" key={l}><p className="muted">{l}</p><p className="pg-big">{v}</p></div>)}
      </div>
      {data && <>
        <section className="card">
          <select className="wide" aria-label="Exercise" value={name} onChange={e => setPicked(e.target.value)}>
            {names.map(n => <option key={n} value={n}>{n}</option>)}
          </select>
          <Choice label="Metric" chips options={data.metrics.map(([k, l]) => [k, k === 'e1rm' ? 'Est. 1RM' : l])} value={data.id} onChange={setChosen} />
          <Choice label="Date range" options={[['30', '1M'], ['90', '3M'], ['365', '1Y'], ['all', 'All']]} value={range} onChange={setRange} />
          {data.points.length ? <>
            <Trend key={name + data.id + range + unit} points={data.points} unit={mu} label={name} lift />
            <Sessions key={'s' + name} points={data.points} kind={kind} unit={unit} label={data.metrics.find(m => m[0] === data.id)[1]} />
          </> : <p className="muted pg-empty">Nothing logged in this period. Try a longer one.</p>}
        </section>
        <section className="card">
          <div className="row"><h2>Personal records</h2><span className="muted">All time</span></div>
          {data.records.filter(r => r.best).map(r => (
            <div className="list-row" key={r.key}>
              <div>{r.label}<div className="muted">{niceDay(r.best.date, short)}</div></div>
              <b>{fmt(r.best.value)} {metricUnit(r.key, unit)}</b>
            </div>
          ))}
        </section>
      </>}
      <Weeks data={weeks} />
    </>
  );
}

export default function ProgressContent() {
  const [segment, setSegment] = useState('lifts');
  return (
    <div className="pg">
      <div className="row head"><h1>Progress</h1></div>
      <div className="pg-space"><Choice label="Progress view" options={[['lifts', 'Lifts'], ['body', 'Body']]} value={segment} onChange={setSegment} /></div>
      {segment === 'lifts' ? <Lifts /> : <BodyMetricsView embedded />}
    </div>
  );
}
