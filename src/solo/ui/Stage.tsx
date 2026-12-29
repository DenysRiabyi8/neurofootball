import { Pause, Play, X } from 'lucide-react';
import { useRef, useState, useSyncExternalStore } from 'react';
import { Note } from '@/aerobic/ui/parts';
import { Button, cx, IconButton, Sheet } from '@/design-system/ui';
import { useT } from '@/hooks/useData';
import { isTimed } from '@/reactive/core/machine';
import { FootSign } from '@/reactive/ui/signs';
import { PauseFoot, PauseView, Progress, Steps, useStageRun, VisibleFoot } from '@/reactive/ui/stageKit';
import { useR } from '@/reactive/ui/useReactive';
import { VisibleTest } from '@/reactive/ui/VisibleTest';
import { sound } from '@/services/sound';
import { resolveRules } from '../core/levels';
import { type SessionBlock, type SessionKind, SoloSession } from '../core/session';
import type { TrainingSpaceProfile } from '../core/types';
import { SignLegend } from './Legend';
import { Scene, useStateText } from './Scene';
import { SelfForm } from './SelfForm';
import { useS, useTechnique } from './useSolo';

export interface StageProps {
  title: string;
  blocks: SessionBlock[];
  kind: SessionKind;
  space: TrainingSpaceProfile;
  betweenSec: number;
  /** A named problem makes the next round easier. */
  inside: boolean;
  /** Sound at each change of the situation. The countdown keeps its own. */
  cues: boolean;
  checkView: boolean;
  onVisible: () => void;
  onDone: (s: SoloSession) => void;
  onExit: () => void;
}
/** Restarting mounts a new session, so nothing from the old one can survive. */
export function Stage(props: StageProps) {
  const [attempt, setAttempt] = useState(0);
  return <StageInner key={attempt} {...props} onRestart={() => setAttempt((a) => a + 1)} />;
}

const rulesOf = (b: SessionBlock) => resolveRules(b.item.scenario, b.state, b.item.settings);

