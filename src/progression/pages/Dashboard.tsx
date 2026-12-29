import { Activity, BookOpen, CalendarDays, Check, Dumbbell, Goal, HeartPulse, Moon, Plus, Settings2, Timer, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation } from 'wouter';
import { shiftDay } from '@/aerobic/core/days';
import { Note, RowLink } from '@/aerobic/ui/parts';
import { useFormat } from '@/aerobic/ui/useAero';
import { db } from '@/database/db';
import { Button, cx, IconButton, Section, Sheet } from '@/design-system/ui';
import { dayKey } from '@/utils/date';
import { barMax, EARLY, evening, type Plan } from '../core/engine';
import { type DayInfo, dayInfo } from '../core/explain';
import type { PlannedDay, System } from '../core/types';
import { startCycle } from '../service';
import { Hold } from '../ui/parts';
import { useShow } from '../ui/show';
import { useNames, useP, useProgression } from '../ui/useProgression';
import { useWhy } from '../ui/useWhy';

export function Dashboard() {
  const p = useP();
  const d = p.dashboard;
  const f = useFormat();
  const why = useWhy();
  const { input, plan, today, hold } = useProgression();
  const [, go] = useLocation();
  const [adding, setAdding] = useState(false);
  const { tracks, settings } = input;
  const active = !!tracks.length && !hold && today <= plan.end;
  const [next, ...later] = plan.days.filter((x) => x.exact);
  const add = (
    <div className="mt-4 grid gap-3">
      <Button onClick={() => go('/progression/new/strength')}><Dumbbell size={20} aria-hidden />{d.addStrength}</Button>
      {!tracks.some((t) => t.kind === 'aerobic') && <Button variant="outline" onClick={() => go('/progression/new/aerobic')}><Timer size={20} aria-hidden />{d.addAerobic}</Button>}
    </div>
  );
  return (
    <main className="screen">
      <header className="mt-2 flex items-center justify-between gap-3">
        <h1 className="text-[36px] leading-tight">{p.title}</h1>
        {!!tracks.length && <IconButton label={d.settings} onClick={() => go('/progression/settings')} className="-mr-3"><Settings2 size={24} /></IconButton>}
      </header>
      {active && <WeekStrip />}
      {hold ? <Hold /> : !tracks.length ? (
        <section className="mt-5 rounded-[26px] bg-surface p-5"><h2 className="text-[21px]">{d.introTitle}</h2><ol className="mt-3 space-y-2">{d.steps.map((s, i) => <li key={s} className="flex gap-3 leading-snug"><b className="text-violet-ink tabular-nums">{i + 1}</b>{s}</li>)}</ol>{add}</section>
      ) : today > plan.end ? (
        <section className="mt-5 rounded-[26px] bg-surface p-5">
          <h2 className="text-[21px]">{d.finished}</h2><p className="mt-1.5 mb-4 leading-normal text-muted">{d.finishedText}</p>
          <Button className="w-full" onClick={() => void startCycle(db, settings)}>{d.restart}</Button>
        </section>
      ) : next ? <NextCard s={next} /> : (
        <section className="mt-5 rounded-[26px] bg-surface p-5"><h2 className="text-[21px]">{d.empty}</h2><p className="mt-1.5 leading-normal text-muted">{d.emptyText}</p></section>
      )}

      {!!plan.flags.length && !hold && (
        <div className="mt-4"><Note tone="warn"><b className="block">{d.flags}</b><ul className="my-1 list-disc pl-5">{plan.flags.map((x) => <li key={x}>{p.flags[x]}</li>)}</ul>{p.flagsText}</Note></div>
      )}

      <nav className="mt-4" aria-label={p.title}>
        {active && later.map((s) => <RowLink key={s.key} href={`/progression/session/${s.key}`} icon={s.aerobic ? <Activity size={24} /> : <Dumbbell size={24} />} title={why.title(s)} note={`${s.day === today ? d.today : s.day === shiftDay(today, 1) ? d.tomorrow : f.day(s.day)}, ${why.brief(s)}`} />)}
        {!!tracks.length && <RowLink href="/progression/plan" icon={<CalendarDays size={24} />} title={d.plan} note={today <= plan.end ? d.planNote(plan.week + 1, settings.weeks) : undefined} />}
        {!!tracks.length && <RowLink href="/progression/recovery" icon={<HeartPulse size={24} />} title={d.recovery} note={<ReadyNote plan={plan} />} />}
        {!tracks.length && <RowLink href="/progression/science" icon={<BookOpen size={24} />} title={d.science} />}
      </nav>

      {!!tracks.length && (
        <Section title={d.tracks} action={!hold && <button type="button" onClick={() => setAdding(true)} className="flex min-h-12 items-center gap-1.5 px-1 font-semibold text-violet-ink"><Plus size={20} aria-hidden />{d.add}</button>}>
          {tracks.map((t) => <TrackRow key={t.id} id={t.id} />)}
        </Section>
      )}
      <Sheet open={adding} onClose={() => setAdding(false)} title={d.addTitle}>{add}</Sheet>
    </main>
  );
}

