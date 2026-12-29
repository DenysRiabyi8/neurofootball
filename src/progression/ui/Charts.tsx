import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Scatter, Tooltip, XAxis, YAxis } from 'recharts';
import { parseDay } from '@/aerobic/core/days';
import { useFormat } from '@/aerobic/ui/useAero';
import type { ForecastPoint } from '../core/engine';
import { useP } from './useProgression';

/** The same pair as in the other charts, checked for colour vision and contrast on both themes. */
const PLAN = 'var(--violet)';
const FACT = '#c77700';
const tick = { fill: 'var(--muted)', fontSize: 12 };
const axis = { tickLine: false, axisLine: false, tick } as const;
interface Row { at: number; day: string; value?: number; range?: [number, number]; fact?: number }

/** Forecast from the first day of the cycle, its range and the real results over it. */
export function ProgressChart({ points, facts, format, axisFormat, name }: { points: ForecastPoint[]; facts: { day: string; value: number }[]; format: (v: number) => string; axisFormat: (v: number) => string; name: string }) {
  const p = useP().track;
  const f = useFormat();
  const from = points[0]!.day;
  const shown = facts.filter((x) => x.day >= from);
  const rows = new Map<string, Row>();
  for (const x of points) rows.set(x.day, { at: parseDay(x.day).getTime(), day: x.day, value: x.value, range: [x.low, x.high] });
  for (const x of shown) rows.set(x.day, { ...(rows.get(x.day) ?? { at: parseDay(x.day).getTime(), day: x.day }), fact: x.value });
  const data = [...rows.values()].sort((a, b) => a.at - b.at);
  const values = [...points.flatMap((x) => [x.low, x.high]), ...shown.map((x) => x.value)];
  const [lo, hi] = [Math.min(...values), Math.max(...values)];
  const last = points.at(-1)!;
  return (
    <div>
      <ul className="mb-2 flex flex-wrap gap-x-5 gap-y-1 text-[14px] text-muted">
        <li className="flex items-center gap-1.5"><span aria-hidden className="h-0.5 w-4 rounded-full" style={{ background: PLAN }} />{p.expected}</li>
        <li className="flex items-center gap-1.5"><span aria-hidden className="h-3 w-4 rounded-[3px] opacity-20" style={{ background: PLAN }} />{p.range}</li>
        <li className="flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-full" style={{ background: FACT }} />{p.actual}</li>
      </ul>
      <div className="h-60" role="img" aria-label={`${name}. ${p.expected}: ${f.short(from)} ${format(points[0]!.value)}, ${f.short(last.day)} ${format(last.low)} – ${format(last.high)}. ${p.actual}: ${shown.map((x) => `${f.short(x.day)} ${format(x.value)}`).join(', ')}`}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 4 }} accessibilityLayer={false}>
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis dataKey="at" type="number" scale="time" domain={['dataMin', 'dataMax']} ticks={[data[0]!.at, data.at(-1)!.at]} tickFormatter={(at: number) => f.short(data.find((x) => x.at === at)?.day ?? from)} padding={{ left: 20, right: 20 }} {...axis} dy={6} />
            <YAxis width={46} domain={[lo - (hi - lo) * 0.05, hi + (hi - lo) * 0.05]} tickFormatter={axisFormat} tickCount={4} {...axis} />
            <Tooltip isAnimationActive={false} cursor={{ stroke: 'var(--muted)', strokeWidth: 1 }} content={({ active, payload }) => {
              const x = payload?.[0]?.payload as Row | undefined;
              return active && x ? (
                <div className="rounded-xl bg-ink px-3 py-2 text-[14px] text-bg tabular-nums">
                  <p className="opacity-75">{f.short(x.day)}</p>
                  {x.fact !== undefined && <p>{p.actual}: <b>{format(x.fact)}</b></p>}
                  {x.value !== undefined && x.range && <p>{p.expected}: <b>{format(x.range[0])} – {format(x.range[1])}</b></p>}
                </div>
              ) : null;
            }} />
            <Area dataKey="range" stroke="none" fill={PLAN} fillOpacity={0.16} connectNulls isAnimationActive={false} activeDot={false} />
            <Line dataKey="value" stroke={PLAN} strokeWidth={2} dot={false} connectNulls isAnimationActive={false} activeDot={false} />
            <Scatter dataKey="fact" fill={FACT} stroke="var(--bg)" strokeWidth={1.5} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
