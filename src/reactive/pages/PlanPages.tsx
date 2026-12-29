import { useState } from 'react';
import { useLocation } from 'wouter';
import { daysBetween, mondayOf, shiftDay } from '@/aerobic/core/days';
import { isMatch } from '@/aerobic/core/plan';
import type { Weekday } from '@/aerobic/core/types';
import { toggleMatch } from '@/aerobic/service';
import { BottomBar, Note } from '@/aerobic/ui/parts';
import { useA, useFormat } from '@/aerobic/ui/useAero';
import { Days } from '@/strength/ui/parts';
import { db } from '@/database/db';
import { Button, Confirm, PageHead, Section, Segmented, Toggle } from '@/design-system/ui';
import type { CycleWeeks, SessionMinutes } from '../core/types';
import { createCycle, stopCycle } from '../service';
import { MINUTES } from '../ui/launch';
import { MonthCalendar, WEEK } from '../ui/MonthCalendar';
import { useR, useReactive } from '../ui/useReactive';

export function NewCyclePage() {
  const r = useR();
  const x = r.plan;
  const a = useA();
  const { cycle, today } = useReactive();
  const [, go] = useLocation();
  const [weeks, setWeeks] = useState<CycleWeeks>(cycle?.weeks ?? 6);
  const [perWeek, setPerWeek] = useState<2 | 3 | 4>(cycle?.perWeek ?? 3);
  const [minutes, setMinutes] = useState<SessionMinutes>(cycle?.minutes ?? 10);
  const [days, setDays] = useState<Weekday[]>(cycle?.days ?? [1, 2, 4, 5]);
  const monday = mondayOf(today) === today ? today : shiftDay(mondayOf(today), 7);
  const [start, setStart] = useState(monday);
  const [failed, setFailed] = useState(false);
  const enough = days.length >= perWeek;
  const create = async () => {
    try {
      await createCycle(db, { weeks, perWeek, minutes, days, start });
      go('/reactive/plan', { replace: true });
    } catch {
      setFailed(true);
    }
  };
  return (
    <main className="screen pb-36!">
      <PageHead title={x.newTitle} onBack={() => go('/reactive/plan')} />
      <p className="mt-2 leading-relaxed text-muted">{x.honest}</p>
      <Section title={x.weeks}><Segmented label={x.weeks} value={weeks} options={([4, 6, 8] as const).map((v) => ({ value: v, label: x.weeksN(v) }))} onChange={setWeeks} /></Section>
      <Section title={x.perWeek}><Segmented label={x.perWeek} value={perWeek} options={([2, 3, 4] as const).map((v) => ({ value: v, label: String(v) }))} onChange={setPerWeek} /></Section>
      <Section title={x.days}><Days label={x.days} value={days} names={a.setup.weekdays} full={a.setup.weekdaysFull} order={WEEK} onChange={setDays} />{!enough && <p className="mt-2 text-red-ink" role="alert">{x.need(perWeek)}</p>}</Section>
      <Section title={x.minutes}><Segmented label={x.minutes} value={minutes} options={MINUTES.map((v) => ({ value: v, label: r.minutes(v) }))} onChange={setMinutes} /></Section>
      {monday !== today && <Section title={x.start}><Segmented label={x.start} value={start} options={[{ value: monday, label: x.monday }, { value: today, label: x.today }]} onChange={setStart} /></Section>}
      <div className="mt-6 space-y-2"><Note>{r.setup.calendarText}</Note>{cycle && <Note>{x.replace}</Note>}{failed && <Note tone="bad" role="alert">{r.error}</Note>}</div>
      <BottomBar><Button className="w-full" disabled={!enough} onClick={() => void create()}>{x.create}</Button></BottomBar>
    </main>
  );
}

