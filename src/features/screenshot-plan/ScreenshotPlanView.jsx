// Owned by slice: screenshot-plan. Lazy; Tesseract loads later, only after an image is chosen.
import { lazy, Suspense } from 'react';
const ScreenshotPlanScreen = lazy(() => import('./ScreenshotPlanScreen.jsx').then(m => ({ default: m.ScreenshotPlanScreen })));
export function ScreenshotPlanView({ onBack }) {
  return <Suspense fallback={null}><ScreenshotPlanScreen onBack={onBack} /></Suspense>;
}
