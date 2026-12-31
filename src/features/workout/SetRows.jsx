import { convert } from '../../lib/logic.js';
import { fieldsFor } from '../../lib/format.js';
import { useWorkoutStore } from '../../store/useWorkoutStore.jsx';

const show = v => {
  if (v === null || v === undefined || v === '') return '';
  if (typeof v === 'string' && /^\d+\s*-\s*\d+$/.test(v.trim())) return v.trim();
  const n = Math.round(Number(v) * 10) / 10;
  return Number.isFinite(n) ? String(n) : '';
};

// Previous session's set at the same index, e.g. "135×8".
export function previousText(kind, prev, j, unit) {
  const s = prev?.sets?.[j];
  if (!s) return '—';
  if (kind === 'cardio') return [s.m ? `${show(s.m)}m` : '', s.d ? `${show(s.d)}mi` : ''].filter(Boolean).join(' ') || '—';
  const w = convert(s.w, s.u, unit);
  if (kind === 'body') return `${show(s.r)}${w ? ` (+${show(w)})` : ''}`;
  return `${show(w ?? 0)}×${show(s.r)}`;
}

// Rows: Set | Previous | lb | Reps | ✓
export function SetRows({ ex, exIndex, prev, label, onPlate }) {
  const { state, kindOf, getHint, removeSetFromDraft, updateSetField, toggleSetDone } = useWorkoutStore();
  const kind = kindOf(ex.name);
  const fields = fieldsFor(kind, state.unit);
  const [f0, h0label] = fields[0];
  const [f1, h1label] = fields[1];
  const weightField = f0 === 'w' && kind !== 'cardio';

  return (
    <div className="sets sets5" role="table" aria-label={`${ex.name} sets`}>
      <span className="h">Set</span>
      <span className="h">Previous</span>
      <span className="h">{h0label}</span>
      <span className="h">{h1label}</span>
      <span className="h">✓</span>
      {ex.sets.map((s, j) => {
        const h0 = getHint(ex, j, f0);
        const h1 = getHint(ex, j, f1);
        return (
          <div key={j} className={`set-row${s.done ? ' done' : ''}`} style={{ display: 'contents' }}>
            <button
              type="button"
              className="n"
              title={ex.sets.length > 1 ? 'Tap to remove set' : undefined}
              aria-label={`${label || ex.name} set ${j + 1}${ex.sets.length > 1 ? ', tap to remove' : ''}`}
              onClick={() => ex.sets.length > 1 && removeSetFromDraft(exIndex, j)}
            >
              {label || j + 1}
            </button>
            <span className="prev">{previousText(kind, prev, j, state.unit)}</span>
            <span className="wcell">
              <input
                inputMode={f0 === 'w' || kind === 'cardio' ? 'decimal' : 'numeric'}
                autoComplete="off"
                aria-label={`${ex.name} set ${j + 1} ${h0label}`}
                placeholder={show(h0)}
                value={s[f0]}
                onChange={e => updateSetField(exIndex, j, f0, e.target.value)}
              />
              {weightField && onPlate && (
                <button
                  type="button"
                  className="plates-btn"
                  aria-label={`Plates for ${ex.name} set ${j + 1}`}
                  onPointerDown={e => e.preventDefault()}
                  onClick={() => onPlate({ exIndex, setIdx: j, value: s[f0] !== '' ? s[f0] : show(h0) })}
                >
                  Plates
                </button>
              )}
            </span>
            <input
              inputMode={kind === 'cardio' ? 'decimal' : 'numeric'}
              autoComplete="off"
              aria-label={`${ex.name} set ${j + 1} ${h1label}`}
              placeholder={show(h1)}
              value={s[f1]}
              onChange={e => updateSetField(exIndex, j, f1, e.target.value)}
            />
            <button
              type="button"
              className={`tick${s.done ? ' done' : ''}`}
              aria-pressed={!!s.done}
              aria-label={`Mark ${ex.name} set ${j + 1} ${s.done ? 'not done' : 'done'}`}
              onClick={() => toggleSetDone(exIndex, j)}
            >
              ✓
            </button>
          </div>
        );
      })}
    </div>
  );
}
