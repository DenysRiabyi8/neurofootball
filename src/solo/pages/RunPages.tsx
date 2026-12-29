import { useMemo, useRef, useState } from 'react';
import { useLocation, useSearch } from 'wouter';
import { Note } from '@/aerobic/ui/parts';
import { db } from '@/database/db';
import { Button } from '@/design-system/ui';
import { Missing } from '@/reactive/ui/Missing';
import { useR } from '@/reactive/ui/useReactive';
import { sound } from '@/services/sound';
import type { SoloSession } from '../core/session';
import type { SimulationRound } from '../core/types';
import { itemState, saveSimulation, saveSoloProfile, saveSoloTest, type SoloOutcome } from '../service';
import { type Plan, planFor } from '../ui/launch';
import { Rewards, SessionResult } from '../ui/ResultView';
import { Stage } from '../ui/Stage';
import { useS, useSolo } from '../ui/useSolo';

export function RunPage({ kind, id }: { kind: string; id: string }) {
  const data = useSolo();
  const search = useSearch();
  // The plan is fixed at the start: saving changes the levels, and the finished training must not change with them
  const fixed = useRef<Plan | null>(null);
  const plan = (fixed.current ??= planFor(data, kind, id, new URLSearchParams(search)));
  return plan ? <Training plan={plan} /> : <Missing />;
}

function useTitle({ title: x }: Plan) {
  const s = useS();
  const r = useR();
  if ('scenario' in x) return s.scenarios[x.scenario].name;
  if ('ready' in x) return s.ready[x.ready][0];
  if ('mode' in x) return s.modes[x.mode][0];
  if ('name' in x) return x.name || s.builder.unnamed;
  if ('test' in x) return s.test.title;
  return x.cycle.length ? r.plan.title : s.programs.personal;
}

function Training({ plan }: { plan: Plan }) {
  const s = useS();
  const r = useR();
  const title = useTitle(plan);
  const { profile } = useSolo();
  const [, go] = useLocation();
  const [start] = useState(profile);
  const blocks = useMemo(() => plan.items.map((item) => ({ item, state: itemState(start, item), ...(plan.familiarSec && { familiarSec: plan.familiarSec }) })), [plan, start]);
  const [end, setEnd] = useState<{ outcome?: SoloOutcome; empty?: boolean; practice?: boolean; failed?: boolean } | null>(null);
  const [turn, setTurn] = useState(0);
  const saving = useRef(false);
  const last = useRef<SimulationRound[][]>([]);
  const exit = () => go(plan.back, { replace: true });
  const again = () => {
    sound.unlock();
    setEnd(null);
    setTurn((n) => n + 1);
  };

  const save = async () => {
    if (saving.current) return;
    saving.current = true;
    try {
      if (plan.kind === 'test') {
        const test = await saveSoloTest(db, plan.items.flatMap((i, k) => last.current[k]!.map((round) => ({ scenario: i.scenario, round }))));
        return go(`/solo/test/${test.id}`, { replace: true });
      }
      const outcome = await saveSimulation(db, {
        mode: plan.mode, items: plan.items.map((item, k) => ({ item, rounds: last.current[k]! })),
        ...(plan.programId && { programId: plan.programId }), ...(plan.planId && { planId: plan.planId }), ...(plan.plannedId && { plannedId: plan.plannedId }),
      });
      setEnd(outcome ? { outcome } : { empty: true });
      scrollTo(0, 0);
    } catch {
      setEnd({ failed: true });
    } finally {
      saving.current = false;
    }
  };
  const done = (x: SoloSession) => {
    if (plan.kind === 'demo') return exit();
    if (plan.kind === 'practice') return setEnd({ practice: true });
    last.current = x.rounds;
    void save();
  };

  if (!end) {
    return (
      <Stage
        key={turn} title={title} blocks={blocks} kind={plan.kind} space={start.space} betweenSec={plan.between} inside={start.rules.auto && start.rules.inside && plan.kind === 'training'} cues={start.cues}
        checkView={(plan.kind === 'training' || plan.kind === 'test') && !start.space.visible && turn === 0}
        onVisible={() => void saveSoloProfile(db, { space: { ...profile.space, visible: true } })}
        onDone={done} onExit={exit}
      />
    );
  }
  if (end.outcome) {
    return (
      <main className="screen screen-plain" data-testid="solo-results">
        <h1 className="mt-4 text-[32px] leading-tight">{s.results.title}</h1>
        <p className="mt-1 text-muted">{title}</p>
        <Rewards outcome={end.outcome} />
        <SessionResult session={end.outcome.session} />
        <div className="mt-9 grid gap-3 sm:grid-cols-2"><Button onClick={exit}>{r.results.done}</Button><Button variant="outline" onClick={again}>{r.results.again}</Button></div>
      </main>
    );
  }
  if (end.failed) return <main className="screen screen-plain"><h1 className="mt-4 mb-4 text-[28px]">{title}</h1><Note tone="bad" role="alert">{r.error}</Note><div className="mt-5 grid gap-3"><Button onClick={() => void save()}>{r.save}</Button><Button variant="quiet" onClick={exit}>{r.results.done}</Button></div></main>;
  return (
    <main className="screen screen-plain" data-testid={end.practice ? 'practice-end' : 'empty-end'}>
      <h1 className="mt-4 text-[32px] leading-tight">{end.practice ? s.scenario.practice : title}</h1>
      <p className="mt-2 leading-relaxed text-muted">{end.practice ? `${title}. ${s.scenario.practiceText}` : s.results.none}</p>
      <div className="mt-8 grid gap-3 sm:grid-cols-2"><Button onClick={exit}>{r.results.done}</Button><Button variant="outline" onClick={again}>{r.results.again}</Button></div>
    </main>
  );
}
