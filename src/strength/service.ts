import { sessionLoad } from '@/aerobic/core/formulas';
import type { NeuroDB } from '@/database/db';
import { cycleTables, refreshCycle } from '@/reactive/calendar';
import { soloTables } from '@/solo/calendar';
import { dayKey, uid } from '@/utils/date';
import { emptyCalendar } from './calendar';
import { afterBreak, breakCut, decideLift, decideSession, NEW_LIFT } from './core/adapt';
import { EXERCISE_IDS, EXERCISES, type ExerciseId } from './core/exercises';
import { buildStrengthPlan, moveStrength, replanStrength } from './core/plan';
import { strengthDone, tonnage } from './core/stats';
import { scoreStrength } from './core/tests';
import type { ItemLog, Scale5, Slot, StrengthDraft, StrengthGoal, StrengthLog, StrengthProfile, StrengthTest, StrengthTestId, StrengthTestInput, Symptom, Weeks } from './core/types';

export const defaultStrengthProfile = (): StrengthProfile => ({
  id: 'me', experience: 'new', goal: 'strength', equipment: 'gym', days: [1, 3, 5], perWeek: 2, minutes: 60, bodyMass: 75, youth: false, step: 2.5,
  lifts: {}, choice: {}, volume: 1, cleanSessions: 0, easyNext: false, updatedAt: 0,
});

export const strengthTables = (db: NeuroDB) => [db.strProfile, db.strTests, db.strPlans, db.strLogs, db.strDraft, db.rfiProfile, db.rfiCycles, db.rfiSessions, db.rfiTests, ...soloTables(db)];
const tables = (db: NeuroDB) => [...new Set([...strengthTables(db), ...cycleTables(db)])];

async function context(db: NeuroDB) {
  const [profile, tests, plans, logs, calendar, running] = await Promise.all([db.strProfile.get('me'), db.strTests.toArray(), db.strPlans.toArray(), db.strLogs.toArray(), db.aeroProfile.get('me'), db.aeroPlans.toArray()]);
  return { profile: profile ?? defaultStrengthProfile(), tests, logs, plan: plans.find((x) => x.active), calendar: calendar ?? emptyCalendar(), runs: running.find((x) => x.active)?.sessions ?? [] };
}

/** Called after a change on either side: a match, a team day, a running plan or strength settings. */
export async function refreshStrength(db: NeuroDB, now: number) {
  const c = await context(db);
  if (c.plan) await db.strPlans.put(replanStrength(c.plan, c.profile, c.calendar, c.runs, dayKey(now), strengthDone(c.plan, c.logs, c.tests)));
  await refreshCycle(db, now);
}

export const saveStrengthProfile = (db: NeuroDB, patch: Partial<StrengthProfile>, now = Date.now()) =>
  db.transaction('rw', tables(db), async () => {
    const old = (await db.strProfile.get('me')) ?? defaultStrengthProfile();
    await db.strProfile.put({ ...old, ...patch, updatedAt: now });
    await refreshStrength(db, now);
  });

export const setChoice = (db: NeuroDB, slot: Slot, id: ExerciseId) =>
  db.transaction('rw', db.strProfile, async () => {
    const p = (await db.strProfile.get('me')) ?? defaultStrengthProfile();
    const state = p.lifts[id];
    // Choosing an exercise by hand also means that it does not hurt any more
    await db.strProfile.put({ ...p, choice: { ...p.choice, [slot]: id }, ...(state?.blocked && { lifts: { ...p.lifts, [id]: { ...state, blocked: false } } }) });
  });
export const unblock = (db: NeuroDB, id: ExerciseId) =>
  db.transaction('rw', db.strProfile, async () => {
    const p = await db.strProfile.get('me');
    if (p?.lifts[id]) await db.strProfile.put({ ...p, lifts: { ...p.lifts, [id]: { ...p.lifts[id], blocked: false, clean: 0 } } });
  });

export const createStrengthPlan = (db: NeuroDB, weeks: Weeks, start: string, goal: StrengthGoal, now = Date.now()) =>
  db.transaction('rw', tables(db), async () => {
    const c = await context(db);
    const profile = { ...c.profile, goal };
    await db.strProfile.put(profile);
    await db.strPlans.toCollection().modify({ active: false });
    const plan = buildStrengthPlan({ id: uid(), createdAt: now, start, weeks, profile, calendar: c.calendar, runs: c.runs, today: dayKey(now) });
    await db.strPlans.put(plan);
    await refreshCycle(db, now);
    return plan;
  });
