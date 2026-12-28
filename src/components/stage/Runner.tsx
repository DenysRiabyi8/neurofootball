import { Pause, Play, RotateCcw, ScrollText, X } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { EXERCISES } from '@/config/exercises';
import { INTRO_SECONDS } from '@/config/programs';
import { isActive } from '@/engine/machine';
import { Run } from '@/engine/run';
import type { Speech, View } from '@/engine/views';
import { PLAY } from '@/exercises';
import { Button, cx, IconButton, Sheet } from '@/design-system/ui';
import { useActionLabel, useData, useT } from '@/hooks/useData';
import { useCountdown } from '@/hooks/useCountdown';
import { useWakeLock } from '@/hooks/useWakeLock';
import type { Dict } from '@/locales/uk';
import { sound } from '@/services/sound';
import { speech } from '@/services/speech';
import type { ExerciseId, ExerciseSettings } from '@/types';
import { Diagram } from '../Diagram';
import { Instructions } from '../Instructions';
import { signalBackground } from './Signals';
import { StageView } from './StageView';

export type RunMode = 'training' | 'practice' | 'demo';

interface Props {
  exerciseId: ExerciseId;
  settings: ExerciseSettings;
  mode: RunMode;
  /** Position inside a program: shows a short instruction card first. */
  step?: { index: number; total: number };
  onDone: (run: Run) => void;
  onExit: () => void;
}

/** Restarting simply mounts a new run, so nothing from the old one can survive. */
export function Runner(props: Props) {
  const [attempt, setAttempt] = useState(0);
  return <RunnerInner key={attempt} {...props} step={attempt ? undefined : props.step} onRestart={() => setAttempt((a) => a + 1)} />;
}

function speechText(s: Speech, t: Dict, action: (id: string) => string) {
  if (s.t === 'actions') return s.ids.map(action).join(t.speech.then);
  if (s.t === 'phrase') return s.id === 'recall' || s.id === 'rest' ? t.speech[s.id] : t.rules[s.id];
  return s.text.replaceAll('+', t.speech.plus).replaceAll('−', t.speech.minus).replaceAll('×', t.speech.times).replaceAll('÷', t.speech.divide);
}

const DARK_VIEWS: View['kind'][] = ['blank', 'countdown', 'rest', 'signal', 'scatter', 'rules', 'memorise', 'pitch'];

