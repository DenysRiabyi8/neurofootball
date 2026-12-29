import { Check, ChevronLeft, ChevronRight, Goal } from 'lucide-react';
import { useState } from 'react';
import { daysBetween, mondayOf, parseDay, shiftDay, weekdayOf } from '@/aerobic/core/days';
import { isMatch } from '@/aerobic/core/plan';
import type { AerobicProfile, Weekday } from '@/aerobic/core/types';
import { useA, useFormat } from '@/aerobic/ui/useAero';
import { cx, IconButton } from '@/design-system/ui';
import { useR } from './useReactive';

export const WEEK: Weekday[] = [1, 2, 3, 4, 5, 6, 0];
interface Props {
  sessions: { id: string; day: string; kind: string }[];
  done: Set<string>;
  calendar: AerobicProfile;
  today: string;
  day: string;
  onDay: (day: string) => void;
  /** Another module has a training on this day. */
  busy: (day: string) => boolean;
  names: { own: string; other: string };
}

const OwnMark = ({ test, done }: { test: boolean; done?: boolean }) => (done
  ? <span className="grid size-4 place-items-center rounded-full bg-mint-ink text-bg" aria-hidden><Check size={11} strokeWidth={3.5} /></span>
  : <span aria-hidden className={cx('size-3 bg-violet', test ? 'rotate-45 rounded-[2px]' : 'rounded-[3px]')} />);
const OtherMark = () => <span aria-hidden className="size-2.5 rounded-full border-2 border-muted" />;
const TeamMark = () => <span aria-hidden className="h-1 w-3 rounded-full bg-muted" />;

/** One month of a development cycle next to matches, team days and the other modules. */
export function MonthCalendar({ sessions, done, calendar, today, day, onDay, busy, names }: Props) {
  const x = useR().plan;
  const a = useA();
  const f = useFormat();
  const [month, setMonth] = useState(`${today.slice(0, 7)}-01`);
  const legend = { ...x.legend, ...names };
  const first = mondayOf(month);
  const last = parseDay(month);
  last.setMonth(last.getMonth() + 1, 0);
  const cells = Array.from({ length: Math.ceil((daysBetween(first, month) + last.getDate()) / 7) * 7 }, (_, i) => shiftDay(first, i));
  const turn = (n: 1 | -1) => {
    const d = parseDay(month);
    d.setMonth(d.getMonth() + n);
    setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`);
  };
  return (
    <>
      <div className="mt-5 flex items-center justify-between">
        <h2 className="text-[21px]" aria-live="polite">{f.month(month)}</h2>
        <div className="flex"><IconButton label={x.prev} onClick={() => turn(-1)}><ChevronLeft size={24} /></IconButton><IconButton label={x.next} onClick={() => turn(1)}><ChevronRight size={24} /></IconButton></div>
      </div>
      <div className="mt-2 grid grid-cols-7 text-center text-[13px] text-muted" aria-hidden>{WEEK.map((d) => <span key={d} className="py-1">{a.setup.weekdays[d]}</span>)}</div>
      <div className="grid grid-cols-7 gap-y-1" role="group" aria-label={x.calendar}>
        {cells.map((d) => {
          const own = sessions.find((y) => y.day === d);
          const other = busy(d);
          const match = isMatch(calendar, d);
          const isDone = !!own && done.has(own.id);
          const team = calendar.teamDays.includes(weekdayOf(d));
          const label = [f.day(d), own && (own.kind === 'test' ? legend.test : legend.own), isDone && legend.done, other && legend.other, match && legend.match, team && legend.team].filter(Boolean).join(', ');
          return (
            <button key={d} type="button" aria-label={label} aria-pressed={d === day} aria-current={d === today ? 'date' : undefined} onClick={() => onDay(d)}
              className={cx('flex min-h-14 flex-col items-center gap-1 rounded-xl pt-2 text-[15px] tabular-nums transition-colors', d === day && 'bg-surface', d.slice(0, 7) !== month.slice(0, 7) && 'text-muted', d === today && 'font-bold text-violet-ink')}>
              {Number(d.slice(8))}
              <span className="flex h-4 items-center gap-1" aria-hidden>{own && <OwnMark test={own.kind === 'test'} done={isDone} />}{other && <OtherMark />}{match && <Goal size={15} className="text-amber-ink" />}{team && !match && <TeamMark />}</span>
            </button>
          );
        })}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-[14px] text-muted">
        {([['own', <OwnMark key="o" test={false} />], ['test', <OwnMark key="t" test />], ['done', <OwnMark key="d" test={false} done />], ['other', <OtherMark key="r" />], ['match', <Goal key="m" size={15} className="text-amber-ink" aria-hidden />], ['team', <TeamMark key="c" />]] as const).map(([k, mark]) => <li key={k} className="flex items-center gap-1.5">{mark}{legend[k]}</li>)}
      </ul>
    </>
  );
}
