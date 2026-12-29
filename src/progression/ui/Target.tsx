import { cx } from '@/design-system/ui';
import type { Input, Plan, Verdict } from '../core/engine';
import { judge } from '../core/explain';
import type { Track } from '../core/types';
import { clock, useShow } from './show';
import { useP } from './useProgression';

const TONE: Record<Verdict, string> = { done: 'text-mint-ink', real: 'text-mint-ink', bold: 'text-amber-ink', short: 'text-red-ink' };
/** The wanted result and an honest answer whether the plan is long enough for it. */
export function TargetCard({ x, plan, track }: { x: Input; plan: Pick<Plan, 'days' | 'world'>; track: Track }) {
  const p = useP();
  const { target } = p;
  const show = useShow();
  const view = judge(x, plan, track);
  if (!view) return null;
  const { verdict, weeks, thin } = view;
  const text = {
    done: [target.done],
    real: [target.real(p.weeks(weeks ?? 1))],
    bold: thin ? [target.thin] : [target.bold, weeks !== null && target.need(p.weeks(weeks))],
    short: weeks === null ? [target.short, target.never] : [target.short, target.need(p.weeks(weeks)), target.longer],
  }[verdict];
  return (
    <section className="mt-4 rounded-[26px] bg-surface p-5" data-testid="target">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-[17px]">{target.title}: <span className="tabular-nums">{track.kind === 'strength' ? show.load(track, view.target) : `${show.race(track.raceMetres!)}, ${clock(view.target)}`}</span></h2>
        <p className={cx('font-bold', TONE[verdict])}>{verdict === 'short' && weeks === null ? target.far : target.verdicts[verdict]}</p>
      </div>
      <p className="mt-2 leading-relaxed">{text.filter(Boolean).join(' ')}</p>
      <p className="mt-2 text-[14px] leading-relaxed text-muted">{target.note}</p>
    </section>
  );
}
