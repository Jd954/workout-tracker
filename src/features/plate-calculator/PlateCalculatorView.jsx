// Owned by slice: plate-calculator (shell worker)
import { useEffect, useState } from 'react';
import { BottomSheet } from '../../components/BottomSheet.jsx';
import { calcPlates, platesForTotal, loadPlateSettings, savePlateSettings, PLATE_CHOICES, BAR_CHOICES } from '../../lib/plates.js';

const fmt = n => String(Math.round(n * 100) / 100);

export function PlateSettings({ unit, settings, onChange }) {
  const s = settings[unit];
  const set = patch => onChange({ ...settings, [unit]: { ...s, ...patch } });
  return (
    <>
      <div className="row">
        <span>Bar weight</span>
        <div className="seg" role="group" aria-label="Bar weight">
          {BAR_CHOICES[unit].map(b => (
            <button key={b} type="button" aria-pressed={s.bar === b} onClick={() => set({ bar: b })}>{b} {unit}</button>
          ))}
        </div>
      </div>
      <p className="muted small">Available plates ({unit})</p>
      <div className="plate-choices">
        {PLATE_CHOICES[unit].map(p => {
          const on = s.plates.includes(p);
          return (
            <button key={p} type="button" className="chip" aria-pressed={on}
              onClick={() => set({ plates: on ? s.plates.filter(x => x !== p) : [...s.plates, p].sort((a, b) => b - a) })}>
              {fmt(p)}
            </button>
          );
        })}
      </div>
    </>
  );
}

export function usePlateSettings() {
  const [settings, setSettings] = useState(loadPlateSettings);
  const update = next => { setSettings(next); savePlateSettings(next); };
  return [settings, update];
}

function Barbell({ plates }) {
  return (
    <div className="barbell" aria-hidden="true">
      <span className="bar-end" />
      {[...plates].reverse().map((p, i) => <span key={`l${i}`} className="plate" style={{ height: 18 + p * (p > 20 ? 1.1 : 2) }} />)}
      <span className="bar-shaft" />
      {plates.map((p, i) => <span key={`r${i}`} className="plate" style={{ height: 18 + p * (p > 20 ? 1.1 : 2) }} />)}
      <span className="bar-end" />
    </div>
  );
}

export function PlateSheet({ open, target, unit, settings, onSettings, onClose, onUse }) {
  const [text, setText] = useState('');
  const [editPlates, setEditPlates] = useState(false);

  useEffect(() => { if (open) setText(target ? String(target) : ''); }, [open]);

  const s = settings[unit];
  const res = calcPlates(text, s.bar, s.plates);
  const nearest = res && !res.exact ? [res.lower, res.higher].filter(v => v !== null && v !== undefined) : [];

  return (
    <BottomSheet open={open} title="Plates" onClose={onClose}>
      <label className="row">
        <span>Target ({unit}, includes bar)</span>
        <input className="plate-target" inputMode="decimal" aria-label={`Target weight in ${unit}`} value={text} onChange={e => setText(e.target.value)} />
      </label>
      {res && (
        <>
          <Barbell plates={res.exact ? res.perSide : platesForTotal(res.lower, s.bar, s.plates)} />
          {res.exact ? (
            <p className="plate-result">Per side: {res.perSide.length ? res.perSide.map(fmt).join(' + ') : 'no plates, just the bar'}</p>
          ) : (
            <div className="plate-result">
              <p>{fmt(Number(text))} {unit} can't be loaded exactly with these plates.</p>
              <p className="muted small">Nearest loadable:</p>
              <div className="plate-choices">
                {nearest.map(v => (
                  <button key={v} type="button" className="chip" onClick={() => setText(String(v))}>
                    {fmt(v)} {unit}: {platesForTotal(v, s.bar, s.plates).map(fmt).join(' + ') || 'bar only'}
                  </button>
                ))}
              </div>
            </div>
          )}
          {onUse && res.exact && (
            <button type="button" className="btn primary" onClick={() => { onUse(String(res.loaded)); onClose(); }}>Use {fmt(res.loaded)} {unit}</button>
          )}
        </>
      )}
      <button type="button" className="link" aria-expanded={editPlates} onClick={() => setEditPlates(!editPlates)}>
        Bar {fmt(s.bar)} {unit} · plates {editPlates ? '▴' : '▾'}
      </button>
      {editPlates && <PlateSettings unit={unit} settings={settings} onChange={onSettings} />}
    </BottomSheet>
  );
}

// Back-compat mount for older routes: standalone calculator.
export function PlateCalculatorView({ onBack }) {
  const [settings, setSettings] = usePlateSettings();
  return <PlateSheet open target="" unit="lb" settings={settings} onSettings={setSettings} onClose={onBack} />;
}
