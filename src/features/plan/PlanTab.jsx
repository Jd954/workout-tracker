// Owned by slice: plan. Loaded when the Plan tab opens, so it stays out of the first load.
import { lazy, Suspense } from 'react';
const PlanScreen = lazy(() => import('./PlanScreen.jsx').then(m => ({ default: m.PlanScreen })));
export function PlanTab({ onOpenLog }) {
  return <Suspense fallback={null}><PlanScreen onOpenLog={onOpenLog} /></Suspense>;
}
