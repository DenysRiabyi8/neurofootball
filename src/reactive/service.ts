import type { Weekday } from '@/aerobic/core/types';
import type { NeuroDB } from '@/database/db';
import { achievementProgress } from '@/gamification/achievements';
import { challengeDoneByReactive, challengeFor } from '@/gamification/challenge';
import { playerLevel, totalXp, xpFor } from '@/gamification/xp';
import type { AchievementId } from '@/types';
import { dayKey, uid } from '@/utils/date';
import { refreshSolo } from '@/solo/calendar';
import { cycleContext, cycleTables, refreshCycle } from './calendar';
import { ASSESSMENT_VERSION, levelsFromBall, levelsFromScreen } from './core/assessment';
import { buildCycle } from './core/cycle';
import { defaultReactiveProfile, everyExercise } from './core/defaults';
import { resolveProfile } from './core/levels';
import { decide } from './core/progression';
import { readyForChaos } from './core/programs';
import { mergeMetrics } from './core/scoring';
import { personalBests, rowsOf, weakGoals } from './core/stats';
import type { AssessmentBlockId, CycleWeeks, Level, LevelState, ProgramItem, ReactiveAssessmentResult, ReactiveExerciseId, ReactiveExerciseSettings, ReactiveItemResult, ReactiveMode, ReactiveProfile, ReactiveRoundResult, ReactiveSelfAssessment, ReactiveTrainingProgram, ReactiveTrainingSession, ScreenMetrics, SessionMinutes, SessionSource } from './core/types';

export const getProfile = async (db: NeuroDB) => (await db.rfiProfile.get('me')) ?? defaultReactiveProfile();
export const saveReactiveProfile = (db: NeuroDB, patch: Partial<Omit<ReactiveProfile, 'id' | 'updatedAt'>>, now = Date.now()) =>
  db.transaction('rw', cycleTables(db), async () => {
    await db.rfiProfile.put({ ...(await getProfile(db)), ...patch, updatedAt: now });
    if (patch.season) await refreshCycle(db, now);
  });
/** Settings are not a calibration, so the mark of its last save stays as it was. */
export const saveSettings = (db: NeuroDB, id: ReactiveExerciseId, settings: ReactiveExerciseSettings) =>
  db.transaction('rw', db.rfiProfile, async () => {
    const p = await getProfile(db);
    await db.rfiProfile.put({ ...p, settings: { ...p.settings, [id]: settings } });
  });
/** The player may choose any level. It starts from its easiest step. */
export const setLevel = (db: NeuroDB, mode: ReactiveMode, id: ReactiveExerciseId, level: Level) =>
  db.transaction('rw', db.rfiProfile, async () => {
    const p = await getProfile(db);
    if (p.levels[mode][id].level === level) return;
    await db.rfiProfile.put({ ...p, levels: { ...p.levels, [mode]: { ...p.levels[mode], [id]: { level, step: 0 } } } });
  });

export interface FinishedSession {
  mode: ReactiveMode;
  source: SessionSource;
  programId?: string;
  planId?: string;
  plannedId?: string;
  items: { item: ProgramItem; rounds: ReactiveRoundResult[] }[];
  cognitive: number | null;
  physical: number | null;
}
export interface ReactiveOutcome { session: ReactiveTrainingSession; levelUp: number | null; achievements: AchievementId[]; challengeXp: number; best: ReactiveExerciseId[] }

/** An item on another level than the profile, or a slowed one, starts from the first step. */
const stateOf = (p: ReactiveProfile, mode: ReactiveMode, i: ProgramItem): LevelState => {
  const own = p.levels[mode][i.exercise];
  return own.level === i.level ? own : { level: i.level, step: 0 };
};
export { stateOf as itemState };