function RunnerInner({ exerciseId, settings, mode, step, onDone, onExit, onRestart }: Props & { onRestart: () => void }) {
  const t = useT();
  const { prefs } = useData();
  const action = useActionLabel();
  const exercise = EXERCISES[exerciseId];
  const tracking = exercise.module === 'object-tracking' && exerciseId !== 'peripheral-vision';
  const text = useRef({ t, action });
  text.current = { t, action };

  const [run] = useState(() => new Run({
    settings, prefs, demo: mode === 'demo',
    onCue: (c) => sound.play(c),
    onSay: (s) => speech.say(speechText(s, text.current.t, text.current.action)),
  }));
  useSyncExternalStore(run.subscribe, run.snapshot);
  const { view, phase } = run;
  const theme = document.documentElement.dataset.theme === 'dark';

  const [interrupted, setInterrupted] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [resumeIn, setResumeIn] = useState(0);
  // After a page reload there was no tap yet, and without one the browser blocks sound.
  const [gate, setGate] = useState(() => !step && navigator.userActivation?.hasBeenActive === false);

  const done = useRef(onDone);
  done.current = onDone;
  const started = useRef(false);
  const begin = useCallback(() => {
    if (started.current) return;
    started.current = true;
    sound.unlock();
    void run.play(PLAY[exerciseId]).then(() => done.current(run));
  }, [run, exerciseId]);

  const main = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = main.current!;
    const measure = () => {
      run.stage = { w: el.clientWidth, h: el.clientHeight };
    };
    measure();
    const o = new ResizeObserver(measure);
    o.observe(el);
    return () => o.disconnect();
  }, [run]);

  useEffect(() => {
    // Deferred by a tick: in development React mounts twice, and only the last mount may start.
    const id = setTimeout(() => {
      if (step) run.to('instructions');
      else if (!gate) begin();
    }, 0);
    return () => clearTimeout(id);
  }, [run, begin, step, gate]);

  useEffect(() => {
    let alive = true;
    return () => {
      alive = false;
      // A strict-mode remount keeps the same run alive
      setTimeout(() => !alive && !main.current?.isConnected && run.stop(), 0);
      speech.stop();
    };
  }, [run]);

  const pause = useCallback(() => {
    run.pause();
    speech.stop();
    setResumeIn(0);
  }, [run]);

  useEffect(() => {
    const hide = () => {
      if (document.visibilityState !== 'hidden' || (!isActive(run.phase) && run.phase !== 'paused')) return;
      if (run.phase !== 'paused') setInterrupted(true);
      pause();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isActive(run.phase)) pause();
      if (e.key === ' ' && run.view.kind === 'go' && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        run.send({ t: 'tap' }, e.timeStamp);
      }
    };
    document.addEventListener('visibilitychange', hide);
    addEventListener('pagehide', hide);
    addEventListener('keydown', key);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      removeEventListener('pagehide', hide);
      removeEventListener('keydown', key);
    };
  }, [run, pause]);

  // Short countdown before the exercise continues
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

  useWakeLock(phase !== 'completed');

  const signalBg = signalBackground(view);
  const dark = DARK_VIEWS.includes(view.kind) || (view.kind === 'choice' && !view.options.length);
  const yellow = view.kind === 'choice' && !view.options.length && signalBg === '#FFC928';
  const active = isActive(phase);
  const ballView = ['blank', 'countdown', 'signal', 'scatter', 'memorise'].includes(view.kind) || (view.kind === 'choice' && !view.options.length);

  return (
    <div
      className={cx('stage', tracking && 'stage-tracking', signalBg ? (yellow ? 'text-[#151622]' : 'text-white') : dark ? 'bg-stage text-white' : 'bg-bg text-ink', view.kind === 'go' && 'touch-none')}
      style={signalBg ? { background: signalBg } : undefined}
      data-phase={phase} data-view={view.kind}
      onPointerDown={(e) => view.kind === 'go' && run.send({ t: 'tap' }, e.timeStamp)}
    >
      <div className="stage-head flex min-h-15 items-center gap-3 px-4 pt-1">
        {(view.kind === 'field' || view.kind === 'pitch') ? <TrackingTitle view={view} /> : <Progress run={run} dark={dark} time={exercise.amountKind === 'time'} />}
        {active && <IconButton label={t.stage.pause} onPointerDown={(e) => e.stopPropagation()} onClick={pause} className={cx(yellow || signalBg === '#FFC928' || signalBg === '#FF8A3D' ? 'bg-black/10' : dark ? 'bg-white/15' : 'bg-surface', ballView && 'hidden wide-low:grid')}><Pause size={22} /></IconButton>}
      </div>
      <div className="stage-main relative min-h-0" ref={main} inert={phase === 'paused'}>
        {phase !== 'idle' && phase !== 'instructions' && phase !== 'setup' && <StageView run={run} view={view} dark={theme} />}
      </div>
      <div className="stage-foot">
        {tracking && (
          <div className="px-4 py-3">
            <Button
              className={cx('w-full', !('mode' in view && view.mode === 'select') && 'invisible')}
              disabled={!('selected' in view) || view.selected.length < view.need} onClick={() => run.send({ t: 'confirm' })}
            >
              {t.stage.check}
            </Button>
          </div>
        )}
        {ballView && !tracking && (
          <div className="grid h-24 place-items-center wide-low:hidden">
            {active && <button type="button" aria-label={t.stage.pause} onClick={pause} className={cx('grid size-17 place-items-center rounded-full', yellow || signalBg === '#FFC928' ? 'bg-black/10 text-[#151622]' : 'bg-white/15 text-white')}><Pause size={28} /></button>}
          </div>
        )}
        {mode === 'demo' && active && <Coach view={view} />}
      </div>

      {gate && (
        <div className="absolute inset-0 z-10 grid place-items-center bg-stage px-6 text-white">
          <div className="text-center">
            <h1 className="mb-6 text-[30px]">{t.exercises[exerciseId].name}</h1>
            <Button onClick={() => { sound.unlock(); setGate(false); }}><Play size={20} />{t.common.start}</Button>
          </div>
        </div>
      )}
      {phase === 'instructions' && step && <Intro id={exerciseId} step={step} onStart={begin} onExit={onExit} />}
      {phase === 'paused' && (
        <div className="stage-scroll absolute inset-0 z-10 bg-bg text-ink" role="dialog" aria-modal="true" aria-label={t.stage.paused}>
          <div className="mx-auto flex min-h-full max-w-sm flex-col justify-center gap-3 px-6 py-8">
            {resumeIn ? <p className="text-center text-[140px] leading-none font-extrabold tabular-nums" aria-live="assertive">{resumeIn}</p> : (
              <>
                <h1 className="text-[36px]">{t.stage.paused}</h1>
                <p className="mb-3 text-muted">{interrupted ? t.stage.interrupted : t.exercises[exerciseId].name}</p>
                <Button autoFocus onClick={() => { sound.unlock(); setResumeIn(3); }}><Play size={20} />{t.stage.resume}</Button>
                <Button variant="soft" onClick={onRestart}><RotateCcw size={20} />{t.stage.restart}</Button>
                <Button variant="soft" onClick={() => setShowHelp(true)}><ScrollText size={20} />{t.stage.instructions}</Button>
                <Button variant="outline" onClick={onExit}><X size={20} />{t.stage.exit}</Button>
                <p className="text-center text-[14px] text-muted">{t.stage.exitNote}</p>
              </>
            )}
          </div>
        </div>
      )}
      <Sheet open={showHelp} onClose={() => setShowHelp(false)} title={t.exercises[exerciseId].name}>
        <Instructions id={exerciseId} />
      </Sheet>
    </div>
  );
}

