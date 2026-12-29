import { useState } from 'react';
import { useLocation, useSearch } from 'wouter';
import { Note, RowLink } from '@/aerobic/ui/parts';
import { useFormat } from '@/aerobic/ui/useAero';
import { PageHead } from '@/design-system/ui';
import { MonthCalendar } from '@/reactive/ui/MonthCalendar';
import { Activity, Dumbbell } from 'lucide-react';
import type { PlannedDay } from '../core/types';
import { isDay } from '../core/validate';
import { Hold } from '../ui/parts';
import { useShow } from '../ui/show';
import { useNames, useP, useProgression } from '../ui/useProgression';

export function PlanPage() {
  const p = useP();
  const f = useFormat();
  const { input, plan, today, hold } = useProgression();
  const [, go] = useLocation();
  const asked = new URLSearchParams(useSearch()).get('day');
  const [day, setDay] = useState(asked && isDay(asked) ? asked : today);
  const past = input.logs.map((l) => ({ id: l.id, day: l.day, kind: 'own' }));
  const ahead = plan.days.map((d) => ({ id: d.key, day: d.day, kind: d.notes.includes('check') ? 'test' : 'own' }));
  // One mark a day is enough: a finished session comes first
  const sessions = [...past, ...ahead].filter((s, i, all) => all.findIndex((y) => y.day === s.day) === i);
  const { strPlan, aeroPlan } = input.outside;
  const chosen = plan.days.filter((d) => d.day === day);
  const done = input.logs.filter((l) => l.day === day);
  const week = chosen[0] ? plan.weekNotes[chosen[0].week] : undefined;
  return (
    <main className="screen">
      <PageHead title={p.plan.title} onBack={() => go('/progression')} />
      {hold ? <Hold /> : (
        <>
          <MonthCalendar sessions={sessions} done={new Set(past.map((x) => x.id))} calendar={input.outside.calendar} today={today} day={day} onDay={setDay} busy={(d) => [strPlan, aeroPlan].some((y) => y?.sessions.some((s) => s.day === d))} names={p.plan.legend} />
          <section className="mt-8" aria-live="polite">
            <h2 className="mb-1 text-[21px]">{f.day(day)}</h2>
            {done.map((l) => {
              const id = l.aerobic?.trackId ?? l.strength[0]?.trackId;
              return id && input.tracks.some((t) => t.id === id) && <RowLink key={l.id} href={`/progression/track/${id}`} icon={l.kind === 'strength' ? <Dumbbell size={24} /> : <Activity size={24} />} title={l.aerobic ? p.types[l.aerobic.planned.type] : p.kinds.strength} note={`${l.minutes} ${p.units.min}`} />;
            })}
            {chosen.map((s) => <DayRow key={s.key} s={s} />)}
            {!chosen.length && !done.length && <p className="text-muted">{p.plan.none}</p>}
            {week && <div className="mt-3"><Note tone="warn">{week.map((n) => p.notes[n]).join(' ')}</Note></div>}
            <p className="mt-4 text-[14px] leading-relaxed text-muted">{p.plan.note}</p>
          </section>
        </>
      )}
    </main>
  );
}
function DayRow({ s }: { s: PlannedDay }) {
  const p = useP();
  const show = useShow();
  const name = useNames();
  const { input } = useProgression();
  const track = (id: string) => input.tracks.find((t) => t.id === id);
  const lifts = s.strength.map(({ trackId, dose }) => {
    const t = track(trackId);
    return t?.kind === 'strength' ? `${name(t)}: ${show.lift(t, dose)}` : '';
  });
  return <RowLink href={`/progression/session/${s.key}`} icon={s.aerobic ? <Activity size={24} /> : <Dumbbell size={24} />} title={s.aerobic ? `${name(track(s.aerobic.trackId))}: ${p.types[s.aerobic.dose.type].toLowerCase()}` : p.kinds.strength} note={s.aerobic ? show.run(s.aerobic.dose) : lifts.join('; ')} />;
}
