import { Check, Pause, Play, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Note } from '@/aerobic/ui/parts';
import { Button, cx, IconButton, Sheet } from '@/design-system/ui';
import { useT } from '@/hooks/useData';
import { sound } from '@/services/sound';
import type { Legend } from '../core/blocks';
import { isTimed } from '../core/machine';
import { ReactiveSession, type SessionBlock, type SessionKind, type SessionView } from '../core/session';
import { type Answer, ASSESSMENT_BLOCKS, type AssessmentBlockId, type ReactiveMode } from '../core/types';
import { LegendView, RuleTable } from './Legend';
import { Pad } from './Pad';
import { FocusLine, Scene, useSceneText, Words } from './Scene';
import { SelfForm } from './SelfForm';
import { AnswerSign, BadgeSign, ShapeSvg } from './signs';
import { PauseFoot, PauseView, Progress, Steps, useStageRun, VisibleFoot } from './stageKit';
import { useR } from './useReactive';
import { VisibleTest } from './VisibleTest';

export interface StageProps {
  title: string;
  blocks: SessionBlock[];
  /** Rules to learn, one per block. */
  legends: Legend[];
  mode: ReactiveMode;
  kind: SessionKind;
  checkView?: boolean;
  /** Every round is rated in full. */
  fullSelf?: boolean;
  onVisible?: () => void;
  onDone: (s: ReactiveSession) => void;
  onExit: () => void;
}

/** Restarting mounts a new session, so nothing from the old one can survive. */
export function Stage(props: StageProps) {
  const [attempt, setAttempt] = useState(0);
  return <StageInner key={attempt} {...props} onRestart={() => setAttempt((a) => a + 1)} />;
}
const isTest = (id: string): id is AssessmentBlockId => (ASSESSMENT_BLOCKS as readonly string[]).includes(id);

/** Name and short instruction of any block: an exercise or a task of the assessment. */
function useBlockText() {
  const r = useR();
  return ({ exercise: id }: SessionBlock, mode: ReactiveMode) => (isTest(id) ? { name: r.blocks[id][0], steps: [r.blocks[id][1]] } : { name: r.exercises[id].name, steps: r.exercises[id][mode] });
}

const PAGES: SessionView['kind'][] = ['intro', 'familiar', 'self'];
const KEYS: Record<string, Answer> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'forward', ArrowDown: 'back', ' ': 'go' };

