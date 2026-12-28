import { describe, expect, it } from 'vitest';
import { ANSWERS, EXERCISE_LABEL } from '@/reactive/core/evidence';
import { legendOf, toBlock } from '@/reactive/core/blocks';
import { defaultCalibration } from '@/reactive/core/defaults';
import { defaultReactiveSettings } from '@/reactive/core/levels';
import { SOURCES } from '@/reactive/core/sources';
import { LEVELS, type ProgramItem, REACTIVE_IDS, type ReactiveExerciseId, type Level } from '@/reactive/core/types';
import { en } from '@/reactive/text/en';
import { uk } from '@/reactive/text/uk';

const item = (exercise: ReactiveExerciseId, level: Level): ProgramItem => ({ exercise, level, auto: true, settings: defaultReactiveSettings('screen') });

describe('rules to learn before a round', () => {
  it('exist only where something has to be learned, and match every signal of the round', () => {
    for (const id of REACTIVE_IDS) for (const level of LEVELS) {
      const legend = legendOf(item(id, level));
      if (id === 'priority-reaction') expect(legend.digits).toBeGreaterThan(1);
      else if (id !== 'rule-shift') expect(legend).toEqual({});
      else {
        const next = toBlock(item(id, level), { level, step: 0 }, defaultCalibration(), [], 20).source(5, false);
        for (let i = 0; i < 60; i++) {
          const { scene, valid } = next.next().states.at(-1)!;
          const row = legend.rules!.find((r) => r.id === scene.rule)!.rows.find((x) => x.signal === scene.signal)!;
          expect(valid).toEqual([row.answer]);
        }
      }
    }
  });
});

describe('science texts', () => {
  it('have a label, sources and the same answers in both languages', () => {
    expect(uk.science.answers).toHaveLength(ANSWERS.length);
    expect(en.science.answers).toHaveLength(ANSWERS.length);
    for (const a of ANSWERS) for (const s of a.sources) expect(SOURCES[s][1]).toMatch(/^10\./);
  });
  it('never call an exercise of the app proven', () => expect(Object.values(EXERCISE_LABEL)).not.toContain('evidence'));
});
