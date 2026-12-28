import { describe, expect, it } from 'vitest';
import { EXERCISES } from '@/config/exercises';
import { LEVEL_CONFIG } from '@/config/levels';
import { summarise } from '@/engine/scoring';
import { EXERCISE_IDS, LEVELS } from '@/types';
import { perfectBot, simulate } from './harness';

describe('level configuration', () => {
  it('has 15 exercises with 5 distinct levels each', () => {
    expect(Object.keys(LEVEL_CONFIG).sort()).toEqual([...EXERCISE_IDS].sort());
    for (const id of EXERCISE_IDS) expect(new Set(LEVELS.map((l) => JSON.stringify(LEVEL_CONFIG[id][l]))).size).toBe(5);
  });
});

for (const id of EXERCISE_IDS) {
  describe(id, () => {
    for (const mode of EXERCISES[id].modes) {
      for (const level of LEVELS) {
        it(`level ${level}, ${mode}: a perfect player scores 100%`, async () => {
          const amount = EXERCISES[id].amountKind === 'time' ? 60 : 3;
          const { run, finished } = await simulate(id, level, perfectBot(), { mode, amount });
          expect(finished).toBe(true);
          expect(run.phase).toBe('completed');
          const s = summarise(run.rounds);
          expect(s.accuracy).toBe(100);
          expect(s.falseTaps).toBe(0);
          expect(s.tasks).toBeGreaterThanOrEqual(3);
          expect(s.source).toBe(mode === 'touch' || EXERCISES[id].amountKind === 'attempts' ? 'measured' : 'self');
          if (EXERCISES[id].measuresReaction && mode === 'touch') {
            expect(s.rtMedian).toBeGreaterThan(250);
            expect(s.rtMedian).toBeLessThan(750);
          }
        }, 60_000);
      }
    }
  });
}
