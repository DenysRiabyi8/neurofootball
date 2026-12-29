import { Activity, BookOpen, CalendarDays, Dumbbell, HeartPulse, Settings2, Timer } from 'lucide-react';
import { useLocation } from 'wouter';
import { Note, RowLink } from '@/aerobic/ui/parts';
import { useFormat } from '@/aerobic/ui/useAero';
import { db } from '@/database/db';
import { Button, IconButton, PageHead, Section } from '@/design-system/ui';
import { dayKey } from '@/utils/date';
import { barMax, evening, type Plan } from '../core/engine';
import type { PlannedDay, System } from '../core/types';
import { startCycle } from '../service';
import { Hold } from '../ui/parts';
import { useShow } from '../ui/show';
import { useNames, useP, useProgression } from '../ui/useProgression';

export function Dashboard() {
  const p = useP();
  const d = p.dashboard;
  const { input, plan, today, hold } = useProgression();
  const [, go] = useLocation();
  const { tracks, settings } = input;
  const nearest = plan.days.filter((x) => x.exact);
  const hasRun = tracks.some((t) => t.kind === 'aerobic');
  const add = (
    <div className="mt-4 grid gap-3">
      <Button variant={tracks.length ? 'outline' : 'primary'} onClick={() => go('/progression/new/strength')}><Dumbbell size={20} aria-hidden />{d.addStrength}</Button>
      {!hasRun && <Button variant="outline" onClick={() => go('/progression/new/aerobic')}><Timer size={20} aria-hidden />{d.addAerobic}</Button>}
    </div>
  );
  return (
    <main className="screen screen-plain">
      <PageHead title={p.title} onBack={() => go('/training')} action={!!tracks.length && <IconButton label={d.settings} onClick={() => go('/progression/settings')}><Settings2 size={24} /></IconButton>} />
      {hold ? <Hold /> : !tracks.length ? (
        <section className="mt-5 rounded-[26px] bg-surface p-5"><p className="leading-relaxed">{d.intro}</p>{add}</section>
      ) : today > plan.end ? (
        <section className="mt-5 rounded-[26px] bg-surface p-5">
          <h2 className="text-[21px]">{d.finished}</h2><p className="mt-1.5 mb-4 leading-normal text-muted">{d.finishedText}</p>
          <Button className="w-full" onClick={() => void startCycle(db, settings)}>{d.restart}</Button>
        </section>
      ) : nearest.length ? nearest.map((x, i) => <NextCard key={x.key} s={x} main={i === 0} />) : (
        <section className="mt-5 rounded-[26px] bg-surface p-5"><h2 className="text-[21px]">{d.empty}</h2><p className="mt-1.5 leading-normal text-muted">{d.emptyText}</p></section>
      )}

      {!!plan.flags.length && !hold && (
        <div className="mt-4"><Note tone="warn"><b className="block">{d.flags}</b><ul className="my-1 list-disc pl-5">{plan.flags.map((x) => <li key={x}>{p.flags[x]}</li>)}</ul>{p.flagsText}</Note></div>
      )}

      {!!tracks.length && (
        <>
          <Section title={d.ready}><ReadyList plan={plan} /></Section>
          <Section title={d.tracks}><div>{tracks.map((t) => <TrackRow key={t.id} id={t.id} />)}</div>{!hold && add}</Section>
        </>
      )}
      <nav className="mt-7 border-t border-line" aria-label={p.title}>
        {!!tracks.length && <RowLink href="/progression/plan" icon={<CalendarDays size={24} />} title={d.plan} note={today <= plan.end ? d.planNote(plan.week + 1, settings.weeks) : undefined} />}
        {!!tracks.length && <RowLink href="/progression/recovery" icon={<HeartPulse size={24} />} title={d.recovery} />}
        <RowLink href="/progression/science" icon={<BookOpen size={24} />} title={d.science} />
      </nav>
    </main>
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

/** The nearest session of each kind with its main numbers. */
function NextCard({ s, main }: { s: PlannedDay; main: boolean }) {
  const p = useP();
  const f = useFormat();
  const show = useShow();
  const name = useNames();
  const { input, today } = useProgression();
  const [, go] = useLocation();
  const now = s.day === today;
  const run = s.aerobic?.dose;
  const track = (id: string) => input.tracks.find((t) => t.id === id)!;
  const aerobic = s.aerobic && track(s.aerobic.trackId);
  return (
    <section className={`mt-5 rounded-[26px] p-5 ${main ? 'bg-surface' : 'border-[1.5px] border-line'}`}>
      <p className="text-[15px] text-muted">{now ? p.dashboard.today : f.day(s.day)}</p>
      <h2 className="mt-0.5 text-[24px]">{run && aerobic ? `${name(aerobic)}: ${p.types[run.type].toLowerCase()}` : p.kinds.strength}</h2>
      {run && aerobic?.kind === 'aerobic' && (
        <>
          <p className="mt-3 text-[38px] leading-none font-bold tracking-tight tabular-nums">{show.run(run)}</p>
          <p className="mt-2 text-muted">{run.target ? show.range(aerobic.activity, run.target) : p.session.effortOf(...run.rpe)}</p>
        </>
      )}
      {!!s.strength.length && (
        <ul className="mt-3 space-y-3">
          {s.strength.map(({ trackId, dose }) => {
            const t = track(trackId);
            return t.kind === 'strength' && (
              <li key={trackId}><p className="leading-snug text-muted">{name(t)}</p><p className="text-[28px] leading-tight font-bold tracking-tight tabular-nums">{show.load(t, dose.load)}<span className="ml-3 text-[19px] font-semibold">{dose.sets} × {dose.reps}</span></p></li>
            );
          })}
        </ul>
      )}
      <div className="mt-4 grid gap-3">
        {now && <Button onClick={() => go(`/progression/log/${s.key}`)}>{p.dashboard.log}</Button>}
        <Button variant={now || !main ? 'outline' : 'primary'} onClick={() => go(`/progression/session/${s.key}`)}>{p.dashboard.open}</Button>
      </div>
    </section>
  );
}

/** Approximate time for each system. Nothing is promised to the hour. */
export function ReadyList({ plan, causes }: { plan: Plan; causes?: boolean }) {
  const p = useP();
  const f = useFormat();
  const { input } = useProgression();
  // A whole part of the day is honest, a minute is not
  const when = (at: number) => {
    const day = dayKey(at);
    return at <= evening(day) ? f.short(day) : f.short(dayKey(at + 12 * 3_600_000));
  };
  return (
    <>
      <dl>
        {(['legs', 'upper', 'cardio'] as System[]).map((system) => {
          const r = plan.ready.find((x) => x.system === system);
          return (
            <div key={system} className="flex items-baseline justify-between gap-4 border-b border-line py-3 last:border-0">
              <dt className="shrink-0">{p.systems[system]}</dt>
              <dd className={`text-right leading-snug ${r ? 'text-ink' : 'font-semibold text-mint-ink'}`}>{r ? (r.from <= input.now ? p.dashboard.readyHard(when(r.to)) : p.dashboard.readyFrom(when(r.from), when(r.to))) : p.dashboard.readyNow}{causes && r && <span className="block text-[14px] text-muted">{p.recovery.causes[r.cause]}</span>}</dd>
            </div>
          );
        })}
      </dl>
      <p className="mt-2 text-[14px] leading-relaxed text-muted">{p.dashboard.readyText}</p>
    </>
  );
}
