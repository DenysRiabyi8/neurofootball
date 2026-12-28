import { EXERCISE_IDS, type DailyChallenge, type ExerciseResult } from '@/types';
import { int, pick, seeded } from '@/utils/rng';

/** The same day always gives the same challenge. */
export function challengeFor(date: string): DailyChallenge {
  const r = seeded([...date].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7));
  const roll = r();
  if (roll < 0.2) return { date, kind: 'program', xp: 60 };
  const exerciseId = pick(r, EXERCISE_IDS);
  if (roll < 0.55) return { date, kind: 'complete', exerciseId, xp: 40 };
  return { date, kind: 'accuracy', exerciseId, target: 75 + int(r, 0, 3) * 5, xp: 50 };
}

export function challengeDone(c: DailyChallenge, result: ExerciseResult, programFinished: boolean) {
  if (c.kind === 'program') return programFinished;
  if (result.exerciseId !== c.exerciseId) return false;
  return c.kind === 'complete' || (result.accuracy !== null && result.accuracy >= (c.target ?? 0));
}
