// Owned by slice: screenshot-plan
import { useState } from 'react';
import { useWorkoutStore } from '../../store/useWorkoutStore.jsx';
import { parsePlan } from './parsePlan.js';
import { PlanPreview } from './PlanPreview.jsx';
import { daysToNamedPlan, daysToTemplates, emptyDays } from './planImport.js';
import './import.css';

export function ScreenshotPlanScreen({ onBack }) {
  const { saveTemplate, saveNamedPlan, toast } = useWorkoutStore();
  const [busy, setBusy] = useState('');
  const [days, setDays] = useState(null);
  const [images, setImages] = useState([]);
  const [planName, setPlanName] = useState('Imported plan');

  const onFiles = async e => {
    const files = [...e.target.files];
    e.target.value = '';
    if (!files.length) return;
    setImages(files.map(f => URL.createObjectURL(f)));
    setBusy('Reading screenshot…');
    try {
      const { readPlanImages } = await import('./ocr.js');
      const text = await readPlanImages(files, m => {
        if (m.status === 'recognizing text') setBusy('Reading screenshot… ' + Math.round((m.progress || 0) * 100) + '%');
      });
      const parsed = parsePlan(text);
      setDays(parsed.length ? parsed : [{ day: 'Day 1', title: '', exercises: [] }]);
      if (!parsed.length) toast('No exercises found. Add them below.');
    } catch (err) {
      toast('Could not read that image');
      console.error(err);
    } finally {
      setBusy('');
    }
  };

  const save = kind => {
    if (!days) return;
    if (emptyDays(days).length) return toast('Remove or fill days with no exercises');
    if (!days.some(d => d.exercises.some(e => e.name.trim()))) return toast('Add at least one exercise');
    const now = Date.now();
    if (kind !== 'plan') daysToTemplates(days, now).reverse().forEach(saveTemplate); // each one goes on top, so start with the last day
    if (kind !== 'templates') saveNamedPlan(daysToNamedPlan(days, planName, 'screenshot', now));
    toast(kind === 'templates' ? 'Saved as templates' : kind === 'plan' ? 'Saved as a plan' : 'Saved plan and templates');
    setDays(null);
  };

  return (
    <>
      <div className="row head">
        <h1>Screenshot to Plan</h1>
        <button type="button" className="link" onClick={onBack}>Back</button>
      </div>
      {!days && (
        <div className="card">
          <p className="muted" style={{ marginBottom: 12 }}>Choose one or more plan screenshots. Nothing is saved until you review it.</p>
          <label className="btn primary" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {busy || 'Upload screenshot(s)'}
            <input type="file" accept="image/*" multiple hidden onChange={onFiles} disabled={!!busy} />
          </label>
        </div>
      )}
      {days && (
        <>
          <input type="text" className="wide" maxLength={60} value={planName} aria-label="Plan name"
            onChange={e => setPlanName(e.target.value)} />
          <PlanPreview days={days} onChange={setDays} images={images} />
          <button type="button" className="btn primary" onClick={() => save('both')}>Save plan</button>
          <button type="button" className="btn" onClick={() => save('templates')}>Save as templates</button>
          <button type="button" className="btn" onClick={() => save('plan')}>Save as plan only</button>
        </>
      )}
    </>
  );
}
