import { cx } from '@/design-system/ui';
import { type IntervalPlan, steps } from './core';

export const COLOR = { ready: 'bg-track', work: 'bg-violet', rest: 'bg-[#8b8ea0]', setRest: 'bg-[#8b8ea0]', open: 'bg-amber' } as const;
const MAX = 60;

/** The session as a coloured line. A very long one shows its first set, then its beginning. */
export function Strip({ plan, small }: { plan: IntervalPlan; small?: boolean }) {
  let list = steps({ ...plan, ready: 0 });
  if (list.length > MAX) list = steps({ ...plan, ready: 0, sets: 1 }).slice(0, MAX);
  // An open part has no length, so it gets an average one
  const known = list.filter((s) => s.kind !== 'open');
  const average = known.length ? known.reduce((n, s) => n + s.sec, 0) / known.length : 1;
  return (
    <span aria-hidden className={cx('flex w-full overflow-hidden rounded-full', small ? 'h-1.5' : 'h-3.5', list.length > 30 ? 'gap-px' : 'gap-0.5')}>
      {list.map((s) => <span key={s.start} className={cx('min-w-0 rounded-[2px]', COLOR[s.kind])} style={{ flex: s.kind === 'open' ? average : s.sec }} />)}
    </span>
  );
}