function StageInner({ title, blocks, legends, mode, kind, checkView, fullSelf, onVisible, onDone, onExit, onRestart }: StageProps & { onRestart: () => void }) {
  const t = useT();
  const r = useR();
  const blockText = useBlockText();
  const [run] = useState(() => new ReactiveSession({ blocks, mode, kind, checkView: checkView ?? false, seed: Math.floor(Math.random() * 2 ** 31), onCue: (c) => sound.play(c) }));
  useSyncExternalStore(run.subscribe, run.snapshot);
  const { view, phase } = run;
  const [help, setHelp] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const { pause, resume, resumeIn, interrupted, finish } = useStageRun(run, root, () => onDone(run));
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const a = KEYS[e.key];
      if (!a || run.view.kind !== 'scene' || !run.view.options.includes(a) || (a === 'go' && e.target instanceof HTMLButtonElement)) return;
      e.preventDefault();
      run.answer(a, e.timeStamp);
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [run]);

  const page = PAGES.includes(view.kind);
  const active = isTimed(phase) || phase === 'paused';
  const screen = mode === 'screen';
  // Next to the signals there are always two free hands of space, so the picture does not jump between tasks
  const tasks = view.kind === 'scene' || view.kind === 'blank' || view.kind === 'announce';
  const pad = screen && tasks && run.pad.options.length > 0 && !(run.current.exercise === 'dynamic-space' || run.current.exercise === 'chaos-football');
  const verdict = view.kind === 'scene' && screen ? view.verdict : null;
  const teach = kind === 'demo' || kind === 'practice' || run.practising;
  const reveal = view.kind === 'scene' && view.verdict ? (teach || view.verdict !== 'right' ? view.valid : view.given ? [view.given] : []) : null;
  const goAnywhere = view.kind === 'scene' && view.options.length === 1 && view.options[0] === 'go';
  const answer = (a: Answer, at: number) => run.answer(a, at);
  const now = blockText(run.current, mode);
  // At the end of a block the rest already belongs to the next one
  const nextBlock = run.round >= run.current.rounds - 1 ? Math.min(run.block + 1, blocks.length - 1) : run.block;

  if (page) {
    return (
      <div ref={root} className="stage-scroll fixed inset-0 z-40 bg-bg pt-[calc(env(safe-area-inset-top)+8px)] pb-[env(safe-area-inset-bottom)] text-ink" data-phase={phase} data-view={view.kind} key={`${view.kind}${run.block}${run.round}`}>
        <div className="mx-auto flex max-w-lg justify-end px-2"><IconButton label={t.stage.exit} onClick={onExit}><X size={24} /></IconButton></div>
        {view.kind === 'intro' && <Intro title={title} blocks={blocks} legends={legends} mode={mode} test={kind === 'test'} onStart={() => { sound.unlock(); run.next(); }} />}
        {view.kind === 'familiar' && (
          <div className="mx-auto max-w-lg px-5 pb-8">
            <p className="text-muted">{r.test.task(run.block + 1, blocks.length)}</p>
            <h1 className="mt-1 text-[32px] leading-tight">{now.name}</h1>
            <p className="mt-3 text-[19px] leading-relaxed">{now.steps[0]}</p>
            <p className="mt-4 mb-7 text-muted">{r.run.practice(run.current.practice!)}</p>
            <Button className="w-full" onClick={() => { sound.unlock(); run.next(); }}><Play size={20} />{r.run.practiceGo}</Button>
          </div>
        )}
        {view.kind === 'self' && <SelfForm full={fullSelf ?? false} title={`${now.name}. ${r.run.round(run.round + 1, run.current.rounds)}`} onDone={(x) => run.next(x)} />}
      </div>
    );
  }

  return (
    <div
      ref={root} className={cx('stage bg-stage text-white', pad && 'stage-answers', goAnywhere && 'touch-none')} data-phase={phase} data-view={view.kind} data-exercise={run.current.exercise}
      onPointerDown={(e) => goAnywhere && !(e.target instanceof Element && e.target.closest('button')) && answer('go', e.timeStamp)}
    >
      <div className="stage-head flex min-h-15 items-center gap-3 px-4 pt-1">
        {verdict ? <Verdict verdict={verdict} valid={(view as { valid: Answer[] }).valid} teach={teach} /> : <Progress run={run} />}
        {isTimed(phase) && <IconButton label={t.stage.pause} onClick={pause} className={cx('bg-white/15', !screen && 'hidden wide-low:grid')}><Pause size={22} /></IconButton>}
      </div>
      <div className="stage-main relative min-h-0" inert={phase === 'paused'}>
        {view.kind === 'visible' ? (
          <div className="absolute inset-0 flex flex-col">
            <div className="px-5"><h1 className="text-[24px]">{r.run.visible}</h1><p className="mt-1 leading-snug text-white/80">{r.run.visibleText}</p></div>
            <div className="min-h-0 flex-1"><VisibleTest /></div>
          </div>
        ) : (
          <div className="absolute inset-0 px-3 pb-2 [container-type:size]">
            <Body view={view} run={run} answer={answer} reveal={reveal} nextName={blockText(blocks[nextBlock]!, mode).name} nextRound={r.run.round(nextBlock === run.block ? run.round + 2 : 1, blocks[nextBlock]!.rounds)} legend={nextBlock === run.block ? undefined : legends[nextBlock]} now={now.name} />
          </div>
        )}
        <Gate run={run} />
      </div>
      <div className="stage-foot">
        {view.kind === 'visible' ? <VisibleFoot onYes={() => { sound.unlock(); onVisible?.(); run.next(); }} onExit={onExit} /> : pad ? (
          <div className={cx('py-3', view.kind !== 'scene' && !run.pad.early && 'invisible')}><Pad options={run.pad.options} onAnswer={answer} given={view.kind === 'scene' ? view.given : null} reveal={reveal} /></div>
        ) : !screen && active ? <PauseFoot show={isTimed(phase)} onPause={pause} /> : null}
        {kind === 'demo' && active && <p className="mx-3 mb-3 rounded-[20px] px-4 py-3 text-center text-[16px] leading-snug font-medium wide-low:hidden" role="status" style={{ background: '#6340F2' }}>{screen ? r.run.demo : r.run.demoBall}</p>}
      </div>

      {phase === 'paused' && (
        <PauseView
          resumeIn={resumeIn} interrupted={interrupted} test={kind === 'test' || !!fullSelf} onResume={resume} onRestart={onRestart} onHelp={() => setHelp(true)} onExit={() => onExit()}
          onSkip={kind === 'training' && !fullSelf ? () => run.skipRound() : undefined}
          onFinish={kind === 'training' && !fullSelf && run.rounds.some((x) => x.length) ? () => { run.stop(); finish(); } : undefined}
        />
      )}
      <Sheet open={help} onClose={() => setHelp(false)} title={now.name}>
        <Steps steps={now.steps} />
        <LegendView legend={legends[run.block] ?? {}} />
      </Sheet>
    </div>
  );
}

