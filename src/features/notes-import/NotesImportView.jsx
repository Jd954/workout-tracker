// Owned by slice: notes-import. Lazy so paste/import UI is not part of the first load.
import { lazy, Suspense } from 'react';
const NotesImportScreen = lazy(() => import('./NotesImportScreen.jsx').then(m => ({ default: m.NotesImportScreen })));
export function NotesImportView({ onBack }) {
  return <Suspense fallback={null}><NotesImportScreen onBack={onBack} /></Suspense>;
}
