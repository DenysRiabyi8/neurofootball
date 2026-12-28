import { exercisesOf } from '@/config/exercises';
import { EXERCISE_IDS, type AchievementId, type ExerciseResult } from '@/types';
import { longestStreak } from './streak';

export interface AchievementProgress { id: AchievementId; have: number; need: number }

/** Progress is computed from history alone, so it stays correct after an import. */
export function achievementProgress(results: ExerciseResult[]): AchievementProgress[] {
  const n = results.length;
  const sessions = new Set(results.map((r) => r.sessionId)).size;
  const scanning = new Set(exercisesOf('scanning').map((e) => e.id));
  const good = (r: ExerciseResult) => r.accuracy !== null && r.accuracy >= 90;
  const scanningDone = new Set(results.filter((r) => scanning.has(r.exerciseId) && r.level >= 3 && good(r)).map((r) => r.exerciseId)).size;
  const quick = results.some((r) => r.rtMedian !== undefined && r.rtMedian < 450 && r.accuracy !== null && r.accuracy >= 90 && r.tasks >= 10);
  const perfect = results.some((r) => r.accuracy === 100 && r.source === 'measured' && r.tasks >= 4);
  const focus = Math.max(0, ...minutesPerSession(results));
  const streak = longestStreak(results.map((r) => r.finishedAt));
  const list: [AchievementId, number, number][] = [
    ['first-training', n, 1],
    ['perfect-round', +perfect, 1],
    ['quick-thinker', +quick, 1],
    ['focus-master', Math.floor(focus), 20],
    ['scanning-master', scanningDone, scanning.size],
    ['level-five', results.some((r) => r.level === 5 && r.accuracy !== null && r.accuracy >= 80) ? 1 : 0, 1],
    ['all-exercises', new Set(results.map((r) => r.exerciseId)).size, EXERCISE_IDS.length],
    ['streak-3', streak, 3],
    ['streak-7', streak, 7],
    ['streak-30', streak, 30],
    ['sessions-10', sessions, 10],
    ['sessions-50', sessions, 50],
    ['sessions-100', sessions, 100],
  ];
  return list.map(([id, have, need]) => ({ id, have: Math.min(have, need), need }));
}

function minutesPerSession(results: ExerciseResult[]) {
  const by = new Map<string, number>();
  for (const r of results) by.set(r.sessionId, (by.get(r.sessionId) ?? 0) + r.durationMs / 60_000);
  return [...by.values()];
}