/** What a day looks like in one sign. A finished session comes first. */
export function DaySign({ d, size = 20 }: { d: DayInfo; size?: number }) {
  const Icon = d.logs.length ? Check : d.planned.some((s) => s.kind === 'strength') ? Dumbbell : d.planned.length ? Activity : d.match ? Goal : d.missed ? X : Moon;
  return <Icon size={size} aria-hidden />;
}
function WeekStrip() {
  const p = useP();
  const f = useFormat();
  const { input, plan, today } = useProgression();
  const why = useWhy();
  const first = shiftDay(input.settings.start, plan.week * 7);
  return (
    <ul className="mt-4 grid grid-cols-7 gap-1.5" aria-label={p.dashboard.week}>
      {Array.from({ length: 7 }, (_, i) => shiftDay(first, i)).map((day) => {
        const d = dayInfo(input, plan, day);
        const busy = d.logs.length || d.planned.length || d.match;
        const label = d.logs.length ? p.plan.done : [...d.planned.map(why.title), d.match && p.plan.match, d.missed && p.track.missed].filter(Boolean).join(', ') || p.plan.rest;
        return (
          <li key={day}>
            <Link href={`/progression/plan?day=${day}`} aria-label={`${f.day(day)}: ${label}`} aria-current={day === today ? 'date' : undefined} className={cx('grid justify-items-center gap-1.5 text-[13px]', day === today ? 'font-bold text-violet-ink' : 'text-muted')}>
              <span aria-hidden>{f.weekday(day)}</span>
              <span className={cx('grid h-11 w-full place-items-center rounded-xl', day === today ? 'bg-violet text-white' : d.logs.length ? 'bg-mint/15 text-mint-ink' : busy ? 'bg-surface text-ink' : 'text-muted')}><DaySign d={d} /></span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function TrackRow({ id }: { id: string }) {
  const p = useP();
  const f = useFormat();
  const show = useShow();
  const name = useNames();
  const { input, plan } = useProgression();
  const t = input.tracks.find((x) => x.id === id)!;
  const lift = plan.world.strength[id];
  const run = plan.world.aerobic[id];
  const stopped = lift?.stopped || run?.stopped;
  const note = stopped ? p.dashboard.stopped : t.kind === 'strength' ? p.dashboard.max(f.num(Math.round(barMax(t, lift!, input.settings)))) : run?.anchor ? p.dashboard.anchor(show.rate(t.activity, run.anchor.value)) : p.dashboard.noAnchor;
  return <RowLink href={`/progression/track/${id}`} icon={t.kind === 'strength' ? <Dumbbell size={24} /> : <Activity size={24} />} title={name(t)} note={note} />;
}

/** One session, one reason, one button. */
function NextCard({ s }: { s: PlannedDay }) {
  const p = useP();
  const d = p.dashboard;
  const f = useFormat();
  const show = useShow();
  const name = useNames();
  const why = useWhy();
  const { input, today } = useProgression();
  const [, go] = useLocation();
  const now = s.day === today;
  const run = s.aerobic?.dose;
  const track = (id: string) => input.tracks.find((t) => t.id === id);
  const aerobic = s.aerobic && track(s.aerobic.trackId);
  return (
    <section className="mt-5 rounded-[26px] bg-surface p-5" data-testid="next">
      <p className="text-[15px] text-muted">{now ? d.today : `${input.logs.some((l) => l.day === today) ? d.doneToday : d.restToday}. ${s.day === shiftDay(today, 1) ? d.tomorrow : f.day(s.day)}`}</p>
      {run && aerobic?.kind === 'aerobic' && (
        <>
          <h2 className="mt-0.5 text-[21px]">{why.title(s)}</h2>
          <p className="mt-2 text-[44px] leading-none font-bold tracking-tight tabular-nums">{show.run(run)}</p>
          <p className="mt-2 text-[18px] tabular-nums">{run.target ? show.range(aerobic.activity, run.target) : p.session.effortOf(...run.rpe)}</p>
        </>
      )}
      {s.strength.map(({ trackId, dose }) => {
        const t = track(trackId);
        return t?.kind === 'strength' && (
          <div key={trackId} className="mb-4 last-of-type:mb-0">
            <h2 className="mt-0.5 text-[21px]">{name(t)}</h2>
            <p className={cx('mt-2 leading-none font-bold tracking-tight tabular-nums', s.strength.length > 1 ? 'text-[32px]' : 'text-[44px]')}>{show.load(t, dose.load)}</p>
            <p className="mt-2 text-[18px]">{show.sets(dose)}</p>
          </div>
        );
      })}
      <p className="mt-3 leading-relaxed text-muted">{why.day(s)}</p>
      <Button className="mt-4 w-full" onClick={() => go(`/progression/session/${s.key}`)}>{now ? d.start : d.open}</Button>
    </section>
  );
}

const SYSTEMS: System[] = ['legs', 'upper', 'cardio'];
/** A day is honest, an hour is not. The first evening the plan itself treats as recovered. */
const roughDay = (at: number) => {
  const day = dayKey(at - EARLY);
  return at - EARLY <= evening(day) ? day : shiftDay(day, 1);
};
function ReadyNote({ plan }: { plan: Plan }) {
  const p = useP();
  const f = useFormat();
  if (!plan.ready.length) return <span className="text-mint-ink">{p.dashboard.allReady}</span>;
  return <>{p.dashboard.notReady(f.short(roughDay(Math.max(...plan.ready.map((r) => r.to)))))}</>;
}
/** Approximate time for each system. Nothing is promised to the hour. */
export function ReadyList({ plan }: { plan: Plan }) {
  const p = useP();
  const f = useFormat();
  const { input } = useProgression();
  return (
    <>
      <ul className="space-y-5">
        {SYSTEMS.map((system) => {
          const r = plan.ready.find((x) => x.system === system);
          const stage = !r ? 2 : r.from <= input.now ? 1 : 0;
          return (
            <li key={system}>
              <p className="flex items-baseline justify-between gap-4"><span className="font-semibold">{p.systems[system]}</span><span className={cx('text-right font-semibold', ['text-red-ink', 'text-amber-ink', 'text-mint-ink'][stage])}>{p.recovery.stages[stage]}</span></p>
              <span className="mt-2 grid grid-cols-3 gap-1" aria-hidden>{[0, 1, 2].map((i) => <span key={i} className={cx('h-2 rounded-full', i <= stage ? ['bg-red', 'bg-amber', 'bg-mint'][stage] : 'bg-track')} />)}</span>
              {r && <p className="mt-1.5 text-[14px] leading-snug text-muted">{stage === 1 ? p.dashboard.readyHard(f.short(roughDay(r.to))) : p.dashboard.readyFrom(f.short(roughDay(r.from)), f.short(roughDay(r.to)))}, {p.recovery.causes[r.cause]}</p>}
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-[14px] leading-relaxed text-muted">{p.dashboard.readyText}</p>
    </>
  );
}
