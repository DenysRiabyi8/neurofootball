import { Check, ChevronLeft, ChevronRight, Goal } from 'lucide-react';
import { useState } from 'react';
import { useLocation } from 'wouter';
import { db } from '@/database/db';
import { Button, Confirm, cx, IconButton, PageHead, Section, Segmented, Sheet, Stepper, Toggle } from '@/design-system/ui';
import { NotFound } from '@/pages/NotFound';
import { daysBetween, mondayOf, parseDay, shiftDay, weekdayOf } from '../core/days';
import { isMatch, moveOptions } from '../core/plan';
import { planEnd } from '../core/stats';
import type { PlannedSession, Weekday, Weeks } from '../core/types';
import { createPlan, moveSession, saveOther, stopPlan, toggleMatch } from '../service';
import { BottomBar, Effort, Note } from '../ui/parts';
import { useDoseLabel } from '../ui/SessionInfo';
import { useA, useAero, useFormat } from '../ui/useAero';
import { useDose } from './Dashboard';

const WEEK: Weekday[] = [1, 2, 3, 4, 5, 6, 0];

export function NewPlan() {
  const a = useA();
  const x = a.plan;
  const { profile, plan, fitness, today, ready } = useAero();
  const [, go] = useLocation();
  const [weeks, setWeeks] = useState<Weeks>(6);
  const [goal, setGoal] = useState(profile.goal);
  const monday = mondayOf(today) === today ? today : shiftDay(mondayOf(today), 7);
  const [start, setStart] = useState(monday);
  if (!ready) return <NotFound />;
  const create = async () => {
    await createPlan(db, weeks, start, goal);
    go('/aerobic/plan', { replace: true });
  };
  return (
    <main className="screen pb-36!">
      <PageHead title={x.newTitle} onBack={() => go(plan ? '/aerobic/plan' : '/aerobic')} />
      <Section title={x.weeks} className="mt-5"><Segmented label={x.weeks} value={weeks} options={([4, 6, 8, 12] as const).map((v) => ({ value: v, label: x.weeksN(v) }))} onChange={setWeeks} /></Section>
      <Section title={x.goal}>
        <Segmented label={x.goal} value={goal} options={(['build', 'maintain'] as const).map((v) => ({ value: v, label: x.goals[v] }))} onChange={setGoal} />
        <p className="mt-2 leading-relaxed text-muted">{x.goalNote[goal]}</p>
      </Section>
      {monday !== today && <Section title={x.start}><Segmented label={x.start} value={start} options={[{ value: monday, label: x.startMonday }, { value: today, label: x.startToday }]} onChange={setStart} /></Section>}
      <div className="mt-6 space-y-2 empty:hidden">
        {!fitness.mas && !fitness.vift && <Note tone="warn">{x.noTest}</Note>}
        {plan && <Note>{x.replace}</Note>}
      </div>
      <BottomBar><Button className="w-full" disabled={profile.hold} onClick={() => void create()}>{x.create}</Button></BottomBar>
    </main>
  );
}

const sessionPath = (s: PlannedSession) => (s.kind === 'test' ? `/aerobic/test/${s.testId}` : `/aerobic/session/${s.id}`);