function Intro({ title, blocks, legends, mode, test, onStart }: { title: string; blocks: SessionBlock[]; legends: Legend[]; mode: ReactiveMode; test: boolean; onStart: () => void }) {
  const r = useR();
  const text = useBlockText();
  const [first] = blocks;
  return (
    <div className="mx-auto max-w-lg px-5 pb-8">
      <h1 className="text-[32px] leading-tight">{title}</h1>
      <p className="mt-2 mb-5 text-muted">{r.modeNotes[mode]}</p>
      {test ? <><p className="mb-4 leading-relaxed">{r.test.conditions}</p><ol className="list-decimal space-y-1.5 pl-6 text-[17px] marker:font-bold marker:text-violet-ink">{blocks.map((b) => <li key={b.exercise}>{text(b, mode).name}</li>)}</ol></> : (
        <>
          {blocks.length > 1 && <h2 className="mb-2 text-[21px]">{text(first!, mode).name}</h2>}
          <Steps steps={text(first!, mode).steps} />
          <LegendView legend={legends[0] ?? {}} />
          {blocks.length > 1 && <p className="mt-5 text-muted">{r.run.nextUp}: {blocks.slice(1).map((b) => text(b, mode).name).join(', ')}.</p>}
        </>
      )}
      {mode === 'ball' && <div className="mt-6"><Note><b className="text-ink">{r.safety.title}.</b> {r.safety.items.join(' ')} {r.safety.quality}</Note></div>}
      <Button className="mt-7 w-full" onClick={onStart}><Play size={20} />{r.run.begin}</Button>
    </div>
  );
}

