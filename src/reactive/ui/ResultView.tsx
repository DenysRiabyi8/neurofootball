import { ArrowDown, ArrowRight, ArrowUp, Award, CircleCheck, RotateCcw, Trophy } from 'lucide-react';
import type { ReactNode } from 'react';
import { Facts } from '@/aerobic/ui/parts';
import { useFormat } from '@/aerobic/ui/useAero';
import { Section } from '@/design-system/ui';
import { useT } from '@/hooks/useData';
import { mmss } from '@/utils/date';
import { summariseSelf } from '../core/progression';
import type { ReactiveItemResult, ReactiveProgressionDecision, ReactiveTrainingSession, ScreenMetrics } from '../core/types';
import type { ReactiveOutcome } from '../service';
import { useR } from './useReactive';

type FactRow = [label: string, value: ReactNode, note?: ReactNode];

/** Only the values that this task can show. A missing value is left out, never replaced by a zero. */
export function useMetricRows() {
  const r = useR();
  const f = useFormat();
  const x = r.results;
  const ms = (n: number) => `${f.num(n)} ${r.ms}`;
  const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${f.num(Math.abs(n))} ${r.ms}`;
  return (m: ScreenMetrics): FactRow[] => [
    [x.accuracy, `${f.num(Math.round(m.accuracy))}%`],
    [x.correct, x.of(m.correct, m.trials)],
    [x.incorrect, m.incorrect], [x.missed, m.missed],
    ...(m.rtMedian !== null ? [[x.rtMedian, ms(m.rtMedian)]] as FactRow[] : []),
    ...(m.rtMean !== null ? [[x.rtMean, ms(m.rtMean)]] as FactRow[] : []),
    ...(m.rtSd !== null ? [[x.rtSd, ms(m.rtSd)]] as FactRow[] : []),
    ...(m.nogo ? [[x.commissions, x.of(m.commissions, m.nogo)], [x.omissions, x.of(m.omissions, m.go)]] as FactRow[] : []),
    ...(m.changes ? [[x.changeErrors, x.of(m.changeErrors, m.changes)]] as FactRow[] : []),
    ...(m.stops ? [[x.stopErrors, x.of(m.stopErrors, m.stops)]] as FactRow[] : []),
    ...(m.switches ? [[x.switchErrors, x.of(m.switchErrors, m.switches)]] as FactRow[] : []),
    ...(m.switchCost !== null ? [[x.switchCost, signed(m.switchCost)]] as FactRow[] : []),
    ...(m.interferenceCost !== null ? [[x.interferenceCost, signed(m.interferenceCost)]] as FactRow[] : []),
  ];
}

const ICONS = { progress: ArrowUp, maintain: ArrowRight, repeat: RotateCcw, regress: ArrowDown, recovery: ArrowDown };
/** Why the next training is harder, the same or easier. */
export function DecisionCard({ decision: d }: { decision: ReactiveProgressionDecision }) {
  const r = useR();
  const Icon = ICONS[d.action];
  const down = d.to.level < d.from.level || (d.to.level === d.from.level && d.to.step < d.from.step);
  const same = d.to.level === d.from.level && d.to.step === d.from.step;
  const place = (s: ReactiveProgressionDecision['to']) => `${r.level} ${s.level}, ${r.step(s.step)}`;
  return (
    <div className="rounded-[22px] bg-surface p-5" data-testid="decision">
      <p className="flex items-center gap-2.5 text-[19px] font-semibold"><Icon size={22} className="shrink-0 text-violet-ink" aria-hidden />{r.decisions[d.action]}</p>
      <p className="mt-2 leading-relaxed">{d.reasons.map((x) => r.reasons[x]).join(' ')}</p>
      {!same && <p className="mt-2 leading-relaxed text-muted">{r.results.from}: {place(d.from)}. {r.results.to}: {place(d.to)}.{d.changed && ` ${(down ? r.results.stepBack : r.results.stepChange)[d.changed]}.`}</p>}
    </div>
  );
}

function ItemResult({ item, mode, single }: { item: ReactiveItemResult; mode: ReactiveTrainingSession['mode']; single: boolean }) {
  const r = useR();
  const f = useFormat();
  const x = r.results;
  const rows = useMetricRows();
  const self = summariseSelf(item.rounds);
  const sum = (k: 'tasks' | 'changes' | 'rules' | 'fakes' | 'cancels') => item.rounds.reduce((n, round) => n + round.counts[k], 0);
  const rated = item.rounds.flatMap((round) => (round.self?.wrong === undefined ? [] : [round.self.wrong]));
  const m = item.metrics;
  // A difference in time exists in these tasks, but there may be too few answers to compare
  const few = m && ((item.exercise === 'rule-shift' && m.switchCost === null) || (item.exercise === 'priority-reaction' && m.interferenceCost === null));
  return (
    <section className="mt-9">
      <h2 className="text-[24px] leading-tight">{r.exercises[item.exercise].name}</h2>
      <p className="mt-1 text-muted">{r.level} {item.level}, {r.levels[item.level - 1]!.toLowerCase()}. {r.rounds(item.rounds.length)}, {mmss(item.rounds.reduce((n, round) => n + round.ms, 0))}</p>
      {m && <div className="mt-5"><h3 className="mb-1 text-[17px]">{x.measured}</h3><Facts rows={rows(m)} />{few && <p className="mt-2 text-[14px] leading-relaxed text-muted">{x.few}</p>}</div>}
      {self && (
        <div className="mt-5"><h3 className="mb-1 text-[17px]">{x.self}</h3>
          <Facts rows={[[x.decisions, r.self.shares[Math.round(self.decisions)]!.toLowerCase()], [x.losses, f.num(Math.round(self.losses * 10) / 10)], ...(rated.length ? [[x.wrong, f.num(Math.round((rated.reduce((a, b) => a + b, 0) / rated.length) * 10) / 10)]] as FactRow[] : []), [x.technique, x.of(Math.round(self.technique * 10) / 10, 5)]]} />
        </div>
      )}
      <div className="mt-5"><h3 className="mb-1 text-[17px]">{x.generated}</h3>
        <Facts rows={[[x.tasks, sum('tasks')], ...(([['changes', x.changes], ['rules', x.rules], ['fakes', x.fakes], ['cancels', x.cancels]] as const).filter(([k]) => sum(k)).map(([k, label]) => [label, sum(k)] as FactRow))]} />
      </div>
      <div className="mt-5">{single ? <h3 className="mb-2 text-[17px]">{x.next}</h3> : null}<DecisionCard decision={item.decision} /></div>
      {mode === 'screen' && item.exercise === 'chaos-football' && <p className="mt-3 text-[14px] leading-relaxed text-muted">{r.exercises['chaos-football'].measured}</p>}
    </section>
  );
}

export function SessionResult({ session: s }: { session: ReactiveTrainingSession }) {
  const r = useR();
  const x = r.results;
  return (
    <>
      {s.items.map((item, i) => <ItemResult key={i} item={item} mode={s.mode} single={s.items.length === 1} />)}
      {(s.cognitive !== null || s.physical !== null) && (
        <Section title={x.self}><Facts rows={[...(s.cognitive !== null ? [[x.cognitive, x.of(s.cognitive, 10)]] as FactRow[] : []), ...(s.physical !== null ? [[x.physical, x.of(s.physical, 10)]] as FactRow[] : [])]} /></Section>
      )}
      <Section title={x.notMeasured}><p className="leading-relaxed text-muted">{s.mode === 'ball' ? x.notMeasuredBall : `${x.notMeasuredScreen} ${x.device}`}</p></Section>
    </>
  );
}

const Reward = ({ icon, children }: { icon: ReactNode; children: ReactNode }) => <li className="flex items-center gap-2.5 rounded-control bg-surface px-4 py-3 font-semibold"><span className="shrink-0 text-violet-ink" aria-hidden>{icon}</span>{children}</li>;
export function Rewards({ outcome: o }: { outcome: ReactiveOutcome }) {
  const r = useR();
  const t = useT();
  const x = r.results;
  return (
    <ul className="mt-5 grid gap-2" role="status">
      {o.levelUp && <Reward icon={<Award size={20} />}>{x.levelUp(o.levelUp)}</Reward>}
      {o.best.map((id) => <Reward key={id} icon={<Trophy size={20} />}>{x.best}: {r.exercises[id].name}</Reward>)}
      {o.achievements.map((a) => <Reward key={a} icon={<Award size={20} />}>{x.unlocked}: {t.achievements[a][0]}</Reward>)}
      {o.challengeXp > 0 && <Reward icon={<CircleCheck size={20} />}>{x.challenge(o.challengeXp)}</Reward>}
      <Reward icon={<CircleCheck size={20} />}>+{o.session.xp} XP</Reward>
    </ul>
  );
}
