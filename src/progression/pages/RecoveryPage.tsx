import { useState } from 'react';
import { useLocation } from 'wouter';
import { mondayOf, shiftDay } from '@/aerobic/core/days';
import { Fold, Note, NumberField, Scale } from '@/aerobic/ui/parts';
import { db } from '@/database/db';
import { Button, PageHead, Section } from '@/design-system/ui';
import { WeekChart } from '@/strength/pages/StrengthCharts';
import type { PgDaily, System } from '../core/types';
import { within } from '../core/validate';
import { saveDaily } from '../service';
import { useP, useProgression } from '../ui/useProgression';
import { ReadyList } from './Dashboard';

export function RecoveryPage() {
  const p = useP();
  const x = p.recovery;
  const { input, plan, today } = useProgression();
  const [, go] = useLocation();
  const saved = input.daily.find((d) => d.id === today);
  const [mark, setMark] = useState<PgDaily>(saved ?? { id: today, sleep: null, energy: null, legs: null, upper: null, hrRest: null, hrv: null });
  const [device, setDevice] = useState({ pulse: saved?.hrRest ? String(saved.hrRest) : '', hrv: saved?.hrv ? String(saved.hrv) : '' });
  const [state, setState] = useState<'idle' | 'saved' | 'range' | 'error'>('idle');
  const change = (patch: Partial<PgDaily>) => {
    setMark({ ...mark, ...patch });
    setState('idle');
  };
  const save = async () => {
    const hrRest = device.pulse ? Number(device.pulse) : null;
    const hrv = device.hrv ? Number(device.hrv) : null;
    if ((hrRest !== null && !within('hrRest', hrRest)) || (hrv !== null && !within('hrv', hrv))) return setState('range');
    await saveDaily(db, { ...mark, id: today, hrRest, hrv }).then(() => setState('saved'), () => setState('error'));
  };
  const monday = mondayOf(today);
  const weeks = Array.from({ length: 8 }, (_, i) => shiftDay(monday, (i - 7) * 7));
  // The strength and running sections count too: the body does not know which screen was open
  const lifted = [...input.logs.filter((l) => l.kind === 'strength').map((l) => ({ day: l.day, load: l.rpe * l.minutes })), ...input.outside.strLogs];
  const ran = [...input.logs.filter((l) => l.kind === 'aerobic').map((l) => ({ day: l.day, load: l.rpe * l.minutes })), ...input.outside.aeroLogs.map((l) => ({ day: l.day, load: l.rpe * l.minutes }))];
  const total = (list: { day: string; load: number }[], week: string) => Math.round(list.filter((l) => l.day >= week && l.day < shiftDay(week, 7)).reduce((s, l) => s + l.load, 0));
  const points = weeks.map((week) => ({ week, strength: total(lifted, week), other: total(ran, week) }));
  const factors = (Object.entries(plan.world.factors) as [System, number][]).filter(([, k]) => Math.abs(k - 1) >= 0.05);
  return (
    <main className="screen">
      <PageHead title={x.title} onBack={() => go('/progression')} />
      <Section title={x.morning} className="mt-5">
        <p className="-mt-1 mb-4 text-[15px] leading-relaxed text-muted">{x.morningNote}</p>
        <div className="space-y-5">{(['sleep', 'energy', 'legs', 'upper'] as const).map((k) => <Scale key={k} text={x[k]} value={mark[k] ?? undefined} onChange={(v) => change({ [k]: v })} />)}</div>
        <div className="mt-4 border-t border-line"><Fold title={x.device} open={!!device.pulse || !!device.hrv}><div className="grid grid-cols-2 items-end gap-3"><NumberField label={x.pulse} value={device.pulse} max={3} onChange={(pulse) => { setDevice({ ...device, pulse }); setState('idle'); }} /><NumberField label={x.hrv} value={device.hrv} max={3} onChange={(hrv) => { setDevice({ ...device, hrv }); setState('idle'); }} /></div></Fold></div>
        {(state === 'range' || state === 'error') && <div className="mt-4"><Note tone="bad" role="alert">{state === 'range' ? p.problems.range : p.log.error}</Note></div>}
        <Button className="mt-5 w-full" onClick={() => void save()}>{state === 'saved' ? x.saved : x.save}</Button>
        <p className="sr-only" role="status">{state === 'saved' && x.saved}</p>
      </Section>
      <Section title={x.ready}>
        <ReadyList plan={plan} causes />
        {!!factors.length && <ul className="mt-3 space-y-1 text-[15px] leading-relaxed">{factors.map(([s, k]) => <li key={s}><b>{p.systems[s]}.</b> {x.factor(Math.round((k - 1) * 100))}</li>)}</ul>}
      </Section>
      <Section title={x.load}>
        {points.some((y) => y.strength || y.other) ? <><WeekChart points={points} names={{ strength: p.kinds.strength, other: p.kinds.aerobic }} /><p className="mt-2 text-[14px] leading-relaxed text-muted">{x.loadNote}</p></> : <p className="leading-relaxed text-muted">{x.loadEmpty}</p>}
      </Section>
    </main>
  );
}