function StageInner({ title, blocks, kind, space, betweenSec, inside, cues, checkView, onVisible, onDone, onExit, onRestart }: StageProps & { onRestart: () => void }) {
  const t = useT();
  const r = useR();
  const s = useS();
  const technique = useTechnique();
  const say = useStateText();
  const [run] = useState(() => new SoloSession({
    blocks, kind, space, betweenSec, inside, checkView, seed: Math.floor(Math.random() * 2 ** 31),
    onCue: (c) => (cues || (c !== 'high' && c !== 'double')) && sound.play(c),
  }));
  useSyncExternalStore(run.subscribe, run.snapshot);
  const root = useRef<HTMLDivElement>(null);
  const { pause, resume, resumeIn, interrupted, finish } = useStageRun(run, root, () => onDone(run));
  const [help, setHelp] = useState(false);
  const { view, phase, rules } = run;
  const { item } = run.current;
  const text = s.scenarios[item.scenario];
  const last = run.round >= item.settings.rounds - 1;
  const next = last ? blocks[Math.min(run.block + 1, blocks.length - 1)]! : run.current;
  const roundName = r.run.round(run.round + 1, item.settings.rounds);

  if (view.kind === 'intro' || view.kind === 'familiar' || view.kind === 'self') {
    return (
      <div ref={root} key={`${view.kind}${run.block}${run.round}`} className="stage-scroll fixed inset-0 z-40 bg-bg pt-[calc(env(safe-area-inset-top)+8px)] pb-[env(safe-area-inset-bottom)] text-ink" data-phase={phase} data-view={view.kind}>
        <div className="mx-auto flex max-w-lg justify-end px-2"><IconButton label={t.stage.exit} onClick={onExit}><X size={24} /></IconButton></div>
        {view.kind === 'intro' && <Intro title={title} blocks={blocks} kind={kind} onStart={() => { sound.unlock(); run.next(); }} />}
        {view.kind === 'familiar' && (
          <div className="mx-auto max-w-lg px-5 pb-8">
            <p className="text-muted">{s.test.block(run.block + 1)}</p>
            <h1 className="mt-1 mb-4 text-[32px] leading-tight">{text.name}</h1>
            <Steps steps={text.how} />
            <h2 className="mt-7 mb-3 text-[19px]">{s.scenario.signs}</h2>
            <SignLegend rules={rules} />
            <p className="mt-6 mb-5 text-muted">{s.run.familiar(run.current.familiarSec!)}</p>
            <Button className="w-full" onClick={() => { sound.unlock(); run.next(); }}><Play size={20} />{s.run.familiarGo}</Button>
          </div>
        )}
        {view.kind === 'self' && <SelfForm title={kind === 'test' ? `${text.name}. ${s.test.block(run.block + 1)}` : `${text.name}. ${roundName}`} onDone={(x) => run.next(x)} />}
      </div>
    );
  }

  return (
    <div ref={root} className="stage bg-stage text-white" data-phase={phase} data-view={view.kind} data-scenario={item.scenario}>
      <div className="stage-head flex min-h-15 items-center gap-3 px-4 pt-1">
        <Progress run={run} />
        {rules.technique && view.kind === 'game' && <span className="flex max-w-[45vw] items-center gap-2 truncate text-[15px] font-semibold">{rules.technique === 'weak-foot' && <FootSign foot="right" size={20} />}{technique(rules.technique)}</span>}
        {isTimed(phase) && <IconButton label={t.stage.pause} onClick={pause} className="hidden bg-white/15 wide-low:grid"><Pause size={22} /></IconButton>}
      </div>
      <div className="stage-main relative min-h-0" inert={phase === 'paused'}>
        {view.kind === 'visible' ? (
          <div className="absolute inset-0 flex flex-col">
            <div className="px-5"><h1 className="text-[24px]">{r.run.visible}</h1><p className="mt-1 leading-snug text-white/80">{r.run.visibleText}</p></div>
            <div className="min-h-0 flex-1"><VisibleTest /></div>
          </div>
        ) : view.kind === 'rest' ? (
          <div className="stage-scroll absolute inset-0 px-5" data-testid="rest">
            <div className="mx-auto flex min-h-full max-w-md flex-col items-center justify-center gap-2 py-4 text-center">
              <p className="text-[21px] text-white/75">{r.run.rest}</p>
              <p className="text-[112px] leading-none font-extrabold tracking-tighter tabular-nums" role="timer">{view.left}</p>
              <p className="mt-3 text-[21px] font-semibold">{r.run.nextUp}: {s.scenarios[next.item.scenario].name}</p>
              <p className="text-white/75">{kind === 'test' ? s.test.block(run.block + 2) : last ? r.run.round(1, next.item.settings.rounds) : r.run.round(run.round + 2, item.settings.rounds)}</p>
              {!last && run.eased.length > 0 && <p className="mt-3 rounded-[18px] bg-white/10 px-5 py-3 leading-snug" data-testid="eased"><b>{s.run.easier}.</b> {s.run.easierText(run.eased.map((p) => s.params[p]).join(', '))}</p>}
              <button type="button" onClick={() => run.next()} className="mt-5 min-h-13 rounded-control bg-white/15 px-7 text-[17px] font-semibold">{r.run.now}</button>
            </div>
          </div>
        ) : (
          <div className="absolute inset-0 px-3 pb-2 [container-type:size]">
            {view.kind === 'count' && (
              <div className="flex size-full flex-col items-center justify-center gap-[3cqmin] text-center">
                <p className="leading-none font-extrabold tabular-nums" style={{ fontSize: 'min(66cqw, 50cqh)' }}>{view.n}</p>
                <p className="text-[22px] font-semibold">{text.name}</p>
                <p className="text-[17px] text-white/75">{run.practising ? s.run.familiar(run.current.familiarSec!) : kind === 'training' ? roundName : ''}</p>
                {rules.technique && <p className="text-[19px] font-semibold text-[#FFD466]">{s.run.technique}: {technique(rules.technique)}</p>}
                {rules.flashMs && <p className="text-[17px] text-[#FFD466]">{s.run.look}</p>}
              </div>
            )}
            {view.kind === 'blank' && <div className="grid size-full place-items-center"><span className="size-4 rounded-full bg-white/30" /></div>}
            {view.kind === 'game' && (
              <>
                <div className="size-full" aria-hidden><Scene key={`${view.index}.${view.turn}`} state={view.state} hidden={view.hidden} paused={phase === 'paused'} showGoal={rules.showGoal} showTempo={rules.showTempo && rules.tempos.length > 1} /></div>
                <p className="sr-only" aria-live="assertive">{say(view.state, rules.showGoal)}</p>
              </>
            )}
          </div>
        )}
      </div>
      <div className="stage-foot">
        {view.kind === 'visible' ? <VisibleFoot onYes={() => { sound.unlock(); onVisible(); run.next(); }} onExit={onExit} /> : <PauseFoot show={isTimed(phase)} onPause={pause} />}
        {kind === 'demo' && view.kind === 'game' && <p className={cx('mx-3 mb-3 min-h-22 rounded-[20px] bg-[#6340F2] px-5 py-3.5 text-[17px] leading-snug wide-low:min-h-0')} role="status"><b>{s.states[view.state.id][0]}.</b> {s.states[view.state.id][1]}</p>}
      </div>

      {phase === 'paused' && (
        <PauseView
          resumeIn={resumeIn} interrupted={interrupted} test={kind === 'test'} onResume={resume} onRestart={onRestart} onHelp={() => setHelp(true)} onExit={onExit}
          onSkip={kind === 'training' ? () => run.skipRound() : undefined}
          onFinish={kind === 'training' && run.rounds.some((x) => x.length) ? () => { run.stop(); finish(); } : undefined}
        />
      )}
      <Sheet open={help} onClose={() => setHelp(false)} title={text.name}><Steps steps={text.how} /><div className="mt-6"><SignLegend rules={rules} /></div></Sheet>
    </div>
  );
}

