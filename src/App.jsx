import { useState } from 'react';
import { WorkoutProvider, useWorkoutStore } from './store/useWorkoutStore.jsx';
import { BottomNav } from './components/BottomNav.jsx';
import { Toast } from './components/Toast.jsx';
import { WorkoutTab } from './features/workout/WorkoutTab.jsx';
import { HistoryTab } from './features/history/HistoryTab.jsx';
import { ProgressTab } from './features/progress/ProgressTab.jsx';
import { PlanTab } from './features/plan/PlanTab.jsx';
import { MoreTab } from './features/more/MoreTab.jsx';

const TAB_VIEWS = {
  workout: WorkoutTab,
  history: HistoryTab,
  progress: ProgressTab,
  plan: PlanTab,
  more: MoreTab,
};

function AppShell() {
  const [tab, setTab] = useState('workout');
  const { toastMsg } = useWorkoutStore();
  const ActiveView = TAB_VIEWS[tab] || WorkoutTab;

  return (
    <>
      <main id="view">
        <ActiveView />
      </main>
      <BottomNav tab={tab} onSelect={setTab} />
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