interface BodyProps { view: SessionView; run: ReactiveSession; answer: (a: Answer, at: number) => void; reveal: Answer[] | null; now: string; nextName: string; nextRound: string; legend: Legend | undefined }
function Body({ view, run, answer, reveal, now, nextName, nextRound, legend }: BodyProps) {
  const r = useR();
  const text = useSceneText();
  const live = view.kind === 'scene' && !view.verdict ? text(view.scene) : '';
  const zones = run.o.mode === 'screen' && view.kind === 'scene' && !!view.scene.zones;
  switch (view.kind) {
    case 'count':
      return (
        <div className="flex size-full flex-col items-center justify-center gap-[3cqmin] text-center">
          <p className="leading-none font-extrabold tabular-nums" style={{ fontSize: 'min(70cqw, 56cqh)' }}>{view.n}</p>
          <p className="text-[22px] font-semibold">{now}</p>
          <p className="text-[17px] text-white/75">{run.practising ? r.run.practice(run.current.practice!) : r.run.round(run.round + 1, run.current.rounds)}</p>
        </div>
      );
    case 'blank':
      return <div className="grid size-full place-items-center"><span className="size-4 rounded-full bg-white/30" /><span className="sr-only">{r.run.wait}</span></div>;
    case 'announce': {
      const a = view.announce;
      return (
        <div className="grid size-full place-items-center overflow-hidden" data-testid="announce" role="status">
          {a.rule ? <div><p className="mb-4 text-[26px] font-semibold">{run.round || run.share() > 0.02 ? r.run.newRule : r.run.rule}</p><RuleTable rule={a.rule} big /></div>
            : a.focus ? <div className="grid justify-items-center gap-[4cqmin]"><p className="font-semibold" style={{ fontSize: '7cqmin' }}>{r.run.focus}</p><FocusLine focus={a.focus} big /></div>
            : a.criterion ? <div className="grid justify-items-center gap-[6cqmin]"><Words text={r.run.act} share={13} /><BadgeSign badge={a.criterion} size="42cqmin" /></div>
            : a.mark && <div className="grid justify-items-center gap-[6cqmin]"><Words text={r.run.mark} share={11} /><ShapeSvg shape={a.mark} fill="#fff" size="42cqmin" /></div>}
        </div>
      );
    }
    case 'scene':
      return <><div className="size-full" aria-hidden={!zones}>{view.hidden ? null : <Scene scene={view.scene} onAnswer={zones ? answer : undefined} given={view.given} reveal={reveal} />}</div><p className="sr-only" aria-live="assertive">{live}</p></>;
    case 'rest':
      return (
        <div className="stage-scroll absolute inset-0 px-5" data-testid="rest">
          <div className="mx-auto flex min-h-full max-w-md flex-col items-center justify-center gap-2 py-4 text-center">
            <p className="text-[21px] text-white/75">{r.run.rest}</p>
            <p className="text-[112px] leading-none font-extrabold tracking-tighter tabular-nums" role="timer">{view.left}</p>
            <p className="mt-3 text-[21px] font-semibold">{r.run.nextUp}: {nextName}</p>
            <p className="text-white/75">{nextRound}</p>
            {legend && <div className="w-full rounded-[22px] bg-bg text-left text-ink [&>section]:mt-0"><LegendView legend={legend} /></div>}
            <button type="button" onClick={() => run.next()} className="mt-5 min-h-13 rounded-control bg-white/15 px-7 text-[17px] font-semibold">{r.run.now}</button>
          </div>
        </div>
      );
    default:
      return null;
  }
}

function Verdict({ verdict, valid, teach }: { verdict: 'right' | 'wrong' | 'missed' | 'held'; valid: Answer[]; teach: boolean }) {
  const { run } = useR();
  const ok = verdict === 'right' || verdict === 'held';
  return (
    <p className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2.5 text-[18px] leading-tight font-semibold" role="status" data-testid="verdict">
      <span className={cx('grid size-7 shrink-0 place-items-center rounded-full', ok ? 'bg-[#0B7A4B]' : 'bg-[#C62828]')}>{ok ? <Check size={18} strokeWidth={3} aria-hidden /> : <X size={18} strokeWidth={3} aria-hidden />}</span>
      {run[verdict]}
      {teach && !ok && valid.length > 0 && <span className="flex items-center gap-2 text-[16px] font-medium text-white/85">{run.correct}: <AnswerSign answer={valid[0]!} size={20} /></span>}
    </p>
  );
}

/** The way to the decision line. It fills once, and a pause holds it. */
function Gate({ run }: { run: ReactiveSession }) {
  const g = run.gate;
  const ms = useMemo(() => (g ? g.to - g.from : 0), [g]);
  if (!g) return null;
  return <div className="absolute inset-x-3 bottom-0 h-5 overflow-hidden rounded-full bg-white/15" aria-hidden data-testid="gate"><div key={g.from} className="h-full origin-left rounded-full bg-white" style={{ animation: `gate-bar ${ms}ms linear both`, animationPlayState: run.phase === 'paused' ? 'paused' : 'running' }} /></div>;
}
