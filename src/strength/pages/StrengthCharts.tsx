import type { ReactNode } from 'react';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useFormat } from '@/aerobic/ui/useAero';
import type { TrendPoint } from '../core/stats';
import { useS } from '../ui/useStrength';

const tick = { fill: 'var(--muted)', fontSize: 12 };
const axis = { tickLine: false, axisLine: false, tick } as const;
/** The same pair as in the running charts, checked for colour vision and contrast on both themes. */
const MAIN = 'var(--violet)';
const OTHER = '#c77700';
const Tip = ({ title, children }: { title: string; children: ReactNode }) => <div className="rounded-xl bg-ink px-3 py-2 text-[14px] text-bg tabular-nums"><p className="opacity-75">{title}</p>{children}</div>;
const Key = ({ color }: { color: string }) => <span aria-hidden className="mr-1.5 inline-block size-2.5 rounded-[3px]" style={{ background: color }} />;

/** With a scale, such as marks from 1 to 5, the axis shows the whole of it. */
export function TrendChart({ points, name, unit, scale }: { points: TrendPoint[]; name: string; unit: string; scale?: number[] }) {
  const f = useFormat();
  return (
    <div className="h-48" role="img" aria-label={`${name}: ${points.map((x) => `${f.short(x.day)} ${f.num(x.value)} ${unit}`).join(', ')}`}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 8, right: 8, left: 0, bottom: 4 }} accessibilityLayer={false}>
          <CartesianGrid vertical={false} stroke="var(--line)" />
          <XAxis dataKey="at" type="number" scale="time" domain={['dataMin', 'dataMax']} ticks={[points[0]!.at, points.at(-1)!.at]} tickFormatter={(at: number) => f.short(points.find((x) => x.at === at)?.day ?? points[0]!.day)} padding={{ left: 24, right: 24 }} {...axis} dy={6} />
          <YAxis width={42} domain={scale ? [scale[0]!, scale.at(-1)!] : ([lo, hi]: readonly [number, number]) => [Math.floor(lo * 0.95), Math.ceil(hi * 1.05)]} {...(scale ? { ticks: scale } : { tickCount: 4 })} {...axis} />
          <Tooltip isAnimationActive={false} cursor={{ stroke: 'var(--muted)', strokeWidth: 1 }} content={({ active, payload }) => {
            const x = payload?.[0]?.payload as TrendPoint | undefined;
            return active && x ? <Tip title={f.short(x.day)}><b>{f.num(x.value)} {unit}</b></Tip> : null;
          }} />
          <Line dataKey="value" stroke={MAIN} strokeWidth={2} type="linear" isAnimationActive={false} dot={{ r: 4, fill: MAIN, stroke: 'var(--bg)', strokeWidth: 2 }} activeDot={{ r: 6, fill: MAIN, stroke: 'var(--bg)', strokeWidth: 2 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export interface LoadPoint { week: string; strength: number; other: number }
export function WeekChart({ points, names }: { points: LoadPoint[]; names?: { strength: string; other: string } }) {
  const p = { ...useS().progress, ...names };
  const f = useFormat();
  return (
    <div>
      <ul className="mb-2 flex flex-wrap gap-x-5 text-[14px] text-muted"><li><Key color={MAIN} />{p.strength}</li><li><Key color={OTHER} />{p.other}</li></ul>
      <div className="h-52" role="img" aria-label={`${p.volume}: ${points.map((x) => `${p.weekFrom(f.short(x.week))} ${p.strength} ${x.strength}, ${p.other} ${x.other}`).join('; ')}`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={points} margin={{ top: 8, right: 16, left: 0, bottom: 4 }} accessibilityLayer={false}>
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis dataKey="week" tickFormatter={f.short} interval={0} ticks={points.filter((_, i) => (points.length - 1 - i) % 2 === 0).map((x) => x.week)} {...axis} dy={6} />
            <YAxis width={42} tickCount={4} {...axis} />
            <Tooltip isAnimationActive={false} cursor={{ fill: 'var(--surface)' }} content={({ active, payload }) => {
              const x = payload?.[0]?.payload as LoadPoint | undefined;
              return active && x ? <Tip title={p.weekFrom(f.short(x.week))}><p>{p.strength}: <b>{x.strength}</b></p><p>{p.other}: <b>{x.other}</b></p></Tip> : null;
            }} />
            <Bar dataKey="strength" stackId="w" fill={MAIN} stroke="var(--bg)" strokeWidth={1.5} maxBarSize={24} isAnimationActive={false} />
            <Bar dataKey="other" stackId="w" fill={OTHER} stroke="var(--bg)" strokeWidth={1.5} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
