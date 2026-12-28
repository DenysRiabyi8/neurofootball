import { daysBetween, shiftDay, weekdayOf } from '@/aerobic/core/days';
import type { Weekday } from '@/aerobic/core/types';
import { dayLoad, type LoadInput } from './load';
import type { CycleNote, CycleSession, CycleWeekNote, CycleWeeks, ReactiveCycle, ReactiveGoal, ReactiveMode, SessionMinutes } from './types';

const LIGHT_WEEKS: Record<CycleWeeks, number[]> = { 4: [], 6: [4], 8: [4] };
/** Variety: neighbouring sessions train different things. */
const ROTATION: ReactiveGoal[] = ['adaptation', 'attention', 'inhibition', 'flexibility', 'ball', 'speed', 'reaction'];
const LEARN: ReactiveGoal[] = ['ball', 'flexibility', 'inhibition'];

export interface CycleInput extends Omit<LoadInput, 'day' | 'sessions' | 'aeroLogs' | 'strLogs'> {
  id: string;
  createdAt: number;
  start: string;
  weeks: CycleWeeks;
  minutes: SessionMinutes;
  perWeek: 2 | 3 | 4;
  days: Weekday[];
  today: string;
  /** Goals that need more work after the last test. They come first in the rotation. */
  focus?: ReactiveGoal[];
  /** The last week adds the mix of everything. */
  complex?: boolean;
  fixed?: CycleSession[];
}

export function buildCycle(x: CycleInput): ReactiveCycle {
  const sessions: CycleSession[] = [...(x.fixed ?? [])];
  const weekNotes: CycleWeekNote[][] = [];
  const goals = [...new Set([...(x.focus ?? []), ...ROTATION])];
  let turn = sessions.filter((s) => s.kind === 'build').length;
  for (let week = 1; week <= x.weeks; week++) {
    const notes: CycleWeekNote[] = [week === 1 ? 'start' : week === x.weeks ? 'retest' : LIGHT_WEEKS[x.weeks].includes(week) ? 'light' : 'build'];
    const lightWeek = LIGHT_WEEKS[x.weeks].includes(week) || week === x.weeks;
    const old = sessions.filter((s) => s.week === week);
    const days = Array.from({ length: 7 }, (_, i) => shiftDay(x.start, (week - 1) * 7 + i))
      .filter((d) => d >= x.today && x.days.includes(weekdayOf(d)) && !old.some((s) => s.day === d))
      .map((day) => ({ day, load: dayLoad({ ...x, day, sessions: [], aeroLogs: [], strLogs: [] }) }))
      .filter(({ load }) => load.matchTo !== 0);
    const want = Math.max(0, (lightWeek ? Math.max(2, x.perWeek - 1) : x.perWeek) - old.length);
    const cost = (l: (typeof days)[number]) => (l.load.level === 'free' ? 0 : 2) + +l.load.reasons.includes('team');
    // Free days first, then as far from each other as possible
    const chosen: typeof days = [];
    while (chosen.length < want && chosen.length < days.length) {
      const taken = [...sessions.map((s) => s.day), ...chosen.map((c) => c.day)];
      const near = (d: string) => Math.min(3, ...taken.map((t) => Math.abs(daysBetween(t, d))));
      const next = days.filter((d) => !chosen.includes(d)).sort((a, b) => cost(a) - near(a.day) - (cost(b) - near(b.day)) || (a.day < b.day ? -1 : 1))[0]!;
      chosen.push(next);
    }
    if (chosen.length < want) notes.push('fewDays');
    chosen.sort((a, b) => (a.day < b.day ? -1 : 1));
    const testDay = week === 1 || week === x.weeks ? (chosen.find((c) => c.load.level === 'free') ?? chosen[0])?.day : undefined;
    const tested = old.some((s) => s.kind === 'test');
    chosen.forEach(({ day, load }, i) => {
      const why: CycleNote[] = [];
      if (load.reasons.includes('matchTomorrow')) why.push('matchNear');
      if (load.reasons.includes('matchAfter')) why.push('afterMatch');
      if (load.reasons.includes('strength') || load.reasons.includes('aerobic')) why.push('hardDay');
      if (load.reasons.includes('team')) why.push('team');
      if (lightWeek) why.push('lightWeek');
      const id = `r${week}-${day}`;
      if (day === testDay && !tested) return void sessions.push({ id, day, week, kind: 'test', mode: 'screen', goal: 'reaction', notes: why });
      const kind = load.level !== 'free' || lightWeek ? 'light' : week === 1 ? 'learn' : 'build';
      const complex = x.complex && week > x.weeks / 2 && i === chosen.length - 1 && kind === 'build';
      const goal = week === 1 ? LEARN[i % LEARN.length]! : complex ? 'complex' : goals[turn % goals.length]!;
      if (kind === 'build') turn++;
      // Screen sessions fit days that are hard for the legs
      const mode: ReactiveMode = why.includes('hardDay') || why.includes('afterMatch') ? 'screen' : sessions.length % 3 === 2 && kind === 'build' ? 'screen' : 'ball';
      sessions.push({ id, day, week, kind, mode, goal, notes: why });
    });
    weekNotes.push(notes);
  }
  sessions.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
  return { id: x.id, active: true, createdAt: x.createdAt, start: x.start, weeks: x.weeks, minutes: x.minutes, perWeek: x.perWeek, days: x.days, sessions, weekNotes };
}
