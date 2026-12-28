import { LEVEL_CONFIG } from '@/config/levels';
import type { ExerciseId, ExerciseResult, Level } from '@/types';

export type Advice = 'up' | 'keep' | 'faster' | 'repeat' | 'down';
export interface Recommendation { advice: Advice; level: Level; roundsNeeded: number }

const ROUNDS = 3;

export function targetReaction(id: ExerciseId, level: Level): number | undefined {
  const c = LEVEL_CONFIG[id][level];
  return 'goodRt' in c ? c.goodRt : undefined;
}

/**
 * Rounds of the same exercise, level and mode, newest first.
 * Level up needs three rounds at 90% or more; reaction exercises also need a good time.
 */
export function recommend(current: ExerciseResult, history: ExerciseResult[]): Recommendation | null {
  if (current.accuracy === null) return null;
  const same = [current, ...history.filter((r) => r.id !== current.id && r.finishedAt <= current.finishedAt)
    .filter((r) => r.exerciseId === current.exerciseId && r.level === current.level && r.settings.mode === current.settings.mode && r.accuracy !== null)
    .sort((a, b) => b.finishedAt - a.finishedAt)];
  const rounds = same.flatMap((r) => [...r.roundAccuracies].reverse()).slice(0, ROUNDS);
  const { level } = current;
  const strong = rounds.filter((a) => a >= 90).length;
  const average = rounds.reduce((a, b) => a + b, 0) / rounds.length;
  const down = Math.max(1, level - 1) as Level;
  const up = Math.min(5, level + 1) as Level;

  if (rounds.length === ROUNDS && strong === ROUNDS) {
    const target = targetReaction(current.exerciseId, level);
    if (target !== undefined && current.rtMedian !== undefined && current.rtMedian > target) return { advice: 'faster', level, roundsNeeded: 0 };
    return level === 5 ? { advice: 'keep', level, roundsNeeded: 0 } : { advice: 'up', level: up, roundsNeeded: 0 };
  }
  // Rounds in a row still missing for the next level
  const streak = rounds.findIndex((a) => a < 90);
  const roundsNeeded = ROUNDS - (streak === -1 ? rounds.length : streak);
  if (average >= 80) return { advice: 'keep', level, roundsNeeded };
  if (average >= 65 || level === 1) return { advice: 'repeat', level, roundsNeeded };
  return { advice: 'down', level: down, roundsNeeded };
}
