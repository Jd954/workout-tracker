import { useEffect } from 'react';
import { useWorkoutStore } from '../../store/useWorkoutStore.jsx';
import { isRunning, keepScreenOn, pauseAudio, playRestAlarm, restDue, unlockAudio } from './restAlert.js';

const LATE = 60_000; // no alarm for a rest that ended longer ago than this, for example while the app was closed

// Shows nothing. Sits next to the tabs, so the alarm also goes off while the workout is minimized.
export function WorkoutAlerts() {
  const { state, restAlerted, toast } = useWorkoutStore();
  const running = isRunning(state.draft);
  const due = restDue(state.draft, state.restAlert);
  const wantsSound = !!state.draft && !!state.restAlert;

  useEffect(() => (running ? keepScreenOn() : undefined), [running]);

  useEffect(() => {
    if (!wantsSound) return;
    document.addEventListener('click', unlockAudio);
    return () => {
      document.removeEventListener('click', unlockAudio);
      pauseAudio();
    };
  }, [wantsSound]);

  useEffect(() => {
    if (due === null) return;
    let timer;
    const check = () => {
      clearTimeout(timer);
      const left = due - Date.now();
      if (left > 0) {
        timer = setTimeout(check, left);
        return;
      }
      restAlerted(due);
      if (left < -LATE) return;
      playRestAlarm();
      toast('Rest is over. Time for your next set');
    };
    check();
    document.addEventListener('visibilitychange', check); // timers stand still while a phone sleeps
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [due, restAlerted, toast]);

  return null;
}
