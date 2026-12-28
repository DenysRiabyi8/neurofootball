import { EXERCISES } from '@/config/exercises';
import { useData, useT } from '@/hooks/useData';
import type { ExerciseResult } from '@/types';
import { ModuleIcon } from './ModuleIcon';

export function useDateLabel() {
  const { prefs } = useData();
  const f = new Intl.DateTimeFormat(prefs.lang === 'uk' ? 'uk-UA' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  return (ts: number) => f.format(ts);
}

export function ResultRow({ r }: { r: ExerciseResult }) {
  const t = useT();
  const date = useDateLabel();
  return (
    <li className="flex items-center gap-3.5 border-b border-line py-3 last:border-0">
      <ModuleIcon id={EXERCISES[r.exerciseId].module} size={44} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{t.exercises[r.exerciseId].name}</p>
        <p className="text-[14px] text-muted">{t.common.level} {r.level}, {date(r.finishedAt)}</p>
      </div>
      <div className="text-right">
        <p className="text-[18px] font-bold tabular-nums">{r.accuracy === null ? <span className="text-[14px] font-medium text-muted">{t.results.unscored}</span> : `${r.accuracy}%`}</p>
        {r.rtMedian !== undefined && <p className="text-[13px] text-muted tabular-nums">{t.common.ms(r.rtMedian)}</p>}
      </div>
    </li>
  );
}
