import { COLOR_SHAPE } from '@/config/actions';
import { ShapeSvg, Swatch } from '@/components/Visual';
import { cx } from '@/design-system/ui';
import type { Legend as Data } from '../core/blocks';
import { DIRS, type ReactiveRule } from '../core/types';
import { DIGIT_DIR } from '../exercises/priority-reaction';
import { AnswerSign } from './signs';
import { useR } from './useReactive';

export function RuleTable({ rule, big }: { rule: ReactiveRule; big?: boolean }) {
  return (
    <div className={cx('flex items-center gap-5', big && 'wide-low:gap-10')}>
      <b className={cx('shrink-0 leading-none font-extrabold', big ? 'text-[84px]' : 'w-9 text-center text-[40px]')}>{rule.id}</b>
      <ul className={cx('grid min-w-0 flex-1', big ? 'gap-3' : 'gap-2')}>
        {rule.rows.map((row) => <li key={row.signal} className={cx('flex items-center gap-4 font-semibold', big ? 'text-[24px]' : 'text-[17px]')}><Swatch color={row.signal} shape={COLOR_SHAPE[row.signal]} size={big ? 56 : 40} /><AnswerSign answer={row.answer} size={big ? 34 : 24} /></li>)}
      </ul>
    </div>
  );
}

/** Rules to learn before the start, without a time limit. */
export function LegendView({ legend: l }: { legend: Data }) {
  const { run } = useR();
  if (!l.rules && !l.digits) return null;
  return (
    <section className="mt-6 rounded-[22px] bg-surface p-5" data-testid="legend">
      <h2 className="mb-4 text-[19px]">{run.learn}</h2>
      {l.rules && <div className="grid gap-7 sm:grid-cols-2">{l.rules.map((x) => <RuleTable key={x.id} rule={x} />)}</div>}
      {l.digits && (
        <ul className="grid gap-2 text-[17px] font-semibold sm:grid-cols-2">
          {DIRS.slice(0, l.digits).map((_, i) => <li key={i} className="flex items-center gap-4"><b className="w-10 text-center text-[28px] tabular-nums">{i + 1}</b><AnswerSign answer={DIGIT_DIR[i + 1]!} /></li>)}
          {l.shapes?.map((s) => <li key={s.shape} className="flex items-center gap-4"><span className="grid w-10 place-items-center"><ShapeSvg shape={s.shape} fill="currentColor" size={30} /></span><AnswerSign answer={s.answer} /></li>)}
        </ul>
      )}
    </section>
  );
}
