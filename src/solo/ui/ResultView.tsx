import { ArrowDown, ArrowRight, ArrowUp, Award, CircleCheck, Feather, RotateCcw, Trophy } from 'lucide-react';
import type { ReactNode } from 'react';
import { Facts } from '@/aerobic/ui/parts';
import { useFormat } from '@/aerobic/ui/useAero';
import { Section } from '@/design-system/ui';
import { useT } from '@/hooks/useData';
import { useR } from '@/reactive/ui/useReactive';
import { mmss } from '@/utils/date';
import { summarise } from '../core/progression';
import { roundsOf, shownOf } from '../core/stats';
import type { LevelState, ProgressionDecision, Shown, SimulationItemResult, SimulationRound, SimulationSession } from '../core/types';
import type { SoloOutcome } from '../service';
import { useS } from './useSolo';

type FactRow = [label: string, value: ReactNode];
export function useShownRows() {
  const x = useS().results;
  return (n: Shown): FactRow[] => (['situations', 'pressure', 'windows', 'tempo', 'phases', 'goals'] as const).filter((k) => k === 'situations' || n[k] > 0).map((k) => [x[k], n[k]]);
}
/** Only answered questions. Nothing is filled in for the player. */
export function useSelfRows() {
  const s = useS();
  const x = s.results;
  const r = useR();
  const f = useFormat();
  const five = (n: number) => `${f.num(Math.round(n * 10) / 10)} ${s.progress.unit}`;
  return (rounds: Pick<SimulationRound, 'self'>[]): FactRow[] => {
    const m = summarise(rounds);
    const more = (['technique', 'adaptability', 'confidence', 'realism'] as const).flatMap((k): FactRow[] => (m[k] === null ? [] : [[s.self[k][0]!, five(m[k])]]));
    return [
      ...(m.decisions === null ? [] : [[x.decisions, r.self.shares[Math.round(m.decisions)]]] as FactRow[]),
      ...(m.control === null ? [] : [[x.control, five(m.control)]] as FactRow[]),
      ...(m.cognitive === null ? [] : [[x.cognitive, five(m.cognitive)]] as FactRow[]),
      ...(m.physical === null ? [] : [[x.physical, five(m.physical)]] as FactRow[]),
      ...(m.problem ? [[x.problem, s.problems[m.problem]]] as FactRow[] : []), ...more,
    ];
  };
}

const ICONS = { progress: ArrowUp, maintain: ArrowRight, repeat: RotateCcw, regress: ArrowDown, reduce: Feather };
export function DecisionCard({ decision: d }: { decision: ProgressionDecision }) {
  const s = useS();
  const r = useR();
  const Icon = ICONS[d.action];
  const place = (x: LevelState) => `${r.level} ${x.level}, ${r.step(x.step)}`;
  const moved = d.from.level !== d.to.level || d.from.step !== d.to.step;
  return (
    <div className="rounded-[22px] bg-surface p-5" data-testid="decision">
      <p className="flex items-center gap-2.5 text-[19px] font-semibold"><Icon size={22} className="shrink-0 text-violet-ink" aria-hidden />{s.decisions[d.action]}</p>
      <p className="mt-2 leading-relaxed">{d.reasons.map((x) => s.reasons[x]).join(' ')}</p>
      {d.changed && <p className="mt-2 leading-relaxed text-muted">{moved && `${r.results.from}: ${place(d.from)}. ${r.results.to}: ${place(d.to)}. `}{d.params.length > 0 && `${s.results.changed}: ${d.params.map((p) => s.params[p]).join(', ')}.`}</p>}
    </div>
  );
}

function Item({ item, single }: { item: SimulationItemResult; single: boolean }) {
  const s = useS();
  const r = useR();
  const own = useSelfRows()(item.rounds);
  return (
    <Section title={single ? s.results.self : s.scenarios[item.scenario].name}>
      <p className="mb-3 text-muted">{single && `${s.scenarios[item.scenario].name}. `}{r.level} {item.level}, {r.rounds(item.rounds.length)}</p>
      {own.length ? <Facts rows={own} /> : <p className="text-muted">{s.results.noSelf}</p>}
      <div className="mt-4"><DecisionCard decision={item.decision} /></div>
    </Section>
  );
}

export function SessionResult({ session }: { session: SimulationSession }) {
  const s = useS();
  const rows = useShownRows();
  return (
    <>
      {session.items.map((i, k) => <Item key={k} item={i} single={session.items.length === 1} />)}
      <Section title={s.results.shown}><Facts rows={[[s.results.time, mmss(session.ms)], [s.results.rounds, roundsOf(session)], ...rows(shownOf(session.items))]} /><p className="mt-3 text-[14px] leading-relaxed text-muted">{s.results.notMeasured}</p></Section>
    </>
  );
}

export function Rewards({ outcome: o }: { outcome: SoloOutcome }) {
  const s = useS();
  const r = useR();
  const t = useT();
  const line = 'flex items-center gap-3 leading-snug';
  return (
    <div className="mt-5 grid gap-3" role="status">
      <p className="text-[21px] font-semibold tabular-nums">+{o.session.xp} XP</p>
      {o.levelUp && <p className={line}><ArrowUp size={22} className="shrink-0 text-violet-ink" aria-hidden />{r.results.levelUp(o.levelUp)}</p>}
      {o.best.map((id) => <p key={id} className={line}><Trophy size={22} className="shrink-0 text-amber-ink" aria-hidden />{s.results.best}: {s.scenarios[id].name}</p>)}
      {o.achievements.map((id) => <p key={id} className={line}><Award size={22} className="shrink-0 text-violet-ink" aria-hidden />{r.results.unlocked}: {t.achievements[id][0]}</p>)}
      {o.challengeXp > 0 && <p className={line}><CircleCheck size={22} className="shrink-0 text-mint-ink" aria-hidden />{r.results.challenge(o.challengeXp)}</p>}
    </div>
  );
}
