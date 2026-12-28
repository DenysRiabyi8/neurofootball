import { useCallback, useEffect, useRef, useState } from 'react';
import type { Cue } from '@/engine/views';
import { sound } from '@/services/sound';

export interface TimerEvent { at: number; cue: Cue }

const TICK = 100;
/** Signals are handed to the audio clock a little early, so a late tick does not shift them. */
const AHEAD = 260;
/** After the app was in the background, old signals are dropped instead of played in a burst. */
const LATE = 500;

/** Follows the clock, not the ticks: after a pause in the browser the time is still right. */
export function useTimer(events: TimerEvent[], totalMs: number, onEnd?: () => void) {
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const [wasHidden, setWasHidden] = useState(false);
  const base = useRef({ startedAt: 0, before: 0 });
  const next = useRef(0);
  const end = useRef(onEnd);
  end.current = onEnd;

  const now = useCallback(() => base.current.before + (base.current.startedAt ? Date.now() - base.current.startedAt : 0), []);

  useEffect(() => {
    if (!running) return;
    const tick = () => {
      const t = now();
      for (let e = events[next.current]; e && e.at <= t + AHEAD; e = events[++next.current]) {
        if (e.at > t - LATE) sound.play(e.cue, Math.max(0, e.at - t) / 1000);
      }
      setElapsed(Math.min(t, totalMs));
      if (t >= totalMs) {
        base.current = { startedAt: 0, before: totalMs };
        setRunning(false);
        end.current?.();
      }
    };
    tick();
    const id = setInterval(tick, TICK);
    const hidden = () => document.visibilityState === 'hidden' && setWasHidden(true);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', hidden);
    };
  }, [running, events, totalMs, now]);

  const start = useCallback(() => {
    sound.unlock();
    base.current.startedAt = Date.now();
    setRunning(true);
  }, []);
  const pause = useCallback(() => {
    const before = now();
    base.current = { startedAt: 0, before };
    setElapsed(before);
    setRunning(false);
    return before;
  }, [now]);
  const jump = useCallback((ms: number) => {
    base.current = { startedAt: base.current.startedAt ? Date.now() : 0, before: ms };
    next.current = events.findIndex((e) => e.at >= ms);
    if (next.current < 0) next.current = events.length;
    setElapsed(ms);
  }, [events]);

  return { elapsed, running, wasHidden, start, pause, jump, now };
}
