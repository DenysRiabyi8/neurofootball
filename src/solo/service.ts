import type { Weekday } from '@/aerobic/core/types';
import type { NeuroDB } from '@/database/db';
import { achievementProgress } from '@/gamification/achievements';
import { challengeDoneBySolo, challengeFor } from '@/gamification/challenge';
import { playerLevel, totalXp, xpFor } from '@/gamification/xp';
import type { AchievementId } from '@/types';
import { dayKey, uid } from '@/utils/date';
import { cycleContext, focusOf, refreshSolo, soloTables } from './calendar';
import { ASSESSMENT, levelsFrom } from './core/assessment';
import { buildCycle } from './core/cycle';
import { defaultSoloProfile, everyScenario, startState } from './core/defaults';
import { ENGINE_VERSION } from './core/levels';
import { decide } from './core/progression';
import { bestLevels, rowsOf } from './core/stats';
import type { CycleWeeks, Level, LevelState, Minutes, ModeId, ScenarioId, SimulationItem, SimulationItemResult, SimulationRound, SimulationSession, SimulationSettings, SoloFootballAssessmentResult, SoloFootballProgram, SoloProfile } from './core/types';

/** Before the first save the profile takes what the other modules know. */
export async function getProfile(db: NeuroDB): Promise<SoloProfile> {
  return (await db.sfsProfile.get('me')) ?? defaultSoloProfile(await db.rfiProfile.get('me'), (await db.profile.get('me'))?.position);
}
const planTables = (db: NeuroDB) => [...soloTables(db), db.aeroProfile, db.aeroPlans, db.strPlans, db.rfiCycles, db.rfiProfile, db.profile];
const profileTables = (db: NeuroDB) => [db.sfsProfile, db.rfiProfile, db.profile];

/** `calibrated` marks that the player has checked the space. */
export const saveSoloProfile = (db: NeuroDB, patch: Partial<Omit<SoloProfile, 'id' | 'updatedAt'>>, now = Date.now(), calibrated = false) =>
  db.transaction('rw', planTables(db), async () => {
    const old = await getProfile(db);
    await db.sfsProfile.put({ ...old, ...patch, updatedAt: calibrated ? now : old.updatedAt });
    if (patch.season || patch.position || patch.experience) await refreshSolo(db, now);
  });
export const saveSettings = (db: NeuroDB, id: ScenarioId, settings: SimulationSettings | null) =>
  db.transaction('rw', profileTables(db), async () => {
    const p = await getProfile(db);
    const { [id]: _, ...rest } = p.settings;
    await db.sfsProfile.put({ ...p, settings: settings ? { ...rest, [id]: settings } : rest });
  });
/** The player may choose any level. It starts from its easiest step. */
export const setLevel = (db: NeuroDB, id: ScenarioId, level: Level) =>
  db.transaction('rw', profileTables(db), async () => {
    const p = await getProfile(db);
    if (p.levels[id].level !== level) await db.sfsProfile.put({ ...p, levels: { ...p.levels, [id]: startState(level) } });
  });

/** An item on another level than the profile starts from the first step. */
export const itemState = (p: Pick<SoloProfile, 'levels'>, i: Pick<SimulationItem, 'scenario' | 'level'>): LevelState => (p.levels[i.scenario].level === i.level ? p.levels[i.scenario] : startState(i.level));

export interface FinishedSimulation {
  mode: ModeId;
  items: { item: SimulationItem; rounds: SimulationRound[] }[];
  programId?: string;
  planId?: string;
  plannedId?: string;
}
export interface SoloOutcome { session: SimulationSession; levelUp: number | null; achievements: AchievementId[]; challengeXp: number; best: ScenarioId[] }

