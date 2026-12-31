import { useState } from 'react';
import { BottomSheet } from '../../components/BottomSheet.jsx';
import { useWorkoutStore } from '../../store/useWorkoutStore.jsx';
import { readSubscriptions, shareUrl, templatesToSharedPlan } from './sharedPlan.js';

const DEFAULT_SLUG = 'jon-5-day';

export function SharePlanSheet({ open, onClose }) {
  const { state, toast } = useWorkoutStore();
  const subs = readSubscriptions();
  const slug = subs[0]?.slug || DEFAULT_SLUG;
  const link = shareUrl(slug);
  const [copied, setCopied] = useState('');

  const copy = async (text, msg) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(msg);
      toast(msg);
    } catch {
      setCopied('Could not copy');
    }
  };

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Workout plan', text: 'Open this plan in the workout tracker', url: link });
        return;
      } catch (e) {
        if (e && e.name === 'AbortError') return;
      }
    }
    await copy(link, 'Link copied');
  };

  const copyJson = async () => {
    const sub = subs.find(s => s.slug === slug);
    const sharedTemplates = (state.templates || []).filter(t => String(t.id).startsWith('shared-' + slug + '-'));
    const source = sharedTemplates.length ? sharedTemplates : (state.templates || []);
    let payload;
    if (source.length) {
      const ordered = sharedTemplates.length
        ? [...sharedTemplates].sort((a, b) => String(a.id).localeCompare(String(b.id), undefined, { numeric: true }))
        : source;
      payload = templatesToSharedPlan(ordered, {
        id: slug,
        name: sub?.name || "Jon's 5-day plan",
        version: sub?.version || 1,
        notes: sub?.notes || '',
      });
    } else {
      const res = await fetch(new URL('plans/' + slug + '.json', document.baseURI), { cache: 'no-store' });
      if (!res.ok) { toast('Could not load the plan file'); return; }
      payload = await res.json();
    }
    await copy(JSON.stringify(payload, null, 2), 'Plan JSON copied');
  };

  return (
    <BottomSheet open={open} title="Share plan" onClose={onClose}>
      <p className="muted small">Send this link. The other person can add the plan without changing their logged workouts.</p>
      <p className="small" style={{ wordBreak: 'break-all' }}>{link}</p>
      <button type="button" className="btn primary" onClick={share}>Share plan</button>
      <button type="button" className="btn" onClick={() => copy(link, 'Link copied')}>Copy link</button>
      <button type="button" className="btn" onClick={copyJson}>Copy plan JSON</button>
      {copied && <p className="muted small">{copied}</p>}
    </BottomSheet>
  );
}
