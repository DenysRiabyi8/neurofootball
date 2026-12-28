import type { DailyChallenge, ExerciseResult, ResultSummary, Level } from '@/types';

/** XP rewards time spent and tasks solved. Below this accuracy only the time counts, so rushing does not pay. */
const MIN_ACCURACY = 50;

export function xpFor(r: Pick<ResultSummary, 'accuracy'> & { durationMs: number; level: Level }): number {
  const minutes = Math.min(r.durationMs / 60_000, 30);
  const activity = 5 + minutes * 12;
  const quality = r.accuracy !== null && r.accuracy >= MIN_ACCURACY ? (r.accuracy / 100) * minutes * 12 * (1 + (r.level - 1) * 0.15) : 0;
  return Math.round(activity + quality);
}

/** XP needed to go from this player level to the next. */
export const xpToNext = (level: number) => 200 + level * 100;

export function playerLevel(totalXp: number) {
  let level = 1;
  let into = totalXp;
  while (into >= xpToNext(level)) {
    into -= xpToNext(level);
    level++;
  }
  return { level, into, need: xpToNext(level), share: into / xpToNext(level) };
}

export const totalXp = (results: Pick<ExerciseResult, 'xp'>[], challenges: DailyChallenge[]) =>
  results.reduce((s, r) => s + r.xp, 0) + challenges.reduce((s, c) => s + (c.completedAt ? c.xp : 0), 0);
