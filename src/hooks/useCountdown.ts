import { useEffect, useRef, useState } from 'react';

/** Whole seconds left. Stops while the app is in the background. */
export function useCountdown(seconds: number, onEnd: () => void, running = true) {
  const [left, setLeft] = useState(seconds);
  const end = useRef(onEnd);
  end.current = onEnd;

  useEffect(() => {
    if (!running) return;
    let remaining = seconds * 1000;
    let last = performance.now();
    const id = setInterval(() => {
      const now = performance.now();
      if (document.visibilityState === 'visible') remaining -= Math.min(now - last, 1000);
      last = now;
      setLeft(Math.max(0, Math.ceil(remaining / 1000)));
      if (remaining <= 0) {
        clearInterval(id);
        end.current();
      }
    }, 100);
    return () => clearInterval(id);
  }, [seconds, running]);
  return left;
}