function TrackingTitle({ view }: { view: Extract<View, { kind: 'field' | 'pitch' }> }) {
  const { stage: s } = useT();
  const q = view.kind === 'pitch' ? view.question : null;
  const one = q === 'ball' || q === 'free';
  const hits = view.selected.filter((x) => view.targets.includes(x)).length;
  const title =
    view.mode === 'memorise' ? (q ? s.memorisePlayers : s.memoriseTargets)
    : view.mode === 'track' ? s.follow
    : view.mode === 'reveal' ? (one ? (hits ? s.right : s.wrong) : s.result(hits, view.need))
    : q === 'ball' ? s.whoHasBall : q === 'free' ? s.whoIsFree : q ? s.findPlayers(view.need) : s.findTargets(view.need);
  return (
    <div className="flex min-w-0 flex-1 items-baseline justify-between gap-3 wide-low:min-w-full wide-low:flex-col" aria-live="polite">
      <h2 className="text-[23px] leading-tight">{title}</h2>
      {view.mode === 'select' && !one && <span className="shrink-0 font-semibold tabular-nums">{s.counter(view.selected.length, view.need)}</span>}
    </div>
  );
}

function Progress({ run, dark, time }: { run: Run; dark: boolean; time: boolean }) {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const id = setInterval(() => {
      const share = time ? (run.now() - run.roundStartedAt) / (run.settings.amount * 1000) : run.attempt / run.settings.amount;
      if (bar.current) bar.current.style.transform = `scaleX(${run.phase === 'countdown' ? 0 : Math.min(1, Math.max(0, share))})`;
    }, 200);
    return () => clearInterval(id);
  }, [run, time]);
  return (
    <div className={cx('h-1 flex-1 overflow-hidden rounded-full', dark ? 'bg-current/20' : 'bg-track')} aria-hidden>
      <div ref={bar} className={cx('h-full origin-left rounded-full transition-transform duration-200', dark ? 'bg-current' : 'bg-violet')} style={{ transform: 'scaleX(0)' }} />
    </div>
  );
}
function Coach({ view }: { view: View }) {
  const c = useT().demo.coach;
  const text =
    view.kind === 'blank' ? (view.note === 'ready' ? c.ready : view.note === 'approach' ? c.approach : c.blank)
    : view.kind === 'rules' ? (view.waitForUser ? c.rules : c.newRule)
    : view.kind === 'field' || view.kind === 'pitch' ? c[view.mode]
    : view.kind === 'scatter' ? c.signal : c[view.kind];
  return <p className="mx-3 mb-3 rounded-[20px] bg-violet px-4 py-3 text-center text-[16px] leading-snug font-medium text-white" role="status" style={{ background: '#6340F2' }}>{text}</p>;
}

function Intro({ id, step, onStart, onExit }: { id: ExerciseId; step: { index: number; total: number }; onStart: () => void; onExit: () => void }) {
  const t = useT();
  const e = t.exercises[id];
  const left = useCountdown(INTRO_SECONDS, onStart);
  return (
    <div className="stage-scroll absolute inset-0 z-10 bg-bg text-ink">
      <div className="mx-auto flex min-h-full max-w-lg flex-col px-5 pt-[calc(env(safe-area-inset-top)+12px)] pb-[calc(env(safe-area-inset-bottom)+20px)]">
        <div className="flex items-center justify-between">
          <p className="text-muted">{t.program.step(step.index + 1, step.total)}</p>
          <IconButton label={t.stage.exit} onClick={onExit} className="-mr-3"><X size={24} /></IconButton>
        </div>
        <h1 className="mt-1 mb-4 text-[32px] leading-tight">{e.name}</h1>
        <Diagram placement={EXERCISES[id].placement} />
        <ol className="mt-5 mb-6 list-decimal space-y-2 pl-6 text-[17px] leading-snug marker:font-bold marker:text-violet-ink">
          {e.steps.map((s) => <li key={s}>{s}</li>)}
        </ol>
        <div className="mt-auto">
          <p className="mb-3 text-center text-muted tabular-nums">{t.program.starts(left)}</p>
          <Button className="w-full" onClick={onStart}><Play size={20} />{t.program.startNow}</Button>
        </div>
      </div>
    </div>
  );
}
