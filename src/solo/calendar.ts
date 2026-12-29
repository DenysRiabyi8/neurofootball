import type { NeuroDB } from '@/database/db';
import { dayLoad, type LoadInput } from '@/reactive/core/load';
import { emptyCalendar } from '@/strength/calendar';
import { dayKey } from '@/utils/date';
import { buildCycle } from './core/cycle';
import { defaultSoloProfile } from './core/defaults';
import { summarise } from './core/progression';
import { rowsOf, weakScenarios } from './core/stats';
import type { SimulationSession, SoloCycle, SoloFootballAssessmentResult } from './core/types';

/** Planned sessions that already happened. A test counts for its whole week. */
export function cycleDone(cycle: SoloCycle, sessions: Pick<SimulationSession, 'planId' | 'plannedId'>[], tests: Pick<SoloFootballAssessmentResult, 'day' | 'at'>[]) {
  const done = new Set(sessions.filter((s) => s.planId === cycle.id && s.plannedId).map((s) => s.plannedId!));
  for (const s of cycle.sessions) {
    if (s.kind !== 'test') continue;
    const week = cycle.sessions.filter((x) => x.week === s.week);
    if (tests.some((t) => t.at >= cycle.createdAt && t.day >= week[0]!.day && t.day <= week.at(-1)!.day)) done.add(s.id);
  }
  return done;
}

export const soloTables = (db: NeuroDB) => [db.sfsProfile, db.sfsCycles, db.sfsSessions, db.sfsTests];
export async function cycleContext(db: NeuroDB) {
  const [profile, cycles, sessions, tests, calendar, aeroPlans, strPlans, reactive] = await Promise.all([
    db.sfsProfile.get('me'), db.sfsCycles.toArray(), db.sfsSessions.toArray(), db.sfsTests.toArray(), db.aeroProfile.get('me'), db.aeroPlans.toArray(), db.strPlans.toArray(), db.rfiCycles.toArray(),
  ]);
  return { profile: profile ?? defaultSoloProfile(), cycle: cycles.find((c) => c.active), sessions, tests, calendar: calendar ?? emptyCalendar(), aeroPlans, strPlans, reactive: reactive.find((c) => c.active) ?? null };
}
/** The levels reached so far decide what comes first. */
export const focusOf = (c: Pick<Awaited<ReturnType<typeof cycleContext>>, 'profile' | 'sessions' | 'tests'>) =>
  c.sessions.length || c.tests.length ? weakScenarios(c.profile, rowsOf(c.sessions)).filter((s) => s !== 'game-flow').slice(0, 3) : [];

/** Called after a change of matches, team days or any other plan. The past and finished days stay. */
export async function refreshSolo(db: NeuroDB, now: number) {
  const c = await cycleContext(db);
  if (!c.cycle) return;
  const today = dayKey(now);
  const done = cycleDone(c.cycle, c.sessions, c.tests);
  const fixed = c.cycle.sessions.filter((s) => s.day < today || done.has(s.id));
  await db.sfsCycles.put(buildCycle({ ...c.cycle, today, fixed, calendar: c.calendar, aeroPlans: c.aeroPlans, strPlans: c.strPlans, season: c.profile.season, position: c.profile.position, experience: c.profile.experience, focus: focusOf(c), reactive: c.reactive }));
}

/** Own ratings go from one to five here and from zero to ten in the other modules. */
const effort = (x: number | null) => (x === null ? null : x * 2);
/** What stands around the day, with the last trainings of both decision modules. */
export const soloLoad = (x: LoadInput & { solo: SimulationSession[] }) =>
  dayLoad({ ...x, sessions: [...x.sessions, ...x.solo.map((s) => {
    const self = summarise(s.items.flatMap((i) => i.rounds));
    return { day: s.day, at: s.at, cognitive: effort(self.cognitive), physical: effort(self.physical) };
  })] });
