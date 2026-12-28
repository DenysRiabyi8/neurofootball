import { Check, ChevronLeft, ChevronRight, Goal } from 'lucide-react';
import { useState } from 'react';
import { useLocation } from 'wouter';
import { daysBetween, mondayOf, parseDay, shiftDay, weekdayOf } from '@/aerobic/core/days';
import { isMatch } from '@/aerobic/core/plan';
import type { Weekday, Weeks } from '@/aerobic/core/types';
import { toggleMatch } from '@/aerobic/service';
import { BottomBar, Note } from '@/aerobic/ui/parts';
import { useA, useFormat } from '@/aerobic/ui/useAero';
import { db } from '@/database/db';
import { Button, Confirm, cx, IconButton, PageHead, Section, Segmented, Sheet, Toggle } from '@/design-system/ui';
import { NotFound } from '@/pages/NotFound';
import { strengthMoves } from '../core/plan';
import { strengthEnd } from '../core/stats';
import { createStrengthPlan, moveStrengthSession, stopStrengthPlan } from '../service';
import { useS, useStrength } from '../ui/useStrength';

const WEEK: Weekday[] = [1, 2, 3, 4, 5, 6, 0];

export function NewStrengthPlan() {
  const s = useS();
  const x = s.plan;
  const { profile, plan, today, ready, calendar } = useStrength();
  const [, go] = useLocation();
  const [weeks, setWeeks] = useState<Weeks>(8);
  const [goal, setGoal] = useState(profile.goal);
  const monday = mondayOf(today) === today ? today : shiftDay(mondayOf(today), 7);
  const [start, setStart] = useState(monday);
  if (!ready) return <NotFound />;
  const create = async () => {
    await createStrengthPlan(db, weeks, start, goal);
    go('/strength/plan', { replace: true });
  };
  return (
    <main className="screen pb-36!">
      <PageHead title={x.newTitle} onBack={() => go(plan ? '/strength/plan' : '/strength')} />
      <Section title={x.weeks} className="mt-5"><Segmented label={x.weeks} value={weeks} options={([4, 6, 8, 12] as const).map((v) => ({ value: v, label: x.weeksN(v) }))} onChange={setWeeks} /></Section>
      {profile.experience === 'new' ? <div className="mt-6"><Note>{x.newbie}</Note></div> : (
        <Section title={x.goal}>
          <Segmented label={x.goal} value={goal} options={(['strength', 'power', 'maintain'] as const).map((v) => ({ value: v, label: s.goals[v] }))} onChange={setGoal} />
          <p className="mt-2 leading-relaxed text-muted">{x.goalNotes[goal]}</p>
        </Section>
      )}
      {monday !== today && <Section title={x.start}><Segmented label={x.start} value={start} options={[{ value: monday, label: x.startMonday }, { value: today, label: x.startToday }]} onChange={setStart} /></Section>}
      <div className="mt-6 space-y-2"><Note>{x.shared}</Note>{plan && <Note>{x.replace}</Note>}</div>
      <BottomBar><Button className="w-full" disabled={calendar.hold} onClick={() => void create()}>{x.create}</Button></BottomBar>
    </main>
  );
}

const LiftMark = ({ kind, done }: { kind: 'lift' | 'test'; done?: boolean }) => (done
  ? <span className="grid size-4 place-items-center rounded-full bg-mint-ink text-bg" aria-hidden><Check size={11} strokeWidth={3.5} /></span>
  : <span aria-hidden className={cx('size-3 bg-violet', kind === 'lift' ? 'rounded-[3px]' : 'rotate-45 rounded-[2px]')} />);
const RunMark = () => <span aria-hidden className="size-2.5 rounded-full border-2 border-muted" />;
const TeamMark = () => <span aria-hidden className="h-1 w-3 rounded-full bg-muted" />;

