import type { NeuroDB } from '@/database/db';
import { refreshSolo, soloTables } from '@/solo/calendar';
import { emptyCalendar } from '@/strength/calendar';
import { dayKey } from '@/utils/date';
import { buildCycle } from './core/cycle';
import { defaultReactiveProfile } from './core/defaults';
import { readyForChaos } from './core/programs';
import type { ReactiveAssessmentResult, ReactiveCycle, ReactiveTrainingSession } from './core/types';

/** Planned sessions that already happened. A test counts for its whole week. */
export function cycleDone(cycle: ReactiveCycle, sessions: Pick<ReactiveTrainingSession, 'planId' | 'plannedId'>[], tests: Pick<ReactiveAssessmentResult, 'day' | 'at'>[]) {
  const done = new Set(sessions.filter((s) => s.planId === cycle.id && s.plannedId).map((s) => s.plannedId!));
  for (const s of cycle.sessions) {
    if (s.kind !== 'test') continue;
    const week = cycle.sessions.filter((x) => x.week === s.week);
    if (tests.some((t) => t.at >= cycle.createdAt && t.day >= week[0]!.day && t.day <= week.at(-1)!.day)) done.add(s.id);
  }
  return done;
}

export async function cycleContext(db: NeuroDB) {
  const [profile, cycles, sessions, tests, calendar, aeroPlans, strPlans] = await Promise.all([
    db.rfiProfile.get('me'), db.rfiCycles.toArray(), db.rfiSessions.toArray(), db.rfiTests.toArray(), db.aeroProfile.get('me'), db.aeroPlans.toArray(), db.strPlans.toArray(),
  ]);
  return { profile: profile ?? defaultReactiveProfile(), cycle: cycles.find((c) => c.active), sessions, tests, calendar: calendar ?? emptyCalendar(), aeroPlans, strPlans };
}
export const cycleTables = (db: NeuroDB) => [db.rfiProfile, db.rfiCycles, db.rfiSessions, db.rfiTests, db.aeroProfile, db.aeroPlans, db.strPlans, ...soloTables(db)];

/** Called after a change of matches, team days, running or strength plans. The simulator plans around this cycle, so it comes next. */
export async function refreshCycle(db: NeuroDB, now: number) {
  await refreshOwn(db, now);
  await refreshSolo(db, now);
}
/** The past and finished days stay. */
async function refreshOwn(db: NeuroDB, now: number) {
  const c = await cycleContext(db);
  if (!c.cycle) return;
  const today = dayKey(now);
  const done = cycleDone(c.cycle, c.sessions, c.tests);
  const fixed = c.cycle.sessions.filter((s) => s.day < today || done.has(s.id));
  await db.rfiCycles.put(buildCycle({ ...c.cycle, today, fixed, calendar: c.calendar, aeroPlans: c.aeroPlans, strPlans: c.strPlans, season: c.profile.season, complex: readyForChaos(c.profile.levels.ball) }));
}
