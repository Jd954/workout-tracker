// The rest alarm and keeping the screen on. Rest settings live in the draft, so they survive minimizing and reloading.

export const isRunning = d => !!(d && !d.id && d.started && !d.ended);
export const isResting = d => isRunning(d) && !!d.rest && !d.restSkip;

// How long this rest should be, in seconds. Null when the rest timer is off.
export const restTarget = (d, restAlert) => (restAlert ? Math.max(0, restAlert + (d.restAdd || 0)) : null);

// When the alarm should go off (epoch ms). Null when there is nothing left to announce.
export function restDue(d, restAlert) {
  if (!isResting(d) || !restAlert) return null;
  const due = d.rest + restTarget(d, restAlert) * 1000;
  return due > (d.restAlerted || 0) ? due : null;
}

// After a tap that changes the rest: if it is over by now, no alarm. The person is already looking at it.
export const quietUntilNow = (d, now = Date.now()) => ({ ...d, restAlerted: now });

// −15s or +15s.
export const adjustRest = (d, restAlert, sec, now) => quietUntilNow({ ...d, restAdd: Math.max(-restAlert, (d.restAdd || 0) + sec) }, now);

let audio = null;
// Phones only play sound after a tap, so this runs on taps. An iPhone also stops the sound when the app was away.
export function unlockAudio() {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state !== 'running') audio.resume().catch(() => {});
  } catch { audio = null; }
}

export const pauseAudio = () => { audio?.suspend().catch(() => {}); };

export function playRestAlarm() {
  navigator.vibrate?.([200, 100, 200, 100, 200]);
  if (!audio) return;
  if (audio.state === 'running') return beeps();
  // Stopped because the app was away. If the phone only allows sound at a later tap, it is too late to beep.
  const asked = Date.now();
  audio.resume().then(() => { if (Date.now() - asked < 2000) beeps(); }).catch(() => {});
}

function beeps() {
  const start = audio.currentTime;
  [880, 880, 1175].forEach((pitch, i) => {
    const t = start + i * 0.22, tone = audio.createOscillator(), volume = audio.createGain();
    tone.frequency.value = pitch;
    volume.gain.setValueAtTime(0.0001, t);
    volume.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
    volume.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    tone.connect(volume).connect(audio.destination);
    tone.start(t);
    tone.stop(t + 0.2);
  });
}

// Keeps the screen on until the returned function is called.
export function keepScreenOn() {
  let lock = null, asking = false, stopped = false;
  const ask = async () => {
    if (!navigator.wakeLock || lock || asking || document.visibilityState !== 'visible') return;
    asking = true;
    try {
      const got = await navigator.wakeLock.request('screen');
      if (stopped) got.release();
      else {
        lock = got;
        got.addEventListener('release', () => { lock = null; });
      }
    } catch { /* not allowed right now, for example in Low Power Mode */ }
    asking = false;
  };
  // The phone drops it whenever the app is left, and may want a tap before giving it back.
  document.addEventListener('visibilitychange', ask);
  document.addEventListener('click', ask);
  ask();
  return () => {
    stopped = true;
    document.removeEventListener('visibilitychange', ask);
    document.removeEventListener('click', ask);
    lock?.release();
  };
}
