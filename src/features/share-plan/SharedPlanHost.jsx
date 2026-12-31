import { useEffect, useState } from 'react';
import { useWorkoutStore } from '../../store/useWorkoutStore.jsx';
import {
  applySharedPlan,
  isNewer,
  parseSharedPlan,
  planFileUrl,
  planSlugFromSearch,
  readSubscriptions,
  subscriptionRecord,
  summarizeChanges,
  writeSubscriptions,
  dayName,
} from './sharedPlan.js';

async function fetchPlan(slug) {
  const res = await fetch(planFileUrl(slug), { cache: 'no-store' });
  if (!res.ok) throw new Error('Could not load that plan');
  return parseSharedPlan(await res.json(), slug);
}

export function SharedPlanHost() {
  const { updateState, toast } = useWorkoutStore();
  const [preview, setPreview] = useState(null);
  const [previewError, setPreviewError] = useState('');
  const [updates, setUpdates] = useState([]);

  useEffect(() => {
    const slug = planSlugFromSearch(location.search);
    if (!slug) return;
    let cancelled = false;
    fetchPlan(slug).then(plan => {
      if (!cancelled) setPreview({ slug, plan });
    }).catch(err => {
      if (!cancelled) setPreviewError(err.message || 'Could not load that plan');
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    const subs = readSubscriptions();
    if (!subs.length) return;
    let cancelled = false;
    Promise.all(subs.map(async sub => {
      try {
        const plan = await fetchPlan(sub.slug);
        if (!isNewer(plan.version, sub.version)) return null;
        if (sub.dismissedVersion === plan.version) return null;
        return { sub, plan, changes: summarizeChanges(sub.days || [], plan.days) };
      } catch {
        return null;
      }
    })).then(list => {
      if (!cancelled) setUpdates(list.filter(Boolean));
    });
    return () => { cancelled = true; };
  }, []);

  const addPlan = () => {
    if (!preview) return;
    const { slug, plan } = preview;
    updateState(prev => applySharedPlan(prev, plan, slug));
    const subs = readSubscriptions().filter(s => s.slug !== slug);
    subs.unshift(subscriptionRecord(plan, slug));
    writeSubscriptions(subs);
    setPreview(null);
    const url = new URL(location.href);
    url.searchParams.delete('plan');
    history.replaceState(null, '', url.pathname + url.search + url.hash);
    toast('Added ' + plan.name);
  };

  const switchTo = item => {
    updateState(prev => applySharedPlan(prev, item.plan, item.sub.slug));
    const subs = readSubscriptions().map(s => s.slug === item.sub.slug
      ? { ...subscriptionRecord(item.plan, item.sub.slug), dismissedVersion: null }
      : s);
    writeSubscriptions(subs);
    setUpdates(list => list.filter(x => x.sub.slug !== item.sub.slug));
    toast('Switched to ' + item.plan.name + ' version ' + item.plan.version);
  };

  const dismiss = item => {
    const subs = readSubscriptions().map(s => s.slug === item.sub.slug ? { ...s, dismissedVersion: item.plan.version } : s);
    writeSubscriptions(subs);
    setUpdates(list => list.filter(x => x.sub.slug !== item.sub.slug));
  };

  const already = preview && readSubscriptions().some(s => s.slug === preview.slug);

  return (
    <>
      {updates.map(item => (
        <div className="card" role="status" key={item.sub.slug} style={{ margin: '8px 12px' }}>
          <b>Plan updated</b>
          <p className="muted small">{item.plan.name} is now version {item.plan.version}.</p>
          {item.plan.notes && <p className="small">{item.plan.notes}</p>}
          {item.changes.length > 0 && (
            <ul className="small">
              {item.changes.slice(0, 6).map(line => <li key={line}>{line}</li>)}
            </ul>
          )}
          <button type="button" className="btn primary" onClick={() => switchTo(item)}>Switch to new version</button>
          <button type="button" className="btn" onClick={() => dismiss(item)}>Dismiss</button>
        </div>
      ))}

      {(preview || previewError) && (
        <div className="sheet-backdrop" onClick={e => { if (e.target === e.currentTarget) { setPreview(null); setPreviewError(''); } }}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label="Shared plan">
            <div className="row head">
              <h2>Shared plan</h2>
              <button type="button" className="link" onClick={() => { setPreview(null); setPreviewError(''); }}>Close</button>
            </div>
            {previewError && <p className="bad">{previewError}</p>}
            {preview && (
              <>
                <h3>{preview.plan.name}</h3>
                <p className="muted small">Version {preview.plan.version}{preview.plan.updated ? ' · ' + preview.plan.updated : ''}</p>
                {preview.plan.notes && <p className="small">{preview.plan.notes}</p>}
                <button type="button" className="btn primary" onClick={addPlan}>{already ? 'Update plan' : 'Add plan'}</button>
                {preview.plan.days.map(d => (
                  <div className="card inset" key={dayName(d)}>
                    <b>{dayName(d)}</b>
                    <p className="muted small">{d.exercises.map(e => e.name).join(', ')}</p>
                  </div>
                ))}
                <p className="muted small">Adding this plan does not change your logged workouts.</p>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