export function PlanPage() {
  const a = useA();
  const x = a.plan;
  const f = useFormat();
  const { plan, profile, logs, done, today, ready, lifting } = useAero();
  const [, go] = useLocation();
  const [day, setDay] = useState(today);
  const [month, setMonth] = useState(`${today.slice(0, 7)}-01`);
  const [stopping, setStopping] = useState(false);
  if (!ready) return <NotFound />;

  const week = plan ? Math.floor(daysBetween(plan.start, day) / 7) : -1;
  const notes = plan && week >= 0 && week < plan.weeks ? plan.weekNotes[week]! : null;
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
    <main className="screen screen-plain">
      <PageHead title={x.title} onBack={() => go('/aerobic')} />
      {plan && <p className="mt-1 text-muted">{today < plan.start ? x.notStarted : today > planEnd(plan) ? a.dashboard.done : a.weekOf(Math.floor(daysBetween(plan.start, today) / 7) + 1, plan.weeks)}. {x.goals[plan.goal]}. {f.short(plan.start)} – {f.short(planEnd(plan))}</p>}

      <div className="mt-5 flex items-center justify-between">
        <h2 className="text-[21px]" aria-live="polite">{f.month(month)}</h2>
        <div className="flex"><IconButton label={x.prev} onClick={() => turn(-1)}><ChevronLeft size={24} /></IconButton><IconButton label={x.nextMonth} onClick={() => turn(1)}><ChevronRight size={24} /></IconButton></div>
      </div>
      <div className="mt-2 grid grid-cols-7 text-center text-[13px] text-muted" aria-hidden>{WEEK.map((d) => <span key={d} className="py-1">{a.setup.weekdays[d]}</span>)}</div>
      <div className="grid grid-cols-7 gap-y-1" role="group" aria-label={x.calendar}>
        {cells.map((d) => {
          const s = plan?.sessions.find((y) => y.day === d);
          const match = isMatch(profile, d);
          const isDone = !!s && done.has(s.id);
          const team = profile.teamDays.includes(weekdayOf(d)) || logs.some((l) => l.day === d && l.kind === 'team');
          const lift = lifting.planned.has(d);
          const label = [f.day(d), lift && x.legend.lift, s && x.legend[s.kind], isDone && x.legend.done, match && x.legend.match, team && x.legend.team].filter(Boolean).join(', ');
          return (
            <button key={d} type="button" aria-label={label} aria-pressed={d === day} aria-current={d === today ? 'date' : undefined} onClick={() => setDay(d)}
              className={cx('flex min-h-14 flex-col items-center gap-1 rounded-xl pt-2 text-[15px] tabular-nums transition-colors', d === day && 'bg-surface', d.slice(0, 7) !== month.slice(0, 7) && 'text-muted', d === today && 'font-bold text-violet-ink')}>
              {Number(d.slice(8))}
              <span className="flex h-4 items-center gap-1" aria-hidden>{s && <Mark kind={s.kind} done={isDone} />}{lift && <LiftMark />}{match && <Goal size={15} className="text-amber-ink" />}{team && !match && <TeamMark />}</span>
            </button>
          );
        })}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-[14px] text-muted">
        {(['key', 'easy', 'test'] as const).map((k) => <li key={k} className="flex items-center gap-1.5"><Mark kind={k} />{x.legend[k]}</li>)}
        <li className="flex items-center gap-1.5"><Mark kind="key" done />{x.legend.done}</li>
        <li className="flex items-center gap-1.5"><Goal size={15} className="text-amber-ink" aria-hidden />{x.legend.match}</li>
        <li className="flex items-center gap-1.5"><TeamMark />{x.legend.team}</li>
        {lifting.planned.size > 0 && <li className="flex items-center gap-1.5"><LiftMark />{x.legend.lift}</li>}
      </ul>

      <DayPanel key={day} day={day} />
      {notes && notes.length > 0 && (
        <Section title={a.weekOf(week + 1, plan!.weeks)}><ul className="list-disc space-y-1.5 pl-5 leading-relaxed marker:text-violet-ink">{notes.map((n) => <li key={n}>{x.notes[n]}</li>)}</ul></Section>
      )}
      <div className="mt-9 flex flex-col gap-3">
        <Button variant={plan ? 'outline' : 'primary'} onClick={() => go('/aerobic/plan/new')}>{plan ? x.newTitle : x.create}</Button>
        {plan && <Button variant="quiet" onClick={() => setStopping(true)}>{x.stop}</Button>}
      </div>
      <Confirm open={stopping} onClose={() => setStopping(false)} title={x.stopTitle} text={x.stopText} confirm={x.stop} onConfirm={() => { setStopping(false); void stopPlan(db); }} />
    </main>
  );
}

function Mark({ kind, done }: { kind: PlannedSession['kind']; done?: boolean }) {
  if (done) return <span className="grid size-4 place-items-center rounded-full bg-mint-ink text-bg" aria-hidden><Check size={11} strokeWidth={3.5} /></span>;
  return <span aria-hidden className={cx('size-3', kind === 'key' ? 'rounded-full bg-violet' : kind === 'easy' ? 'rounded-full border-2 border-violet' : 'rotate-45 rounded-[2px] bg-violet')} />;
}
const LiftMark = () => <span aria-hidden className="size-2.5 rounded-[3px] border-2 border-muted" />;
const TeamMark = () => <span aria-hidden className="h-1 w-3 rounded-full bg-muted" />;