/** The sessions and tests that were done stay in the history. */
export const deleteStrengthPlan = (db: NeuroDB) => db.strPlans.clear();

export const moveStrengthSession = (db: NeuroDB, id: string, day: string) =>
  db.transaction('rw', tables(db), async () => {
    const c = await context(db);
    if (!c.plan) return;
    const sessions = c.plan.sessions.map((s) => (s.id === id ? moveStrength(s, day, c.calendar, c.runs) : s)).sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
    await db.strPlans.put({ ...c.plan, sessions });
  });

export const saveStrengthTest = (db: NeuroDB, testId: StrengthTestId, input: StrengthTestInput, now = Date.now()) =>
  db.transaction('rw', tables(db), async () => {
    const score = scoreStrength(testId, input);
    if (!score) throw new Error('impossible test value');
    const test: StrengthTest = { id: uid(), testId, at: now, day: dayKey(now), input, ...score };
    await db.strTests.add(test);
    const lift = EXERCISE_IDS.find((id) => EXERCISES[id].test === testId);
    const p = await db.strProfile.get('me');
    // A test sets the working weight of its own exercise only
    if (lift && p) await db.strProfile.put({ ...p, lifts: { ...p.lifts, [lift]: { ...(p.lifts[lift] ?? NEW_LIFT), max: test.value, clean: 0, missed: 0 } } });
    await refreshStrength(db, now);
    return test;
  });
export const deleteStrengthTest = (db: NeuroDB, id: string) => db.strTests.delete(id);

export const saveDraft = (db: NeuroDB, draft: StrengthDraft) => db.strDraft.put(draft);
export const dropDraft = (db: NeuroDB) => db.strDraft.clear();

export interface StrengthReport { minutes: number; rpe: number; fatigue: Scale5; wellbeing: Scale5; recovery: Scale5; symptoms: Symptom[] }

/** Saves the session, decides about every exercise and about the volume, all or nothing. */
export const saveStrengthSession = (db: NeuroDB, d: StrengthDraft, r: StrengthReport, now = Date.now()) =>
  db.transaction('rw', tables(db), async () => {
    const { profile: old, logs, calendar } = await context(db);
    const day = dayKey(now);
    const previous = [...logs].sort((a, b) => b.at - a.at)[0];
    const profile = { ...old, lifts: afterBreak(old.lifts, breakCut(previous?.day ?? null, day)) };
    const lifts = { ...profile.lifts };
    const items: ItemLog[] = d.items.map((item, i) => {
      const sets = d.done[i] ?? [];
      const pain = d.pain[i] ?? false;
      const { decision, state } = decideLift(item, sets, pain, { ...profile, lifts }, d.meta.light);
      lifts[item.exerciseId] = state;
      return { exerciseId: item.exerciseId, slot: item.slot, target: { sets: item.sets, reps: item.reps, load: item.load, unit: item.unit }, sets, pain, decision };
    });
    const choice = { ...profile.choice };
    for (const x of items) if (x.decision.next) choice[x.slot] = x.decision.next;

    // Exercises left out because of pain do not count as missed work
    const counted = d.items.filter((_, i) => !d.pain[i]);
    const planned = counted.reduce((s, x) => s + x.sets, 0);
    const done = d.items.reduce((s, x, i) => s + (d.pain[i] ? 0 : Math.min(x.sets, d.done[i]?.length ?? 0)), 0);
    const { decision, clean } = decideSession({ planned, done, light: d.meta.light, ...r }, profile, previous?.decision.action === 'down');
    const log: StrengthLog = {
      id: uid(), at: now, day, minutes: r.minutes, rpe: r.rpe, load: sessionLoad(r.rpe, r.minutes), template: d.meta.template, phase: d.meta.phase, light: d.meta.light, items, tonnage: tonnage(items),
      fatigue: r.fatigue, wellbeing: r.wellbeing, recovery: r.recovery, symptoms: r.symptoms, decision,
      ...(d.meta.plannedId && { plannedId: d.meta.plannedId }), ...(d.meta.planId && { planId: d.meta.planId }),
    };
    await db.strLogs.add(log);
    await db.strProfile.put({ ...profile, lifts, choice, volume: decision.to, cleanSessions: clean, easyNext: decision.action === 'easy' });
    if (decision.action === 'pause') await db.aeroProfile.put({ ...calendar, hold: true });
    await db.strDraft.clear();
    return log;
  });
export const deleteStrengthLog = (db: NeuroDB, id: string) => db.strLogs.delete(id);