/** Saves a training with its decisions, new levels, XP and achievements in one transaction. */
export async function saveSimulation(db: NeuroDB, x: FinishedSimulation, now = Date.now()): Promise<SoloOutcome | null> {
  const played = x.items.filter((i) => i.rounds.length);
  if (!played.length) return null;
  return db.transaction('rw', [db.sfsProfile, db.sfsSessions, db.rfiProfile, db.rfiSessions, db.profile, db.results, db.achievements, db.challenges], async () => {
    const [profile, history, results, reactive, challenges] = await Promise.all([getProfile(db), db.sfsSessions.orderBy('at').toArray(), db.results.toArray(), db.rfiSessions.toArray(), db.challenges.toArray()]);
    const rows = rowsOf(history).reverse();
    const levels = { ...profile.levels };
    const items = played.map(({ item, rounds }): SimulationItemResult => {
      const from = itemState(profile, item);
      const before = rows.filter((r) => r.scenario === item.scenario && JSON.stringify(r.state) === JSON.stringify(from)).map((r) => r.rounds);
      const decision = decide({ scenario: item.scenario, from, auto: item.auto, rules: profile.rules, rounds, before });
      // Only the level the player is on moves. Trying another one changes nothing
      if (profile.levels[item.scenario].level === item.level) levels[item.scenario] = decision.to;
      return { ...item, state: from, rounds, decision };
    });
    const time = (i: SimulationItemResult) => i.rounds.reduce((n, r) => n + r.ms, 0);
    const session: SimulationSession = {
      id: uid(), at: now, day: dayKey(now), version: ENGINE_VERSION, mode: x.mode, space: profile.space.space, ms: items.reduce((n, i) => n + time(i), 0), items,
      // Own ratings bring no XP, so there is no reason to embellish them
      xp: items.reduce((n, i) => n + xpFor({ accuracy: null, durationMs: time(i), level: i.level }), 0),
      ...(x.programId && { programId: x.programId }), ...(x.planId && { planId: x.planId }), ...(x.plannedId && { plannedId: x.plannedId }),
    };
    await db.sfsSessions.add(session);
    await db.sfsProfile.put({ ...profile, levels });

    const challenge = challenges.find((c) => c.date === session.day) ?? challengeFor(session.day);
    const challengeXp = challengeDoneBySolo(challenge, session) ? challenge.xp : 0;
    if (challengeXp) await db.challenges.put({ ...challenge, completedAt: now });
    const all = [...history, session];
    const known = new Set(await db.achievements.toCollection().primaryKeys());
    const achievements = achievementProgress(results, reactive, all).filter((a) => a.have >= a.need && !known.has(a.id)).map((a) => a.id);
    await db.achievements.bulkPut(achievements.map((id) => ({ id, unlockedAt: now })));
    const before = playerLevel(totalXp([...results, ...reactive, ...history], challenges)).level;
    const after = playerLevel(totalXp([...results, ...reactive, ...all], challenges) + challengeXp).level;
    // The first good training of a scenario is a start, not a record
    const old = bestLevels(rowsOf(history));
    const best = bestLevels(rowsOf(all)).filter((b) => b.sessionId === session.id && old.some((o) => o.scenario === b.scenario)).map((b) => b.scenario);
    return { session, levelUp: after > before ? after : null, achievements, challengeXp, best };
  });
}

export async function saveSoloTest(db: NeuroDB, blocks: SoloFootballAssessmentResult['blocks'], now = Date.now()) {
  const p = await getProfile(db);
  const test: SoloFootballAssessmentResult = { id: uid(), at: now, day: dayKey(now), version: ASSESSMENT.version, space: p.space.space, moveMs: p.space.moveMs, position: p.position, blocks, levels: levelsFrom(blocks, p.experience) };
  await db.sfsTests.add(test);
  return test;
}
/** Suggested levels are applied only when the player agrees. */
export const applyLevels = (db: NeuroDB, levels: Record<ScenarioId, Level>) =>
  db.transaction('rw', profileTables(db), async () => {
    const p = await getProfile(db);
    await db.sfsProfile.put({ ...p, levels: everyScenario((id) => (p.levels[id].level === levels[id] ? p.levels[id] : startState(levels[id]))) });
  });

export const saveSoloProgram = (db: NeuroDB, p: SoloFootballProgram) => db.sfsPrograms.put(p);
export const deleteSoloProgram = (db: NeuroDB, id: string) => db.sfsPrograms.delete(id);
export const duplicateSoloProgram = (db: NeuroDB, p: SoloFootballProgram, name: string, now = Date.now()) => db.sfsPrograms.add({ ...structuredClone(p), id: uid(), name, createdAt: now });

export interface NewCycle { weeks: CycleWeeks; minutes: Minutes; perWeek: 2 | 3 | 4; days: Weekday[]; start: string }
export const createCycle = (db: NeuroDB, x: NewCycle, now = Date.now()) =>
  db.transaction('rw', planTables(db), async () => {
    const c = await cycleContext(db);
    const { position, experience, season } = await getProfile(db);
    await db.sfsCycles.toCollection().modify({ active: false });
    const cycle = buildCycle({ ...x, id: uid(), createdAt: now, today: dayKey(now), calendar: c.calendar, aeroPlans: c.aeroPlans, strPlans: c.strPlans, season, position, experience, focus: focusOf(c), reactive: c.reactive });
    await db.sfsCycles.put(cycle);
    return cycle;
  });
/** The sessions that were done stay in the history. */
export const deleteCycle = (db: NeuroDB) => db.sfsCycles.clear();