function DayPanel({ day }: { day: string }) {
  const a = useA();
  const x = a.plan;
  const f = useFormat();
  const { plan, profile, logs, done, today, lifting } = useAero();
  const [, go] = useLocation();
  const doseLabel = useDoseLabel();
  const doseOf = useDose();
  const [sheet, setSheet] = useState<'move' | 'load' | null>(null);
  const s = plan?.sessions.find((y) => y.day === day);
  const isDone = !!s && done.has(s.id);
  const options = plan && s && sheet === 'move' ? moveOptions(plan, s, profile, today) : [];
  const others = logs.filter((l) => l.day === day);
  return (
    <section className="mt-6 rounded-[26px] bg-surface p-5" aria-live="polite">
      <h2 className="text-[19px]">{f.day(day)}</h2>
      {s && plan ? (
        <>
          <p className="mt-2 text-[18px] font-semibold">{s.kind === 'test' ? a.tests[s.testId!].name : a.protocols[s.protocolId!].name}{s.light && <span className="font-normal text-muted">, {x.light}</span>}</p>
          {s.protocolId && !isDone && day >= today && <p className="tabular-nums text-muted">{doseLabel(s.protocolId, doseOf(s).dose)}</p>}
          {isDone ? <p className="mt-1 text-mint-ink">{x.legend.done}</p> : day < today ? <p className="mt-1 leading-relaxed text-muted">{x.missedNote}</p> : (
            <div className="mt-4 flex gap-3"><Button className="flex-1" onClick={() => go(sessionPath(s))}>{x.open}</Button><Button variant="outline" className="flex-1" onClick={() => setSheet('move')}>{x.move}</Button></div>
          )}
        </>
      ) : plan && day >= plan.start && day <= planEnd(plan) && <p className="mt-1 text-muted">{x.rest}</p>}
      {others.map((l) => <p key={l.id} className="mt-2 tabular-nums text-muted">{l.kind === 'run' ? a.protocols[l.protocolId!].name : l.kind === 'match' ? x.legend.match : a.progress.team}: {l.minutes} {a.units.min}, {a.load(l.load)}</p>)}
      {lifting.planned.has(day) && <p className="mt-2 text-muted">{x.legend.lift}</p>}
      <div className="mt-3 border-t border-line pt-1">
        {day >= today && <Toggle label={x.match} checked={isMatch(profile, day)} onChange={(on) => void toggleMatch(db, day, on)} />}
        {day <= today && <Button variant="soft" className="mt-2 w-full" onClick={() => setSheet('load')}>{x.addLoad}</Button>}
      </div>
      <Sheet open={sheet === 'move'} onClose={() => setSheet(null)} title={x.moveTo}>
        {options.length ? <div className="flex flex-col gap-2">{options.map((d) => <Button key={d} variant="soft" onClick={() => { setSheet(null); void moveSession(db, plan!.id, s!.id, d); }}>{f.day(d)}</Button>)}</div> : <p className="leading-relaxed text-muted">{x.noMove}</p>}
      </Sheet>
      <Sheet open={sheet === 'load'} onClose={() => setSheet(null)} title={x.addLoad}><LoadForm day={day} match={isMatch(profile, day)} onDone={() => setSheet(null)} /></Sheet>
    </section>
  );
}

function LoadForm({ day, match, onDone }: { day: string; match: boolean; onDone: () => void }) {
  const a = useA();
  const x = a.plan;
  const [kind, setKind] = useState<'team' | 'match'>(match ? 'match' : 'team');
  const [minutes, setMinutes] = useState(90);
  const [rpe, setRpe] = useState<number>();
  return (
    <div className="space-y-5">
      <Segmented label={x.addLoad} value={kind} options={[{ value: 'team', label: a.progress.team }, { value: 'match', label: x.addMatch }]} onChange={setKind} />
      <Stepper label={x.minutes} value={minutes} options={Array.from({ length: 24 }, (_, i) => (i + 1) * 5)} format={(v) => `${v} ${a.units.min}`} onChange={setMinutes} />
      <Effort label={a.report.rpe} value={rpe} onChange={setRpe} />
      <p className="text-[14px] leading-relaxed text-muted">{x.loadNote}</p>
      <Button className="w-full" disabled={rpe === undefined} onClick={() => { void saveOther(db, kind, day, minutes, rpe!); onDone(); }}>{a.report.save}</Button>
    </div>
  );
}
