// Owned by slice: templates. Lazy so the template editor is not part of the first load.
import { lazy, Suspense } from 'react';
const TemplatesPanel = lazy(() => import('./TemplatesPanel.jsx').then(m => ({ default: m.TemplatesPanel })));
export function TemplatesSection({ onOpenLog }) {
  return <Suspense fallback={null}><TemplatesPanel onOpenLog={onOpenLog} /></Suspense>;
}
