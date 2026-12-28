import { useEffect } from 'react';

/** Keeps the screen on during an exercise where the browser supports it. */
export function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let alive = true;
    const request = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const l = await navigator.wakeLock.request('screen');
        if (alive) lock = l;
        else void l.release();
      } catch {
        // Low battery mode refuses the lock; training goes on without it
      }
    };
    void request();
    // The system drops the lock when the app is hidden
    document.addEventListener('visibilitychange', request);
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', request);
      void lock?.release();
    };
  }, [on]);
}
