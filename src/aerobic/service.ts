import type { NeuroDB } from '@/database/db';
import { refreshStrength, strengthTables } from '@/strength/service';
import { dayKey, uid } from '@/utils/date';
import { applyDecision, decide } from './core/adapt';
import { estimatedHrMax, sessionLoad } from './core/formulas';
import { buildPlan, replan } from './core/plan';
import type { Prescription } from './core/prescribe';
import { PROTOCOLS, START_LEVEL } from './core/protocols';
import { doneIds } from './core/stats';
import { currentFitness, scoreTest, TESTS } from './core/tests';
import type { AerobicLog, AerobicPlan, AerobicProfile, AerobicTest, Goal, PlannedSession, Scale5, Symptom, TestId, TestInput, Weeks } from './core/types';

export const defaultAerobicProfile = (): AerobicProfile => ({
  id: 'me', experience: 'some', goal: 'build', days: [1, 3, 5], teamDays: [], matchWeekday: null, matches: {}, minutes: 45, shuttle: 0, hrMax: null,
  dose: { long: START_LEVEL.some, short: START_LEVEL.some, easy: START_LEVEL.some }, lastUp: {}, swapNext: false, hold: false, updatedAt: 0,
});

/** The test to repeat: the latest one that gives a running speed. */
export const retestOf = (tests: AerobicTest[]): TestId => [...tests].sort((a, b) => b.at - a.at).find((t) => TESTS[t.testId].gives)?.testId ?? 'ift';

async function context(db: NeuroDB) {
  const [profile, tests, plans, logs, user] = await Promise.all([db.aeroProfile.get('me'), db.aeroTests.toArray(), db.aeroPlans.toArray(), db.aeroLogs.toArray(), db.profile.get('me')]);
  const p = profile ?? defaultAerobicProfile();
  return { profile: p, tests, logs, plan: plans.find((x) => x.active), fitness: currentFitness(tests, p.hrMax, user?.age ? estimatedHrMax(user.age) : null) };
}

/** Lays the days ahead out again after any change that affects them. Strength sessions follow the new running days. */
async function refreshPlan(db: NeuroDB, now: number) {
  const c = await context(db);
  if (c.plan) await db.aeroPlans.put(replan(c.plan, c.profile, c.fitness, retestOf(c.tests), dayKey(now), doneIds(c.plan, c.logs, c.tests)));
  await refreshStrength(db, now);
}
const tables = (db: NeuroDB) => [db.aeroProfile, db.aeroTests, db.aeroPlans, db.aeroLogs, db.profile, ...strengthTables(db)];

export const saveAerobicProfile = (db: NeuroDB, patch: Partial<AerobicProfile>, now = Date.now()) =>
  db.transaction('rw', tables(db), async () => {
    const old = (await db.aeroProfile.get('me')) ?? defaultAerobicProfile();
    const next = { ...old, ...patch, updatedAt: now };
    // A new answer about experience sets a new starting dose
    if (patch.experience && (patch.experience !== old.experience || !old.updatedAt)) {
      const level = Math.max(0, START_LEVEL[patch.experience] - (next.teamDays.length >= 4 ? 1 : 0));
      next.dose = { long: level, short: level, easy: level };
      next.lastUp = {};
    }
    await db.aeroProfile.put(next);
    await refreshPlan(db, now);
  });

/** Team days, the match weekday and the health pause are shared with the strength module. */
export const saveCalendar = (db: NeuroDB, patch: Partial<Pick<AerobicProfile, 'teamDays' | 'matchWeekday' | 'hold'>>, now = Date.now()) =>
  db.transaction('rw', tables(db), async () => {
    await db.aeroProfile.put({ ...((await db.aeroProfile.get('me')) ?? defaultAerobicProfile()), ...patch });
    await refreshPlan(db, now);
  });

export const toggleMatch = (db: NeuroDB, day: string, on: boolean, now = Date.now()) =>
  db.transaction('rw', tables(db), async () => {
    const p = (await db.aeroProfile.get('me')) ?? defaultAerobicProfile();
    await db.aeroProfile.put({ ...p, matches: { ...p.matches, [day]: on } });
    await refreshPlan(db, now);
  });

export const createPlan = (db: NeuroDB, weeks: Weeks, start: string, goal: Goal, now = Date.now()) =>
  db.transaction('rw', tables(db), async () => {
    const c = await context(db);
    const profile = { ...c.profile, goal };
    await db.aeroProfile.put(profile);
    await db.aeroPlans.toCollection().modify({ active: false });
    const plan = buildPlan({ id: uid(), createdAt: now, start, weeks, profile, fitness: c.fitness, retest: retestOf(c.tests), today: dayKey(now) });
    await db.aeroPlans.put(plan);
    await refreshStrength(db, now);
    return plan;
  });

