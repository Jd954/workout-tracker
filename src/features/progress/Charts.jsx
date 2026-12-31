import { useState } from 'react';
import { parseDay } from '../../lib/logic.js';
import { fmt, niceDay } from '../../lib/format.js';
import { scale } from './progress.js';

const short = { month: 'short', day: 'numeric' };
const axis = v => Math.abs(v) >= 10000 ? fmt(v / 1000) + 'k' : fmt(v);

export function Choice({ options, value, onChange, label, chips = false }) {
  return (
    <div className={chips ? 'pg-chips' : 'seg pg-seg'} role="group" aria-label={label}>
      {options.map(([k, text]) =>
        <button type="button" key={k} className={chips ? 'chip' : ''} aria-pressed={value === k} onClick={() => onChange(k)}>{text}</button>)}
    </div>
  );
}

export function Change({ points, unit, lift = false }) {
  if (points.length < 2) return <p className="muted">Log this again to see a trend.</p>;
  const first = points[0], last = points[points.length - 1];
  const d = Number((last.value - first.value).toFixed(1));
  const since = niceDay(first.date, short);
  return <p className="muted">{d === 0 ? 'No change' :
    <span className={lift && d > 0 ? 'up' : ''}>{d > 0 ? '▲ Up' : '▼ Down'} {fmt(Math.abs(d))} {unit}{lift && first.value ? ` (${fmt(Math.abs(d) / first.value * 100)}%)` : ''}</span>} since {since}</p>;
}

export function Trend({ points, unit, label, lift = false }) {
  const [selected, setSelected] = useState(null);
  if (!points.length) return null;
  const n = points.length - 1;
  const active = selected !== null && selected <= n ? selected : null;
  const shown = points[active ?? n];
  const t = scale(points), lo = t[0], hi = t[t.length - 1];
  const times = points.map(p => parseDay(p.date).getTime());
  const span = times[n] - times[0];
  const x = i => span ? 56 + (times[i] - times[0]) / span * 270 : 191;
  const y = v => 170 - (v - lo) / (hi - lo) * 156;
  const pick = e => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width * 340;
    setSelected(points.reduce((b, _, i) => Math.abs(x(i) - px) < Math.abs(x(b) - px) ? i : b, 0));
  };
  return (
    <div className="pg-trend">
      <p className="pg-big">{fmt(shown.value)} <span className="muted">{unit}, {active === null ? 'latest' : niceDay(shown.date, short)}</span></p>
      <Change points={points} unit={unit} lift={lift} />
      <svg viewBox="0 0 340 200" role="img" aria-label={`${label} over time, latest ${fmt(points[n].value)} ${unit}`} onClick={pick}>
        {t.map(v => <g key={v}>
          <line x1="48" x2="334" y1={y(v)} y2={y(v)} stroke="var(--grid)" />
          <text x="40" y={y(v) + 4} textAnchor="end">{axis(v)}</text>
        </g>)}
        <path d={points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`).join('')} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {points.map((p, i) => (points.length <= 20 || i === n || i === active) &&
          <circle key={i} cx={x(i)} cy={y(p.value)} r={i === (active ?? n) ? 5 : 3.5} fill="var(--accent)" stroke="var(--card)" strokeWidth="2" />)}
        {n > 0 && span > 0 && <text x="48" y="194">{niceDay(points[0].date, short)}</text>}
        <text x={span ? 332 : 170} y="194" textAnchor={span ? 'end' : 'middle'}>{niceDay(points[n].date, short)}</text>
      </svg>
    </div>
  );
}

export function Weeks({ data }) {
  const [sel, setSel] = useState(null);
  const max = Math.max(1, ...data.map(d => d.count));
  const current = sel === null ? null : data[sel];
  return (
    <section className="card">
      <div className="row"><h2>Workouts per week</h2><span className="muted">{current ? `${niceDay(current.week, short)}: ${current.count}` : 'Last 12 weeks'}</span></div>
      <svg viewBox="0 0 340 120" role="img" aria-label={`Workouts per week, last 12 weeks: ${data.map(d => d.count).join(', ')}`} className="pg-weeks">
        {data.map((d, i) => {
          const h = d.count / max * 68;
          return <g key={d.week} onClick={() => setSel(i)}>
            <rect x={i * 340 / 12} y="0" width={340 / 12} height="100" fill="transparent"><title>{niceDay(d.week, short)}: {d.count}</title></rect>
            <rect x={i * 340 / 12 + 5} y={88 - h} width={340 / 12 - 10} height={h} rx="3" fill="var(--accent)" opacity={sel === null || sel === i ? 1 : .45} pointerEvents="none" />
            {d.count > 0 && <text x={(i + .5) * 340 / 12} y={82 - h} textAnchor="middle" pointerEvents="none">{d.count}</text>}
          </g>;
        })}
        <line x1="0" x2="340" y1="89" y2="89" stroke="var(--grid)" />
        <text x="0" y="114">{niceDay(data[0].week, short)}</text>
        <text x="340" y="114" textAnchor="end">This week</text>
      </svg>
    </section>
  );
}
