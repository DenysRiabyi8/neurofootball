import { Check, ChevronsRight, Pause, Play, RotateCcw, ScrollText, X } from 'lucide-react';
import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/design-system/ui';
import { useT } from '@/hooks/useData';
import { useWakeLock } from '@/hooks/useWakeLock';
import { sound } from '@/services/sound';
import { isTimed, type SessionPhase } from '../core/machine';
import { useR } from './useReactive';

/** What the screens of Reactive Football and of the simulator need from a session. */
export interface StageRun {
  readonly phase: SessionPhase;
  play: () => Promise<void>;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  share: () => number;
}

/** Start, stop, pause in the background, the countdown after a pause and the wake lock. */
export function useStageRun(run: StageRun, root: RefObject<HTMLElement | null>, onDone: () => void) {
  const [interrupted, setInterrupted] = useState(false);
  const [resumeIn, setResumeIn] = useState(0);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    // Deferred by a tick: in development React mounts twice, and only the last mount may start
    const id = setTimeout(() => run.phase === 'idle' && void run.play().then(() => done.current()), 0);
    let alive = true;
    return () => {
      alive = false;
      clearTimeout(id);
      setTimeout(() => !alive && !root.current?.isConnected && run.stop(), 0);
    };
  }, [run, root]);

  const pause = useCallback(() => {
    run.pause();
    setResumeIn(0);
  }, [run]);
  useEffect(() => {
    const hide = () => {
      if (document.visibilityState !== 'hidden') return;
      if (isTimed(run.phase)) setInterrupted(true);
      pause();
    };
    const key = (e: KeyboardEvent) => void (e.key === 'Escape' && isTimed(run.phase) && pause());
    document.addEventListener('visibilitychange', hide);
    addEventListener('pagehide', hide);
    addEventListener('keydown', key);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      removeEventListener('pagehide', hide);
      removeEventListener('keydown', key);
    };
  }, [run, pause]);
  useEffect(() => {
    if (!resumeIn) return;
    const id = setTimeout(() => {
      if (resumeIn === 1) {
        run.resume();
        setInterrupted(false);
      } else sound.play('count');
      setResumeIn(resumeIn - 1);
    }, 800);
    return () => clearTimeout(id);
  }, [resumeIn, run]);
  useWakeLock(run.phase !== 'completed');
  const resume = () => {
    sound.unlock();
    setResumeIn(3);
  };
  return { pause, resume, resumeIn, interrupted, finish: () => done.current() };
}

interface PauseProps { resumeIn: number; interrupted: boolean; test: boolean; onResume: () => void; onSkip?: (() => void) | undefined; onFinish?: (() => void) | undefined; onRestart: () => void; onHelp: () => void; onExit: () => void }
export function PauseView({ resumeIn, interrupted, test, onResume, onSkip, onFinish, onRestart, onHelp, onExit }: PauseProps) {
  const t = useT();
  const r = useR();
  return (
    <div className="stage-scroll absolute inset-0 z-10 bg-bg text-ink" role="dialog" aria-modal="true" aria-label={t.stage.paused}>
      <div className="mx-auto flex min-h-full max-w-sm flex-col justify-center gap-3 px-6 py-8">
        {resumeIn ? <p className="text-center text-[140px] leading-none font-extrabold tabular-nums" aria-live="assertive">{resumeIn}</p> : (
          <>
            <h1 className="text-[36px]">{t.stage.paused}</h1>
            <p className="mb-3 text-muted">{interrupted ? t.stage.interrupted : r.run.pauseNote}</p>
            <Button autoFocus onClick={onResume}><Play size={20} />{t.stage.resume}</Button>
            {onSkip && <Button variant="soft" onClick={onSkip}><ChevronsRight size={20} />{r.run.skip}</Button>}
            {onFinish && <Button variant="soft" onClick={onFinish}><Check size={20} />{r.run.finish}</Button>}
            <Button variant="soft" onClick={onRestart}><RotateCcw size={20} />{t.stage.restart}</Button>
            <Button variant="soft" onClick={onHelp}><ScrollText size={20} />{t.stage.instructions}</Button>
            <Button variant="outline" onClick={onExit}><X size={20} />{t.stage.exit}</Button>
            <p className="text-center text-[14px] text-muted">{test ? r.run.exitTest : t.stage.exitNote}</p>
          </>
        )}
      </div>
    </div>
  );
}

export const Steps = ({ steps }: { steps: string[] }) => (
  <ol className="list-decimal space-y-2 pl-6 text-[17px] leading-snug marker:font-bold marker:text-violet-ink">{steps.map((s) => <li key={s}>{s}</li>)}</ol>
);

export function VisibleFoot({ onYes, onExit }: { onYes: () => void; onExit: () => void }) {
  const r = useR();
  const t = useT();
  const [bad, setBad] = useState(false);
  return (
    <div className="grid gap-2.5 px-5 pt-3 pb-4">
      {bad && <p className="leading-snug text-[#FFD466]" role="status">{r.run.noText}</p>}
      <Button onClick={onYes}>{r.run.yes}</Button>
      <div className="grid grid-cols-2 gap-2.5"><button type="button" className="min-h-13 rounded-control bg-white/15 font-semibold" onClick={() => setBad(true)}>{r.run.no}</button><button type="button" className="min-h-13 rounded-control bg-white/15 font-semibold" onClick={onExit}>{t.stage.exit}</button></div>
    </div>
  );
}

export function Progress({ run }: { run: StageRun }) {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const id = setInterval(() => {
      if (bar.current) bar.current.style.transform = `scaleX(${run.share()})`;
    }, 200);
    return () => clearInterval(id);
  }, [run]);
  return <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/20" aria-hidden><div ref={bar} className="h-full origin-left rounded-full bg-white transition-transform duration-200" style={{ transform: 'scaleX(0)' }} /></div>;
}

/** Big enough for a tired hand. Lying down it moves to the header. */
export function PauseFoot({ show, onPause }: { show: boolean; onPause: () => void }) {
  const t = useT();
  return <div className="grid h-24 place-items-center wide-low:hidden">{show && <button type="button" aria-label={t.stage.pause} onClick={onPause} className="grid size-17 place-items-center rounded-full bg-white/15"><Pause size={28} /></button>}</div>;
}
