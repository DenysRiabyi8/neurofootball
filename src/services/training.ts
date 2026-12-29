import { type Recommendation, recommend } from '@/analytics/adaptive';
import { isNewBest } from '@/analytics/stats';
import { DEFAULT_PREFS } from '@/config/defaults';
import type { NeuroDB } from '@/database/db';
import type { Run } from '@/engine/run';
import { summarise } from '@/engine/scoring';
import { achievementProgress } from '@/gamification/achievements';
import { challengeDone, challengeFor } from '@/gamification/challenge';
import { playerLevel, totalXp, xpFor } from '@/gamification/xp';
import type { AchievementId, ExerciseId, ExerciseResult } from '@/types';
import { dayKey, uid } from '@/utils/date';

export function buildResult(run: Run, exerciseId: ExerciseId, sessionId: string, now = Date.now()): ExerciseResult {
  const s = summarise(run.rounds);
  const { level } = run.settings;
  const tracking = exerciseId === 'multiple-object-tracking' || exerciseId === 'football-tracking';
  return {
    id: uid(), sessionId, exerciseId, level, settings: run.settings, ...s,
    trackingSpeed: tracking ? run.trackingSpeed : undefined,
    xp: xpFor({ accuracy: s.accuracy, durationMs: s.durationMs, level }),
    finishedAt: now,
  };
}

export interface Outcome {
  result: ExerciseResult;
  saved: boolean;
  newBest: boolean;
  /** Average accuracy of earlier results on the same level. */
  previousAccuracy: number | null;
  recommendation: Recommendation | null;
  levelUp: number | null;
  achievements: AchievementId[];
  challengeXp: number;
}

export const unsavedOutcome = (result: ExerciseResult): Outcome => ({
  result, saved: false, newBest: false, previousAccuracy: null, recommendation: null, levelUp: null, achievements: [], challengeXp: 0,
});

/** Saves a result with everything that follows from it, in one transaction. */
export async function saveResult(db: NeuroDB, result: ExerciseResult, o: { programId?: string } = {}): Promise<Outcome> {
  return db.transaction('rw', [db.results, db.sessions, db.achievements, db.challenges, db.prefs, db.rfiSessions, db.sfsSessions], async () => {
    const history = await db.results.toArray();
    const challenges = await db.challenges.toArray();
    const reactive = await db.rfiSessions.toArray();
    const solo = await db.sfsSessions.toArray();
    const before = playerLevel(totalXp([...history, ...reactive, ...solo], challenges)).level;

    await db.results.add(result);
    const session = await db.sessions.get(result.sessionId);
    await db.sessions.put({
      id: result.sessionId,
      startedAt: session?.startedAt ?? result.finishedAt - result.durationMs,
      finishedAt: result.finishedAt,
      programId: o.programId,
      resultIds: [...(session?.resultIds ?? []), result.id],
    });
    if (result.trackingSpeed !== undefined) await db.prefs.put({ ...DEFAULT_PREFS, ...(await db.prefs.get('me')), trackingSpeed: result.trackingSpeed });

    const challengeXp = await completeChallenge(db, result, false);
    const all = [...history, result];
    const known = new Set(await db.achievements.toCollection().primaryKeys());
    const achievements = achievementProgress(all, reactive, solo).filter((a) => a.have >= a.need && !known.has(a.id)).map((a) => a.id);
    await db.achievements.bulkPut(achievements.map((id) => ({ id, unlockedAt: result.finishedAt })));

    const after = playerLevel(totalXp([...all, ...reactive, ...solo], challenges) + challengeXp).level;
    const same = history.filter((r) => r.exerciseId === result.exerciseId && r.level === result.level && r.settings.mode === result.settings.mode && r.accuracy !== null);
    return {
      result, saved: true,
      newBest: isNewBest(result, history),
      previousAccuracy: same.length ? Math.round(same.reduce((s, r) => s + r.accuracy!, 0) / same.length) : null,
      recommendation: recommend(result, history),
      levelUp: after > before ? after : null,
      achievements, challengeXp,
    };
  });
}

async function completeChallenge(db: NeuroDB, result: ExerciseResult, programFinished: boolean) {
  const date = dayKey(result.finishedAt);
  const challenge = (await db.challenges.get(date)) ?? challengeFor(date);
  if (challenge.completedAt || !challengeDone(challenge, result, programFinished)) return 0;
  await db.challenges.put({ ...challenge, completedAt: result.finishedAt });
  return challenge.xp;
}

/** Called once after the last exercise of a program. */
export const finishProgram = (db: NeuroDB, last: ExerciseResult) =>
  db.transaction('rw', [db.challenges], () => completeChallenge(db, last, true));
