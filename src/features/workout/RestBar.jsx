import { useEffect, useState } from 'react';
import { duration } from '../../lib/logic.js';

// Compact rest bar: countdown (or count-up when rest alert is off), −15s, +15s, Skip.
export function RestBar({ draft, restAlert }) {
  const [now, setNow] = useState(() => Date.now());
  const [adj, setAdj] = useState({ rest: null, sec: 0, skip: false });
  const active = !!(draft?.started && draft.rest && !draft.ended);

  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active, draft?.rest]);

  if (!active) return null;
  const a = adj.rest === draft.rest ? adj : { rest: draft.rest, sec: 0, skip: false };
  if (a.skip) return null;
  const elapsed = Math.max(0, Math.floor((now - draft.rest) / 1000));
  const target = restAlert ? restAlert + a.sec : 0;
  const left = target ? target - elapsed : null;
  const text = left === null ? `Rest ${duration(elapsed)}` : left >= 0 ? `Rest ${duration(left)}` : `Rest +${duration(-left)}`;
  const bump = d => setAdj({ rest: draft.rest, sec: a.sec + d, skip: false });

  return (
    <div className={`rest-bar${left !== null && left < 0 ? ' over' : ''}`} role="timer" aria-label="Rest timer">
      <button type="button" className="chip" onClick={() => bump(-15)} aria-label="Rest minus 15 seconds">−15s</button>
      <b>{text}</b>
      <button type="button" className="chip" onClick={() => bump(15)} aria-label="Rest plus 15 seconds">+15s</button>
      <button type="button" className="chip" onClick={() => setAdj({ rest: draft.rest, sec: a.sec, skip: true })}>Skip</button>
    </div>
  );
}
