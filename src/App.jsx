import { lazy, Suspense, useEffect, useState } from 'react';
import { WorkoutProvider, useWorkoutStore } from './store/useWorkoutStore.jsx';
import { BottomNav } from './components/BottomNav.jsx';
import { Toast } from './components/Toast.jsx';
import { WorkoutTab, ResumeBar } from './features/workout/WorkoutTab.jsx';
import { WorkoutAlerts } from './features/workout/WorkoutAlerts.jsx';

// Tabs other than Log load on first visit.
// Shared plans need the network anyway, so if this file can't load (no signal), leave it out instead of breaking the whole app.
const SharedPlanHost = lazy(() => import('./features/share-plan/SharedPlanHost.jsx')
  .then(m => ({ default: m.SharedPlanHost }))
  .catch(() => ({ default: () => null })));

const LAZY_TABS = {
  plan: lazy(() => import('./features/plan/PlanTab.jsx').then(m => ({ default: m.PlanTab }))),
  progress: lazy(() => import('./features/progress/ProgressTab.jsx').then(m => ({ default: m.ProgressTab }))),
  history: lazy(() => import('./features/history/HistoryTab.jsx').then(m => ({ default: m.HistoryTab }))),
};

function AppShell() {
  const [tab, setTab] = useState('log');
  const [shareReady, setShareReady] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setShareReady(true), 1200);
    return () => clearTimeout(id);
  }, []);
  const [minimized, setMinimized] = useState(false);
  const { state, toastMsg } = useWorkoutStore();
  const draft = state.draft;
  const activeFull = !!draft && !minimized;
  const LazyTab = LAZY_TABS[tab];
  const openLog = () => { setMinimized(false); setTab('log'); };

  // Prefetch lazy UI chunks after idle so the service worker caches them for offline use.
  useEffect(() => {
    const prefetch = () => {
      import('./features/plan/PlanTab.jsx').catch(() => {});
      import('./features/plan/PlanScreen.jsx').catch(() => {}); // PlanTab only wraps this
      import('./features/progress/ProgressTab.jsx').catch(() => {});
      import('./features/history/HistoryTab.jsx').catch(() => {});
      import('./features/settings/SettingsSheet.jsx').catch(() => {});
      import('./features/backup/BackupView.jsx').catch(() => {});
      import('./features/plate-calculator/PlateCalculatorView.jsx').catch(() => {});
      import('./features/templates/TemplatesPanel.jsx').catch(() => {});
      import('./features/workout/SupersetPickerSheet.jsx').catch(() => {});
      import('./features/share-plan/SharePlanSheet.jsx').catch(() => {});
      import('./features/notes-import/NotesImportScreen.jsx').catch(() => {});
      import('./features/screenshot-plan/ScreenshotPlanScreen.jsx').catch(() => {});
    };
    const timer = setTimeout(() => {
      if (typeof requestIdleCallback === 'function') requestIdleCallback(prefetch);
      else prefetch();
    }, 3000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <>
      {shareReady && <Suspense fallback={null}><SharedPlanHost /></Suspense>}
      <main id="view" className={draft && minimized ? 'has-resume' : ''}>
        {tab === 'log' || !LazyTab ? (
          <WorkoutTab minimized={minimized} onMinimize={() => setMinimized(true)} onResume={() => setMinimized(false)} />
        ) : (
          <Suspense fallback={null}>
            {/* Mount points: plan (+ templates, screenshot-plan, notes-import), progress (+ body-metrics), history */}
            <div data-mount={tab}><LazyTab onOpenLog={openLog} /></div>
          </Suspense>
        )}
      </main>
      {draft && minimized && <ResumeBar onResume={() => { setMinimized(false); setTab('log'); }} />}
      {!activeFull && <BottomNav tab={tab} onSelect={setTab} />}
      <WorkoutAlerts />
      <Toast message={toastMsg} />
    </>
  );
}

export default function App() {
  return (
    <WorkoutProvider>
      <AppShell />
    </WorkoutProvider>
  );
}
