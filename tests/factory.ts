import { defaultSettings } from '@/config/exercises';
import type { ExerciseResult } from '@/types';

export function result(o: Partial<ExerciseResult> = {}): ExerciseResult {
  const exerciseId = o.exerciseId ?? 'multiple-object-tracking';
  const accuracy = o.accuracy === undefined ? 90 : o.accuracy;
  return {
    id: 'r', sessionId: 's', exerciseId, level: 1, settings: defaultSettings(exerciseId, o.level ?? 1),
    tasks: 10, correct: 9, errors: 1, missed: 0, falseTaps: 0, commissions: 0, omissions: 0, source: 'measured',
    roundAccuracies: accuracy === null ? [] : [accuracy], durationMs: 60_000, xp: 20, finishedAt: Date.now(), ...o, accuracy,
  };
}
