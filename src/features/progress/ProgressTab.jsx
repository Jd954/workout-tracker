import { lazy, Suspense } from 'react';
import './progress.css';

const load = () => import('./ProgressContent.jsx');
const Content = lazy(load);

// Cache this tab after startup so it is available offline before the first visit.
if (import.meta.env.PROD && navigator.serviceWorker) {
  const warm = () => navigator.serviceWorker.ready.then(() =>
    setTimeout(() => { if (navigator.onLine) load().catch(() => {}); }, 1500));
  if (document.readyState === 'complete') warm();
  else window.addEventListener('load', warm, { once: true });
}

export function ProgressTab() {
  return <Suspense fallback={<div className="row head"><h1>Progress</h1></div>}><Content /></Suspense>;
}
