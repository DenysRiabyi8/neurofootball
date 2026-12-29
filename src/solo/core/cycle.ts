import { daysBetween, shiftDay, weekdayOf } from '@/aerobic/core/days';
import { dayLoad, type LoadInput } from '@/reactive/core/load';
import type { ReactiveCycle } from '@/reactive/core/types';
import { type CycleNote, type CycleSession, type Experience, type Minutes, type PositionId, SCENARIO_IDS, type ScenarioId, type SoloCycle } from './types';
import { POSITION_FOCUS } from './programs';

const LIGHT_WEEKS: Record<4 | 6 | 8, number[]> = { 4: [], 6: [4], 8: [4] };
/** New scenarios come in this order: one kind of information first, transitions and the whole flow later. */
const LEARN: Record<Experience, ScenarioId[]> = {
  new: ['tempo-control', 'pressure-escape', 'protect-progress'],
  some: ['pressure-escape', 'tempo-control', 'opportunity-window', 'protect-progress'],
  regular: ['pressure-escape', 'opportunity-window', 'transition-play', 'risk-reward'],
};
const PER_SESSION: Record<Minutes, number> = { 5: 1, 10: 2, 15: 3, 20: 3, 30: 4 };

export interface CycleInput extends Omit<LoadInput, 'day' | 'sessions' | 'aeroLogs' | 'strLogs'>, Pick<SoloCycle, 'id' | 'createdAt' | 'start' | 'weeks' | 'perWeek' | 'minutes' | 'days'> {
  today: string;
  position: PositionId;
  experience: Experience;
  /** Lowest levels and named problems after the last test come first. */
  focus: ScenarioId[];
  reactive: ReactiveCycle | null;
  fixed?: CycleSession[];
}

/** Two sessions of decision work on one day are avoided, and hard days get a light one. */
export function buildCycle(x: CycleInput): SoloCycle {
  const sessions: CycleSession[] = [...(x.fixed ?? [])];
  const order = [...new Set<ScenarioId>([...x.focus, ...POSITION_FOCUS[x.position], ...SCENARIO_IDS.filter((s) => s !== 'game-flow')])];
  const n = PER_SESSION[x.minutes];
  let turn = sessions.filter((s) => s.kind === 'build').length * n;
  for (let week = 1; week <= x.weeks; week++) {
    const lightWeek = LIGHT_WEEKS[x.weeks].includes(week) || week === x.weeks;
    const old = sessions.filter((s) => s.week === week);
    const days = Array.from({ length: 7 }, (_, i) => shiftDay(x.start, (week - 1) * 7 + i))
      .filter((d) => d >= x.today && x.days.includes(weekdayOf(d)) && !old.some((s) => s.day === d))
      .map((day) => ({ day, load: dayLoad({ ...x, day, sessions: [], aeroLogs: [], strLogs: [] }), reactive: !!x.reactive?.sessions.some((s) => s.day === day) }))
      .filter(({ load }) => load.matchTo !== 0);
    const want = Math.max(0, (lightWeek ? Math.max(2, x.perWeek - 1) : x.perWeek) - old.length);
    const cost = (d: (typeof days)[number]) => (d.load.level === 'free' ? 0 : 2) + (d.reactive ? 1.5 : 0) + +d.load.reasons.includes('team');
    const chosen: typeof days = [];
    while (chosen.length < want && chosen.length < days.length) {
      const taken = [...sessions.map((s) => s.day), ...chosen.map((c) => c.day)];
      const near = (d: string) => Math.min(3, ...taken.map((t) => Math.abs(daysBetween(t, d))));
      chosen.push(days.filter((d) => !chosen.includes(d)).sort((a, b) => cost(a) - near(a.day) - (cost(b) - near(b.day)) || (a.day < b.day ? -1 : 1))[0]!);
    }
    chosen.sort((a, b) => (a.day < b.day ? -1 : 1));
    const testDay = week === 1 || week === x.weeks ? (chosen.find((c) => c.load.level === 'free') ?? chosen[0])?.day : undefined;
    const tested = old.some((s) => s.kind === 'test');
    chosen.forEach(({ day, load, reactive }, i) => {
      const notes: CycleNote[] = [];
      if (load.reasons.includes('matchTomorrow')) notes.push('matchNear');
      if (load.reasons.includes('matchAfter')) notes.push('afterMatch');
      if (load.reasons.includes('strength') || load.reasons.includes('aerobic')) notes.push('hardDay');
      if (reactive) notes.push('reactive');
      if (load.reasons.includes('team')) notes.push('team');
      if (lightWeek) notes.push('lightWeek');
      const id = `s${week}-${day}`;
      if (day === testDay && !tested) return void sessions.push({ id, day, week, kind: 'test', scenarios: [...SCENARIO_IDS], notes });
      const kind = load.level !== 'free' || lightWeek || reactive ? 'light' : week === 1 ? 'learn' : 'build';
      const learn = LEARN[x.experience];
      const list = week === 1 ? learn : order;
      const from = week === 1 ? i * n : turn;
      const picked = [...new Set(Array.from({ length: n }, (_, k) => list[(from + k) % list.length]!))];
      if (kind === 'build') {
        turn += n;
        // From the second third on, one session a week ends in the whole flow
        if (week > x.weeks / 3 && i === chosen.length - 1) picked[picked.length - 1] = 'game-flow';
      }
      sessions.push({ id, day, week, kind, scenarios: [...new Set(picked)], notes });
    });
  }
  sessions.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
  return { id: x.id, active: true, createdAt: x.createdAt, start: x.start, weeks: x.weeks, perWeek: x.perWeek, minutes: x.minutes, days: x.days, sessions };
}
