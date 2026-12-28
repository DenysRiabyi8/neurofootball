import { useMemo, useRef, useState } from 'react';
import { useLocation, useSearch } from 'wouter';
import { Effort, Facts, Note } from '@/aerobic/ui/parts';
import { db } from '@/database/db';
import { Button } from '@/design-system/ui';
import { sound } from '@/services/sound';
import { ASSESSMENT, assessmentSource } from '../core/assessment';
import { legendOf, toBlock } from '../core/blocks';
import { mergeMetrics } from '../core/scoring';
import type { ReactiveSession } from '../core/session';
import { ASSESSMENT_BLOCKS, type AssessmentBlockId, type ReactiveMode, type ReactiveRoundResult, type ScreenMetrics } from '../core/types';
import { type FinishedSession, itemState, type ReactiveOutcome, saveBallTest, saveReactiveProfile, saveReactiveSession, saveScreenTest } from '../service';
import { Missing } from '../ui/Missing';
import { type Plan, planFor } from '../ui/launch';
import { Rewards, SessionResult, useMetricRows } from '../ui/ResultView';
import { Stage } from '../ui/Stage';
import { useR, useReactive } from '../ui/useReactive';

export function RunPage({ kind, id }: { kind: string; id: string }) {
  const data = useReactive();
  const search = useSearch();
  // The plan is fixed at the start: saving changes the levels, and the finished training must not change with them
  const fixed = useRef<Plan | null>(null);
  const plan = (fixed.current ??= planFor(data, kind, id, new URLSearchParams(search)));
  if (kind === 'test' && id === 'screen') return <ScreenTest />;
  return plan ? <Training plan={plan} /> : <Missing />;
}

function useTitle() {
  const r = useR();
  return ({ title: x }: Plan) => ('exercise' in x ? r.exercises[x.exercise].name : 'ready' in x ? r.ready[x.ready][0] : 'goal' in x ? r.goals[x.goal][0] : 'name' in x ? x.name || r.builder.unnamed : r.test.ball);
}

function Training({ plan }: { plan: Plan }) {
  const r = useR();
  const title = useTitle()(plan);
  const { profile } = useReactive();
  const [, go] = useLocation();
  const [start] = useState(profile);
  const blocks = useMemo(() => plan.items.map((i) => toBlock(i, itemState(start, plan.mode, i), start.calibration, start.ownActions, plan.between)), [plan, start]);
  const legends = useMemo(() => plan.items.map((i) => legendOf(i, start.ownActions)), [plan, start]);
  const [rounds, setRounds] = useState<ReactiveRoundResult[][] | null>(null);
  const [turn, setTurn] = useState(0);
  const [failed, setFailed] = useState(false);
  const exit = () => go(plan.back, { replace: true });

  const done = async (s: ReactiveSession) => {
    if (plan.kind === 'demo') return exit();
    if (plan.kind !== 'ball-test') return setRounds(s.rounds);
    setRounds(s.rounds);
    try {
      const test = await saveBallTest(db, plan.items.flatMap((i, k) => (s.rounds[k]![0]?.self ? [{ exercise: i.exercise, self: s.rounds[k]![0]!.self! }] : [])));
      go(`/reactive/test/${test.id}`, { replace: true });
    } catch {
      setFailed(true);
    }
  };
  if (rounds && plan.kind === 'training') return <Finish plan={plan} title={title} rounds={rounds} onAgain={() => { sound.unlock(); setRounds(null); setTurn((n) => n + 1); }} onExit={exit} />;
  if (rounds && plan.kind === 'practice') return <PracticeEnd title={title} mode={plan.mode} rounds={rounds.flat()} onAgain={() => { setRounds(null); setTurn((n) => n + 1); }} onExit={exit} />;
  if (rounds) return failed ? <main className="screen screen-plain"><Note tone="bad" role="alert">{r.error}</Note><Button className="mt-5 w-full" onClick={exit}>{r.results.done}</Button></main> : null;
  return (
    <Stage
      key={turn} title={title} blocks={blocks} legends={legends} mode={plan.mode} kind={plan.kind === 'ball-test' ? 'training' : plan.kind} fullSelf={plan.kind === 'ball-test'}
      checkView={plan.mode === 'ball' && plan.kind !== 'demo' && !start.calibration.visible && turn === 0}
      onVisible={() => profile.updatedAt && void saveReactiveProfile(db, { calibration: { ...profile.calibration, visible: true } })}
      onDone={(s) => void done(s)} onExit={exit}
    />
  );
}