function Intro({ title, blocks, kind, onStart }: { title: string; blocks: SessionBlock[]; kind: SessionKind; onStart: () => void }) {
  const r = useR();
  const s = useS();
  const [first] = blocks;
  const text = s.scenarios[first!.item.scenario];
  return (
    <div className="mx-auto max-w-lg px-5 pb-8">
      <h1 className="text-[32px] leading-tight">{title}</h1>
      <p className="mt-2 mb-5 leading-relaxed text-muted">{s.run.intro}</p>
      {kind === 'test' ? <><p className="mb-4 leading-relaxed">{s.test.conditions}</p><ol className="list-decimal space-y-1.5 pl-6 text-[17px] marker:font-bold marker:text-violet-ink">{blocks.map((b) => <li key={b.item.scenario}>{s.scenarios[b.item.scenario].name}</li>)}</ol></> : (
        <>
          {blocks.length > 1 && <h2 className="mb-2 text-[21px]">{text.name}</h2>}
          <Steps steps={text.how} />
          <h2 className="mt-7 mb-3 text-[19px]">{s.scenario.signs}</h2>
          <SignLegend rules={rulesOf(first!)} />
          {blocks.length > 1 && <p className="mt-6 text-muted">{r.run.nextUp}: {blocks.slice(1).map((b) => s.scenarios[b.item.scenario].name).join(', ')}.</p>}
        </>
      )}
      <div className="mt-6"><Note><b className="text-ink">{r.safety.title}.</b> {r.safety.items.join(' ')} {r.safety.quality}</Note></div>
      <Button className="mt-7 w-full" onClick={onStart}><Play size={20} />{r.run.begin}</Button>
    </div>
  );
}
