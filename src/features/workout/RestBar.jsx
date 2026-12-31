import { duration } from '../../lib/logic.js';
import { useClock } from '../../lib/useClock.js';
import { useWorkoutStore } from '../../store/useWorkoutStore.jsx';
import { isResting, restTarget } from './restAlert.js';

// Compact rest bar: countdown (or count-up when rest alert is off), −15s, +15s, Skip.
export function RestBar({ draft, restAlert }) {
  const { changeRest, skipRest } = useWorkoutStore();
  const active = isResting(draft);
  const now = useClock(draft?.rest, active);

  if (!active) return null;
  const elapsed = Math.max(0, Math.floor((now - draft.rest) / 1000));
  const target = restTarget(draft, restAlert);
  const left = target === null ? null : target - elapsed;
  const text = left === null ? `Rest ${duration(elapsed)}` : left >= 0 ? `Rest ${duration(left)}` : `Rest +${duration(-left)}`;

  return (
    <div className={`rest-bar${left !== null && left < 0 ? ' over' : ''}`} role="timer" aria-label="Rest timer">
      <button type="button" className="chip" onClick={() => changeRest(-15)} aria-label="Rest minus 15 seconds">−15s</button>
      <b>{text}</b>
      <button type="button" className="chip" onClick={() => changeRest(15)} aria-label="Rest plus 15 seconds">+15s</button>
      <button type="button" className="chip" onClick={skipRest}>Skip</button>
    </div>
  );
}
