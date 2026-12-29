import { EXERCISE_IDS, type DailyChallenge, type ExerciseResult } from '@/types';
import type { ReactiveTrainingSession } from '@/reactive/core/types';
import type { SimulationSession } from '@/solo/core/types';
import { int, pick, seeded } from '@/utils/rng';

/** The same day always gives the same challenge. */
export function challengeFor(date: string): DailyChallenge {
  const r = seeded([...date].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7));
  const roll = r();
  if (roll < 0.2) return { date, kind: 'program', xp: 60 };
  const exerciseId = pick(r, EXERCISE_IDS);
  if (roll < 0.55) return { date, kind: 'complete', exerciseId, xp: 40 };
  if (roll >= 0.925) return { date, kind: 'solo', xp: 50 };
  if (roll >= 0.85) return { date, kind: 'reactive', xp: 50 };
  return { date, kind: 'accuracy', exerciseId, target: 75 + int(r, 0, 3) * 5, xp: 50 };
}

/** A finished reactive or simulator training of about three minutes or more. */
const REACTIVE_MS = 170_000;
export const challengeDoneByReactive = (c: DailyChallenge, s: Pick<ReactiveTrainingSession, 'ms'>) => c.kind === 'reactive' && !c.completedAt && s.ms >= REACTIVE_MS;

export const challengeDoneBySolo = (c: DailyChallenge, s: Pick<SimulationSession, 'ms'>) => c.kind === 'solo' && !c.completedAt && s.ms >= REACTIVE_MS;

export function challengeDone(c: DailyChallenge, result: ExerciseResult, programFinished: boolean) {
  if (c.kind === 'program') return programFinished;
  if (result.exerciseId !== c.exerciseId) return false;
  return c.kind === 'complete' || (result.accuracy !== null && result.accuracy >= (c.target ?? 0));
}