/** Saves a training with its decisions, new levels, XP and achievements in one transaction. */
export async function saveReactiveSession(db: NeuroDB, x: FinishedSession, now = Date.now()): Promise<ReactiveOutcome | null> {
  const played = x.items.filter((i) => i.rounds.length);
  if (!played.length) return null;
  return db.transaction('rw', [db.rfiProfile, db.rfiSessions, db.sfsSessions, db.results, db.achievements, db.challenges], async () => {
    const [profile, history, results, challenges, solo] = await Promise.all([getProfile(db), db.rfiSessions.orderBy('at').toArray(), db.results.toArray(), db.challenges.toArray(), db.sfsSessions.toArray()]);
    const rows = rowsOf(history).reverse();
    const lastCognitive = history.at(-1)?.cognitive ?? null;
    const levels = { ...profile.levels[x.mode] };

    const items = played.map(({ item, rounds }): ReactiveItemResult => {
      const from = stateOf(profile, x.mode, item);
      const metrics = x.mode === 'screen' ? mergeMetrics(rounds.flatMap((r) => (r.metrics ? [r.metrics] : []))) : null;
      const before = rows.filter((r) => r.exercise === item.exercise && r.mode === x.mode && r.level === from.level && r.step === from.step);
      const decision = decide({ exercise: item.exercise, mode: x.mode, from, settings: item.settings, auto: item.auto, now: { metrics, rounds }, before, cognitive: x.cognitive, physical: x.physical, lastCognitive });
      // Only the level the player is on moves. Trying another one changes nothing
      if (profile.levels[x.mode][item.exercise].level === item.level) levels[item.exercise] = decision.to;
      return { exercise: item.exercise, level: item.level, step: from.step, auto: item.auto, settings: item.settings, profile: resolveProfile(item.exercise, from, item.settings), rounds, metrics, decision };
    });
    const ms = items.reduce((s, i) => s + i.rounds.reduce((n, r) => n + r.ms, 0), 0);
    // Ratings by the player bring no extra XP, so there is no reason to embellish them
    const xp = items.reduce((s, i) => s + xpFor({ accuracy: i.metrics?.accuracy ?? null, durationMs: i.rounds.reduce((n, r) => n + r.ms, 0), level: i.level }), 0);
    const session: ReactiveTrainingSession = {
      id: uid(), at: now, day: dayKey(now), mode: x.mode, source: x.source, ms, items, cognitive: x.cognitive, physical: x.physical, xp,
      ...(x.programId && { programId: x.programId }), ...(x.planId && { planId: x.planId }), ...(x.plannedId && { plannedId: x.plannedId }),
    };
    await db.rfiSessions.add(session);
    await db.rfiProfile.put({ ...profile, levels: { ...profile.levels, [x.mode]: levels }, updatedAt: profile.updatedAt });

    const date = session.day;
    const challenge = challenges.find((c) => c.date === date) ?? challengeFor(date);
    const challengeXp = challengeDoneByReactive(challenge, session) ? challenge.xp : 0;
    if (challengeXp) await db.challenges.put({ ...challenge, completedAt: now });

    const all = [...history, session];
    const known = new Set(await db.achievements.toCollection().primaryKeys());
    const achievements = achievementProgress(results, all, solo).filter((a) => a.have >= a.need && !known.has(a.id)).map((a) => a.id);
    await db.achievements.bulkPut(achievements.map((id) => ({ id, unlockedAt: now })));
    const before = playerLevel(totalXp([...results, ...solo, ...history], challenges)).level;
    const after = playerLevel(totalXp([...results, ...solo, ...all], challenges) + challengeXp).level;
    // The first result of a level is a start, not a record
    const old = personalBests(rowsOf(history));
    const best = personalBests(rowsOf(all)).filter((b) => b.sessionId === session.id && old.some((o) => o.exercise === b.exercise && o.level === b.level)).map((b) => b.exercise);
    return { session, levelUp: after > before ? after : null, achievements, challengeXp, best };
  });
}

export const saveScreenTest = (db: NeuroDB, screen: Record<AssessmentBlockId, ScreenMetrics>, now = Date.now()) => saveTest(db, { part: 'screen', screen, levels: levelsFromScreen(screen) }, now);
export const saveBallTest = (db: NeuroDB, ball: { exercise: ReactiveExerciseId; self: ReactiveSelfAssessment }[], now = Date.now()) => saveTest(db, { part: 'ball', ball, levels: levelsFromBall(ball) }, now);
async function saveTest(db: NeuroDB, x: Pick<ReactiveAssessmentResult, 'part' | 'screen' | 'ball' | 'levels'>, now: number) {
  const test: ReactiveAssessmentResult = { id: uid(), at: now, day: dayKey(now), version: ASSESSMENT_VERSION, ...x };
  await db.rfiTests.add(test);
  return test;
}
/** Suggested levels are applied only when the player agrees. */
export const applyLevels = (db: NeuroDB, mode: ReactiveMode, levels: Record<ReactiveExerciseId, Level>) =>
  db.transaction('rw', db.rfiProfile, async () => {
    const p = await getProfile(db);
    await db.rfiProfile.put({ ...p, levels: { ...p.levels, [mode]: everyExercise((id) => (p.levels[mode][id].level === levels[id] ? p.levels[mode][id] : { level: levels[id], step: 0 })) }, updatedAt: p.updatedAt });
  });

export const saveReactiveProgram = (db: NeuroDB, p: ReactiveTrainingProgram) => db.rfiPrograms.put(p);
export const deleteReactiveProgram = (db: NeuroDB, id: string) => db.rfiPrograms.delete(id);
export const duplicateReactiveProgram = async (db: NeuroDB, p: ReactiveTrainingProgram, name: string, now = Date.now()) => {
  const copy = { ...structuredClone(p), id: uid(), name, createdAt: now };
  await db.rfiPrograms.add(copy);
  return copy;
};

export interface NewCycle { weeks: CycleWeeks; minutes: SessionMinutes; perWeek: 2 | 3 | 4; days: Weekday[]; start: string }
export const createCycle = (db: NeuroDB, x: NewCycle, now = Date.now()) =>
  db.transaction('rw', cycleTables(db), async () => {
    const c = await cycleContext(db);
    await db.rfiCycles.toCollection().modify({ active: false });
    const cycle = buildCycle({
      ...x, id: uid(), createdAt: now, today: dayKey(now), calendar: c.calendar, aeroPlans: c.aeroPlans, strPlans: c.strPlans, season: c.profile.season,
      // The levels reached so far correct the next cycle
      focus: c.sessions.length ? weakGoals(c.profile, 'ball') : [], complex: readyForChaos(c.profile.levels.ball),
    });
    await db.rfiCycles.put(cycle);
    await refreshSolo(db, now);
    return cycle;
  });
/** The sessions that were done stay in the history. */
export const deleteCycle = (db: NeuroDB) => db.rfiCycles.clear();