export function PlanPage() {
  const r = useR();
  const x = r.plan;
  const f = useFormat();
  const { cycle, calendar, runs, lifts, done, today } = useReactive();
  const [, go] = useLocation();
  const [day, setDay] = useState(today);
  const [stopping, setStopping] = useState(false);
  const end = cycle && shiftDay(cycle.start, cycle.weeks * 7 - 1);
  const week = cycle ? Math.floor(daysBetween(cycle.start, day) / 7) : -1;
  const notes = cycle && week >= 0 && week < cycle.weeks ? cycle.weekNotes[week]! : null;
  return (
    <main className="screen screen-plain">
      <PageHead title={x.title} onBack={() => go('/reactive')} />
      {cycle && end ? <p className="mt-1 text-muted">{today < cycle.start ? x.notStarted : today > end ? x.finished : x.week(Math.floor(daysBetween(cycle.start, today) / 7) + 1, cycle.weeks)}. {f.short(cycle.start)} – {f.short(end)}</p> : <p className="mt-1 leading-relaxed text-muted">{x.none}. {x.noneText}</p>}
      <MonthCalendar sessions={cycle?.sessions ?? []} done={done} calendar={calendar} today={today} day={day} onDay={setDay} busy={(d) => [...runs, ...lifts].some((y) => y.day === d)} names={{ own: x.legend.own, other: x.legend.other }} />
      <DayPanel key={day} day={day} />
      {notes && notes.length > 0 && <Section title={x.week(week + 1, cycle!.weeks)}><ul className="list-disc space-y-1.5 pl-5 leading-relaxed marker:text-violet-ink">{notes.map((n) => <li key={n}>{x.weekNotes[n]}</li>)}</ul></Section>}
      <div className="mt-9 flex flex-col gap-3">
        <Button variant={cycle ? 'outline' : 'primary'} onClick={() => go('/reactive/plan/new')}>{x.newTitle}</Button>
        {cycle && <Button variant="quiet" onClick={() => setStopping(true)}>{x.stop}</Button>}
      </div>
      <Confirm open={stopping} onClose={() => setStopping(false)} title={x.stopTitle} text={x.stopText} confirm={x.stop} onConfirm={() => { setStopping(false); void stopCycle(db); }} />
    </main>
  );
}

function DayPanel({ day }: { day: string }) {
  const r = useR();
  const x = r.plan;
  const f = useFormat();
  const { cycle, calendar, runs, lifts, done, today } = useReactive();
  const [, go] = useLocation();
  const own = cycle?.sessions.find((y) => y.day === day);
  const isDone = !!own && done.has(own.id);
  const others = [runs.some((y) => y.day === day) && x.running, lifts.some((y) => y.day === day) && x.strength].filter(Boolean).join(', ');
  return (
    <section className="mt-6 rounded-[26px] bg-surface p-5" aria-live="polite">
      <h2 className="text-[19px]">{f.day(day)}</h2>
      {own ? (
        <>
          <p className="mt-2 text-[18px] font-semibold">{own.kind === 'test' ? x.kinds.test : r.goals[own.goal][0]}{own.kind !== 'test' && <span className="font-normal text-muted">, {x.kinds[own.kind].toLowerCase()}, {r.modes[own.mode].toLowerCase()}</span>}</p>
          {!isDone && own.notes.length > 0 && <ul className="mt-1 text-[15px] leading-relaxed text-muted">{own.notes.map((n) => <li key={n}>{x.notes[n]}.</li>)}</ul>}
          {isDone ? <p className="mt-1 text-mint-ink">{x.legend.done}</p> : day < today ? <p className="mt-1 leading-relaxed text-muted">{x.missed}</p> : <Button className="mt-4 w-full" onClick={() => go(own.kind === 'test' ? '/reactive/test' : `/reactive-run/cycle/${own.id}`)}>{own.kind === 'test' ? r.dashboard.assessGo : x.open}</Button>}
        </>
      ) : cycle && day >= cycle.start && day < shiftDay(cycle.start, cycle.weeks * 7) && <p className="mt-1 text-muted">{x.rest}</p>}
      {others && <p className="mt-2 text-muted">{x.other}: {others.toLowerCase()}</p>}
      {day >= today && <div className="mt-3 border-t border-line pt-1"><Toggle label={x.match} checked={isMatch(calendar, day)} onChange={(on) => void toggleMatch(db, day, on)} /></div>}
    </section>
  );
}
