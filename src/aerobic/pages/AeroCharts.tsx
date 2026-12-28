import type { ReactNode } from 'react';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { WeekPoint } from '../core/stats';
import type { AerobicTest } from '../core/types';
import { useA, useFormat } from '../ui/useAero';

const tick = { fill: 'var(--muted)', fontSize: 12 };
const axis = { tickLine: false, axisLine: false, tick } as const;
/** Checked for colour vision and contrast on both themes. */
const RUN = 'var(--violet)';
const OTHER = '#c77700';

const Tip = ({ title, children }: { title: string; children: ReactNode }) => <div className="rounded-xl bg-ink px-3 py-2 text-[14px] text-bg tabular-nums"><p className="opacity-75">{title}</p>{children}</div>;
const Key = ({ color }: { color: string }) => <span aria-hidden className="mr-1.5 inline-block size-2.5 rounded-[3px]" style={{ background: color }} />;

export function LoadChart({ points }: { points: WeekPoint[] }) {
  const p = useA().progress;
  const f = useFormat();
  return (
    <div>
      <ul className="mb-2 flex gap-5 text-[14px] text-muted"><li><Key color={RUN} />{p.loadRun}</li><li><Key color={OTHER} />{p.loadOther}</li></ul>
      <div className="h-52" role="img" aria-label={`${p.load}: ${points.map((x) => `${p.weekFrom(f.short(x.week))} ${p.loadRun} ${x.run}, ${p.loadOther} ${x.other}`).join('; ')}`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={points} margin={{ top: 8, right: 16, left: 0, bottom: 4 }} accessibilityLayer={false}>
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis dataKey="week" tickFormatter={f.short} interval={0} ticks={points.filter((_, i) => (points.length - 1 - i) % 2 === 0).map((x) => x.week)} {...axis} dy={6} />
            <YAxis width={42} tickCount={4} {...axis} />
            <Tooltip isAnimationActive={false} cursor={{ fill: 'var(--surface)' }} content={({ active, payload }) => {
              const x = payload?.[0]?.payload as WeekPoint | undefined;
              return active && x ? <Tip title={p.weekFrom(f.short(x.week))}><p>{p.loadRun}: <b>{x.run}</b></p><p>{p.loadOther}: <b>{x.other}</b></p><p>{p.total}: <b>{x.run + x.other}</b></p></Tip> : null;
            }} />
            <Bar dataKey="run" stackId="w" fill={RUN} stroke="var(--bg)" strokeWidth={1.5} maxBarSize={24} isAnimationActive={false} />
            <Bar dataKey="other" stackId="w" fill={OTHER} stroke="var(--bg)" strokeWidth={1.5} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/** One chart per test: different tests never share a line. */
export function TestChart({ tests, name, unit }: { tests: AerobicTest[]; name: string; unit: string }) {
  const f = useFormat();
  return (
    <div className="h-44" role="img" aria-label={`${name}: ${tests.map((x) => `${f.short(x.day)} ${f.num(x.value)} ${unit}`).join(', ')}`}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={tests} margin={{ top: 8, right: 8, left: 0, bottom: 4 }} accessibilityLayer={false}>
          <CartesianGrid vertical={false} stroke="var(--line)" />
          <XAxis dataKey="at" type="number" scale="time" domain={['dataMin', 'dataMax']} ticks={[tests[0]!.at, tests.at(-1)!.at]} tickFormatter={(at: number) => f.short(tests.find((x) => x.at === at)?.day ?? tests[0]!.day)} padding={{ left: 24, right: 24 }} {...axis} dy={6} />
          <YAxis width={42} domain={([lo, hi]: readonly [number, number]) => [Math.floor(lo * 0.95), Math.ceil(hi * 1.05)]} tickCount={4} {...axis} />
          <Tooltip isAnimationActive={false} cursor={{ stroke: 'var(--muted)', strokeWidth: 1 }} content={({ active, payload }) => {
            const x = payload?.[0]?.payload as AerobicTest | undefined;
            return active && x ? <Tip title={f.short(x.day)}><b>{f.num(x.value)} {unit}</b></Tip> : null;
          }} />
          <Line dataKey="value" stroke={RUN} strokeWidth={2} type="linear" isAnimationActive={false} dot={{ r: 4, fill: RUN, stroke: 'var(--bg)', strokeWidth: 2 }} activeDot={{ r: 6, fill: RUN, stroke: 'var(--bg)', strokeWidth: 2 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
