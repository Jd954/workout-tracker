import { useEffect, useState } from 'react';

// The time now, refreshed at each full second since `from`, so a clock on screen is never a second behind.
export function useClock(from, running) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    let timer;
    const tick = () => {
      const t = Date.now();
      setNow(t);
      timer = setTimeout(tick, 1000 - (Math.max(0, t - from) % 1000));
    };
    tick();
    return () => clearTimeout(timer);
  }, [from, running]);
  return now;
}