export function StrengthPlanPage() {
  const s = useS();
  const x = s.plan;
  const a = useA();
  const f = useFormat();
  const { plan, calendar, runs, done, today, ready } = useStrength();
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
      <PageHead title={x.title} onBack={() => go('/strength')} />
      {plan && <p className="mt-1 text-muted">{today < plan.start ? x.notStarted : today > strengthEnd(plan) ? x.finished : x.week(Math.floor(daysBetween(plan.start, today) / 7) + 1, plan.weeks)}. {s.goals[plan.goal]}. {f.short(plan.start)} – {f.short(strengthEnd(plan))}</p>}
      <div className="mt-5 flex items-center justify-between">
        <h2 className="text-[21px]" aria-live="polite">{f.month(month)}</h2>
        <div className="flex"><IconButton label={x.prev} onClick={() => turn(-1)}><ChevronLeft size={24} /></IconButton><IconButton label={x.next} onClick={() => turn(1)}><ChevronRight size={24} /></IconButton></div>
      </div>
      <div className="mt-2 grid grid-cols-7 text-center text-[13px] text-muted" aria-hidden>{WEEK.map((d) => <span key={d} className="py-1">{a.setup.weekdays[d]}</span>)}</div>
      <div className="grid grid-cols-7 gap-y-1" role="group" aria-label={x.calendar}>
        {cells.map((d) => {
          const own = plan?.sessions.find((y) => y.day === d);
          const run = runs.some((y) => y.day === d);
          const match = isMatch(calendar, d);
          const isDone = !!own && done.has(own.id);
          const team = calendar.teamDays.includes(weekdayOf(d));
          const label = [f.day(d), own && x.legend[own.kind], isDone && x.legend.done, run && x.legend.run, match && x.legend.match, team && x.legend.team].filter(Boolean).join(', ');
          return (
            <button key={d} type="button" aria-label={label} aria-pressed={d === day} aria-current={d === today ? 'date' : undefined} onClick={() => setDay(d)}
              className={cx('flex min-h-14 flex-col items-center gap-1 rounded-xl pt-2 text-[15px] tabular-nums transition-colors', d === day && 'bg-surface', d.slice(0, 7) !== month.slice(0, 7) && 'text-muted', d === today && 'font-bold text-violet-ink')}>
              {Number(d.slice(8))}
              <span className="flex h-4 items-center gap-1" aria-hidden>{own && <LiftMark kind={own.kind} done={isDone} />}{run && <RunMark />}{match && <Goal size={15} className="text-amber-ink" />}{team && !match && <TeamMark />}</span>
            </button>
          );
        })}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-[14px] text-muted">
        {([['lift', <LiftMark key="l" kind="lift" />], ['test', <LiftMark key="t" kind="test" />], ['done', <LiftMark key="d" kind="lift" done />], ['run', <RunMark key="r" />], ['match', <Goal key="m" size={15} className="text-amber-ink" aria-hidden />], ['team', <TeamMark key="c" />]] as const).map(([k, mark]) => <li key={k} className="flex items-center gap-1.5">{mark}{x.legend[k]}</li>)}
      </ul>
      <DayPanel key={day} day={day} />
      {notes && notes.length > 0 && <Section title={x.week(week + 1, plan!.weeks)}><ul className="list-disc space-y-1.5 pl-5 leading-relaxed marker:text-violet-ink">{notes.map((n) => <li key={n}>{x.weekNotes[n]}</li>)}</ul></Section>}
      <div className="mt-9 flex flex-col gap-3">
        <Button variant={plan ? 'outline' : 'primary'} onClick={() => go('/strength/plan/new')}>{x.newTitle}</Button>
        {plan && <Button variant="quiet" onClick={() => setStopping(true)}>{x.stop}</Button>}
      </div>
      <Confirm open={stopping} onClose={() => setStopping(false)} title={x.stopTitle} text={x.stopText} confirm={x.stop} onConfirm={() => { setStopping(false); void stopStrengthPlan(db); }} />
    </main>
  );
}

function DayPanel({ day }: { day: string }) {
  const s = useS();
  const x = s.plan;
  const a = useA();
  const f = useFormat();
  const { plan, calendar, runs, done, today, logs } = useStrength();
  const [, go] = useLocation();
  const [moving, setMoving] = useState(false);
  const own = plan?.sessions.find((y) => y.day === day);
  const isDone = !!own && done.has(own.id);
  const options = plan && own && moving ? strengthMoves(plan, own, calendar, runs, today) : [];
  return (
    <section className="mt-6 rounded-[26px] bg-surface p-5" aria-live="polite">
      <h2 className="text-[19px]">{f.day(day)}</h2>
      {own && plan ? (
        <>
          <p className="mt-2 text-[18px] font-semibold">{own.kind === 'test' ? s.dashboard.testDay : s.templates[own.template]}{own.kind === 'lift' && <span className="font-normal text-muted">, {s.phases[own.phase].toLowerCase()}{own.light && `, ${x.light}`}</span>}</p>
          {!isDone && own.notes.length > 0 && <ul className="mt-1 text-[15px] leading-relaxed text-muted">{own.notes.map((n) => <li key={n}>{x.notes[n]}.</li>)}</ul>}
          {isDone ? <p className="mt-1 text-mint-ink">{x.legend.done}</p> : day < today ? <p className="mt-1 leading-relaxed text-muted">{x.missed}</p> : (
            <div className="mt-4 flex gap-3"><Button className="flex-1" onClick={() => go(own.kind === 'test' ? '/strength/tests' : `/strength/session/${own.id}`)}>{x.open}</Button><Button variant="outline" className="flex-1" onClick={() => setMoving(true)}>{x.move}</Button></div>
          )}
        </>
      ) : plan && day >= plan.start && day <= strengthEnd(plan) && <p className="mt-1 text-muted">{x.rest}</p>}
      {logs.filter((l) => l.day === day && l.plannedId !== own?.id).map((l) => <p key={l.id} className="mt-2 text-muted">{s.templates[l.template]}: {l.minutes} {s.common.min}</p>)}
      {runs.filter((r) => r.day === day).map((r) => <p key={r.id} className="mt-2 text-muted">{x.running}: {r.kind === 'test' ? a.tests[r.testId!].name : a.protocols[r.protocolId!].name}</p>)}
      {day >= today && <div className="mt-3 border-t border-line pt-1"><Toggle label={x.match} checked={isMatch(calendar, day)} onChange={(on) => void toggleMatch(db, day, on)} /></div>}
      <Sheet open={moving} onClose={() => setMoving(false)} title={x.moveTo}>
        {options.length ? <div className="flex flex-col gap-2">{options.map((d) => <Button key={d} variant="soft" onClick={() => { setMoving(false); void moveStrengthSession(db, own!.id, d); }}>{f.day(d)}</Button>)}</div> : <p className="leading-relaxed text-muted">{x.noMove}</p>}
      </Sheet>
    </section>
  );
}