/** The last questions, then the saved result. */
function Finish({ plan, title, rounds, onAgain, onExit }: { plan: Plan; title: string; rounds: ReactiveRoundResult[][]; onAgain: () => void; onExit: () => void }) {
  const r = useR();
  const ball = plan.mode === 'ball';
  const [cognitive, setCognitive] = useState<number>();
  const [physical, setPhysical] = useState<number>();
  const [outcome, setOutcome] = useState<ReactiveOutcome | null>(null);
  const [failed, setFailed] = useState(false);
  const saving = useRef(false);
  const empty = !rounds.some((x) => x.length);

  const save = async (rated: boolean) => {
    if (saving.current) return;
    saving.current = true;
    const x: FinishedSession = {
      mode: plan.mode, source: plan.source, items: plan.items.map((item, i) => ({ item, rounds: rounds[i]! })), cognitive: rated ? cognitive ?? null : null, physical: rated ? physical ?? null : null,
      ...(plan.programId && { programId: plan.programId }), ...(plan.planId && { planId: plan.planId }), ...(plan.plannedId && { plannedId: plan.plannedId }),
    };
    try {
      setOutcome(await saveReactiveSession(db, x));
      setFailed(false);
      scrollTo(0, 0);
    } catch {
      setFailed(true);
    } finally {
      saving.current = false;
    }
  };
  if (outcome) {
    return (
      <main className="screen screen-plain" data-testid="reactive-results">
        <h1 className="mt-4 text-[32px] leading-tight">{r.results.title}</h1>
        <p className="mt-1 text-muted">{title}. {r.modes[plan.mode]}</p>
        <Rewards outcome={outcome} />
        <SessionResult session={outcome.session} />
        <div className="mt-9 grid gap-3 sm:grid-cols-2"><Button onClick={onExit}>{r.results.done}</Button><Button variant="outline" onClick={onAgain}>{r.results.again}</Button></div>
      </main>
    );
  }
  if (empty) return <main className="screen screen-plain"><h1 className="mt-4 text-[28px]">{title}</h1><p className="mt-3 mb-6 text-muted">{r.results.none}</p><div className="grid gap-3"><Button onClick={onAgain}>{r.results.again}</Button><Button variant="outline" onClick={onExit}>{r.results.done}</Button></div></main>;
  const ready = cognitive !== undefined && (!ball || physical !== undefined);
  return (
    <main className="screen screen-plain" data-testid="finish">
      <h1 className="mt-4 text-[32px] leading-tight">{r.self.finish}</h1>
      <p className="mt-2 mb-7 leading-relaxed text-muted">{r.self.finishNote}</p>
      <div className="space-y-6"><Effort label={r.self.cognitive} value={cognitive} onChange={setCognitive} />{ball && <Effort label={r.self.physical} value={physical} onChange={setPhysical} />}</div>
      {failed && <div className="mt-5"><Note tone="bad" role="alert">{r.error}</Note></div>}
      <div className="mt-7 grid gap-2"><Button disabled={!ready} onClick={() => void save(true)}>{r.self.save}</Button><Button variant="quiet" onClick={() => void save(false)}>{r.self.saveSkip}</Button></div>
    </main>
  );
}

function PracticeEnd({ title, mode, rounds, onAgain, onExit }: { title: string; mode: ReactiveMode; rounds: ReactiveRoundResult[]; onAgain: () => void; onExit: () => void }) {
  const r = useR();
  const rows = useMetricRows();
  const m = rounds[0]?.metrics;
  return (
    <main className="screen screen-plain" data-testid="practice-end">
      <h1 className="mt-4 text-[32px] leading-tight">{r.exercise.practice}</h1>
      <p className="mt-1 mb-5 text-muted">{title}. {r.exercise.practiceText}</p>
      {m ? <Facts rows={rows(m).slice(0, 4)} /> : <p className="leading-relaxed text-muted">{mode === 'ball' ? r.results.notMeasuredBall : r.results.none}</p>}
      <div className="mt-8 grid gap-3 sm:grid-cols-2"><Button onClick={onExit}>{r.results.done}</Button><Button variant="outline" onClick={onAgain}>{r.results.again}</Button></div>
    </main>
  );
}

function ScreenTest() {
  const r = useR();
  const [, go] = useLocation();
  const [failed, setFailed] = useState(false);
  const blocks = useMemo(() => ASSESSMENT_BLOCKS.map((id) => {
    const { practice, trials } = ASSESSMENT[id];
    // The practice has its own list, so the counted part keeps its fixed shares
    return { exercise: id, level: 1 as const, rounds: 1, amount: { trials }, restSec: 0, practice, source: (seed: number, first: boolean) => assessmentSource(id, seed, first ? practice : trials) };
  }), []);
  const done = async (s: ReactiveSession) => {
    const all = Object.fromEntries(ASSESSMENT_BLOCKS.map((id, i) => [id, mergeMetrics(s.rounds[i]!.flatMap((x) => (x.metrics ? [x.metrics] : [])))])) as Record<AssessmentBlockId, ScreenMetrics | null>;
    try {
      if (Object.values(all).some((x) => !x)) throw new Error('Unfinished assessment');
      const test = await saveScreenTest(db, all as Record<AssessmentBlockId, ScreenMetrics>);
      go(`/reactive/test/${test.id}`, { replace: true });
    } catch {
      setFailed(true);
    }
  };
  const exit = () => go('/reactive/test', { replace: true });
  if (failed) return <main className="screen screen-plain"><Note tone="bad" role="alert">{r.error}</Note><Button className="mt-5 w-full" onClick={exit}>{r.results.done}</Button></main>;
  return <Stage title={r.test.screen} blocks={blocks} legends={[]} mode="screen" kind="test" onDone={(s) => void done(s)} onExit={exit} />;
}