/** The runs and tests that were done stay in the history. */
export const deletePlan = (db: NeuroDB, now = Date.now()) =>
  db.transaction('rw', tables(db), async () => {
    await db.aeroPlans.clear();
    await refreshStrength(db, now);
  });

export const moveSession = (db: NeuroDB, planId: string, id: string, day: string, now = Date.now()) =>
  db.transaction('rw', tables(db), async () => {
    const plan = await db.aeroPlans.get(planId);
    if (!plan) return;
    const sessions = plan.sessions.map((s) => (s.id === id ? { ...s, day } : s)).sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
    await db.aeroPlans.put({ ...plan, sessions });
    await refreshStrength(db, now);
  });

export const saveTest = (db: NeuroDB, testId: TestId, input: TestInput, hrMax: number | null, now = Date.now()) =>
  db.transaction('rw', tables(db), async () => {
    const score = scoreTest(testId, input);
    if (!score) throw new Error('impossible test value');
    const test: AerobicTest = { id: uid(), testId, at: now, day: dayKey(now), input, hrMax, ...score };
    await db.aeroTests.add(test);
    await refreshPlan(db, now);
    return test;
  });
export const deleteTest = (db: NeuroDB, id: string, now = Date.now()) =>
  db.transaction('rw', tables(db), async () => {
    await db.aeroTests.delete(id);
    await refreshPlan(db, now);
  });

export interface SessionReport {
  doneReps: number;
  minutes: number;
  rpe: number;
  rpeLast?: number;
  hrAvg?: number;
  hrPeak?: number;
  fatigue: Scale5;
  wellbeing: Scale5;
  recovery: Scale5;
  symptoms: Symptom[];
}
export interface SessionMeta { level: number; light: boolean; planned?: PlannedSession; plan?: AerobicPlan }

/** Saves the run, decides what comes next and changes the dose, all or nothing. */
export const saveRun = (db: NeuroDB, p: Prescription, r: SessionReport, meta: SessionMeta, now = Date.now()) =>
  db.transaction('rw', tables(db), async () => {
    const { profile, logs } = await context(db);
    const day = dayKey(now);
    const { protocol, dose } = p;
    const plannedReps = dose.sets * dose.reps;
    const previous = logs.filter((l) => l.kind === 'run' && l.protocolId && PROTOCOLS[l.protocolId].family === protocol.family).sort((a, b) => b.at - a.at);
    const decision = decide(
      { day, protocolId: protocol.id, level: meta.level, light: meta.light, plannedReps, doneReps: r.doneReps, rpe: r.rpe, hrAvg: r.hrAvg, hrTop: p.hrEstimated ? undefined : p.hr?.[1], fatigue: r.fatigue, wellbeing: r.wellbeing, recovery: r.recovery, symptoms: r.symptoms },
      { previous, lastUp: profile.lastUp[protocol.family], goal: profile.goal },
    );
    const log: AerobicLog = {
      id: uid(), kind: 'run', at: now, day, minutes: r.minutes, rpe: r.rpe, load: sessionLoad(r.rpe, r.minutes), protocolId: protocol.id, reference: p.reference, light: meta.light, dose, level: meta.level,
      doneReps: r.doneReps, fatigue: r.fatigue, wellbeing: r.wellbeing, recovery: r.recovery, symptoms: r.symptoms, decision,
      ...(p.metres !== null && { metres: Math.round(p.metres * r.doneReps) }),
      ...(r.rpeLast !== undefined && { rpeLast: r.rpeLast }), ...(r.hrAvg && { hrAvg: r.hrAvg }), ...(r.hrPeak && { hrPeak: r.hrPeak }),
      ...(meta.planned && { plannedId: meta.planned.id }), ...(meta.plan && { planId: meta.plan.id }),
    };
    await db.aeroLogs.add(log);
    // The easy run that replaced intervals has done its job
    const swapped = protocol.family === 'easy' && meta.planned?.kind === 'key';
    await db.aeroProfile.put(applyDecision(swapped ? { ...profile, swapNext: false } : profile, decision, day));
    return log;
  });

export const saveOther = (db: NeuroDB, kind: 'team' | 'match', day: string, minutes: number, rpe: number, now = Date.now()) =>
  db.aeroLogs.add({ id: uid(), kind, at: now, day, minutes, rpe, load: sessionLoad(rpe, minutes) });
export const deleteLog = (db: NeuroDB, id: string) => db.aeroLogs.delete(id);
