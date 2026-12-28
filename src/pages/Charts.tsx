import type { ReactNode } from 'react';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { DayPoint } from '@/analytics/stats';
import { useData, useT } from '@/hooks/useData';

type Key = 'accuracy' | 'reaction' | 'minutes';

/** One measure per chart, so no chart ever needs two axes. */
export default function Charts({ points }: { points: DayPoint[] }) {
  const t = useT();
  return (
    <div className="space-y-8">
      <Chart title={t.progress.accuracy} k="accuracy" points={points} format={(v) => `${v}%`} domain={[0, 100]} empty={t.progress.needScore} />
      <Chart title={t.progress.reaction} k="reaction" points={points} format={t.common.ms} domain={[0, 'auto']} empty={t.progress.needScore} />
      <Chart title={t.progress.minutes} k="minutes" points={points} format={t.common.minutes} domain={[0, 'auto']} empty={t.progress.noData} />
    </div>
  );
}

function Chart({ title, k, points, format, domain, empty }: { title: string; k: Key; points: DayPoint[]; format: (v: number) => string; domain: [number, number | 'auto']; empty: string }) {
  const { prefs } = useData();
  const f = new Intl.DateTimeFormat(prefs.lang === 'uk' ? 'uk-UA' : 'en-GB', { day: 'numeric', month: 'short' });
  const date = (ts: number) => f.format(ts);
  const values = points.filter((p) => p[k]);
  // Counted from the end, so today always has a label
  const step = points.length <= 7 ? 2 : points.length <= 30 ? 7 : 22;
  const ticks = points.filter((_, i) => (points.length - 1 - i) % step === 0).map((x) => x.ts);

  const axes = (
    <>
      <CartesianGrid vertical={false} stroke="var(--line)" />
      <XAxis dataKey="ts" tickFormatter={date} ticks={ticks} interval={0} padding={{ left: 14, right: 14 }} tickLine={false} axisLine={false} tick={{ fill: 'var(--muted)', fontSize: 12 }} dy={6} />
      <YAxis domain={domain} width={38} ticks={k === 'accuracy' ? [0, 25, 50, 75, 100] : undefined} tickCount={4} tickLine={false} axisLine={false} tick={{ fill: 'var(--muted)', fontSize: 12 }} />
      <Tooltip
        isAnimationActive={false} cursor={k === 'minutes' ? { fill: 'var(--surface)' } : { stroke: 'var(--muted)', strokeWidth: 1 }}
        content={({ active, payload }) => {
          const p = payload?.[0]?.payload as DayPoint | undefined;
          if (!active || !p || p[k] === null) return null;
          return <div className="rounded-xl bg-ink px-3 py-2 text-[14px] text-bg"><b className="tabular-nums">{format(p[k])}</b> <span className="opacity-75">{date(p.ts)}</span></div>;
        }}
      />
    </>
  );
  let chart: ReactNode;
  if (!values.length) chart = <p className="grid h-28 place-items-center rounded-card bg-surface px-6 text-center text-muted">{empty}</p>;
  else {
    chart = (
      <div className="h-48" role="img" aria-label={`${title}: ${values.map((p) => `${date(p.ts)} ${format(p[k]!)}`).join(', ')}`}>
        <ResponsiveContainer width="100%" height="100%">
          {k === 'minutes' ? (
            <BarChart data={points} margin={{ top: 8, right: 4, left: 0, bottom: 4 }} accessibilityLayer={false}>
              {axes}<Bar dataKey={k} fill="var(--violet)" radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />
            </BarChart>
          ) : (
            <LineChart data={points} margin={{ top: 8, right: 8, left: 0, bottom: 4 }} accessibilityLayer={false}>
              {axes}<Line dataKey={k} stroke="var(--violet)" strokeWidth={2} connectNulls type="linear" isAnimationActive={false} dot={{ r: 4, fill: 'var(--violet)', stroke: 'var(--bg)', strokeWidth: 2 }} activeDot={{ r: 6, fill: 'var(--violet)', stroke: 'var(--bg)', strokeWidth: 2 }} />
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>
    );
  }
  return <div><h3 className="mb-3 text-[17px]">{title}</h3>{chart}</div>;
}
