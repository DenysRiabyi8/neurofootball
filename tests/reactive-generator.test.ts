import { describe, expect, it } from 'vitest';
import { actionBook } from '@/reactive/core/actions';
import { defaultCalibration } from '@/reactive/core/defaults';
import { ScenarioGenerator } from '@/reactive/core/generator';
import { defaultReactiveSettings, resolveProfile } from '@/reactive/core/levels';
import { scenarioProblems } from '@/reactive/core/safety';
import { type Calibration, type Level, LEVELS, REACTIVE_IDS, type ReactiveExerciseId, type ReactiveMode, type ReactiveScenario } from '@/reactive/core/types';

const book = actionBook();
const SLOW: Calibration = { ...defaultCalibration(), readMs: 1200, moveMs: 3200, distance: 3 };
const FAST: Calibration = { ...defaultCalibration(), readMs: 400, moveMs: 1000, pace: 3 };
const many = (exercise: ReactiveExerciseId, level: Level, mode: ReactiveMode, seed: number, n: number, calibration = defaultCalibration(), patch = {}) => {
  const g = new ScenarioGenerator({ exercise, level, profile: resolveProfile(exercise, { level, step: 1 }, { ...defaultReactiveSettings(mode), ...patch }), mode, calibration, seed });
  return Array.from({ length: n }, () => g.next());
};

describe.each(REACTIVE_IDS)('%s', (id) => {
  describe.each(LEVELS)('level %i', (level) => {
    it.each(['screen', 'ball'] as const)('gives only possible, clear and safe tasks: %s', (mode) => {
      const bad = new Map<string, ReactiveScenario>();
      for (const c of [defaultCalibration(), SLOW, FAST]) {
        for (let seed = 1; seed <= 12; seed++) {
          for (const s of many(id, level, mode, seed * 7919, 100, c)) for (const p of scenarioProblems(s, mode, c, book)) bad.set(p, s);
        }
      }
      expect([...bad.entries()]).toEqual([]);
    });
    it('repeats with the same seed and differs with another', () => {
      const a = many(id, level, 'screen', 5, 30);
      expect(many(id, level, 'screen', 5, 30)).toEqual(a);
      expect(many(id, level, 'screen', 6, 30)).not.toEqual(a);
    });
    it('keeps right answers balanced and without long runs', () => {
      const s = many(id, level, 'screen', 11, 1200);
      const single = s.filter((x) => x.states.length === 1 && x.states[0]!.valid.length === 1).map((x) => x.states[0]!.valid[0]!).filter((a) => a !== 'stop' || id !== 'decision-override').filter((a) => a !== 'keep');
      const all = s.map((x) => x.states[0]!.valid.join());
      const count = new Map<string, number>();
      for (const x of single) count.set(x, (count.get(x) ?? 0) + 1);
      const values = [...count.values()];
      if (values.length > 1) expect(Math.max(...values) / Math.min(...values)).toBeLessThan(3.2);
      if (id !== 'fake-signal') {
        let run = 1;
        let longest = 1;
        for (let i = 1; i < all.length; i++) longest = Math.max(longest, (run = all[i] === all[i - 1] ? run + 1 : 1));
        expect(longest).toBeLessThanOrEqual(id === 'priority-reaction' || id === 'chaos-football' ? 6 : 4);
      }
    });
    it('varies the time before a signal', () => {
      const f = many(id, level, 'ball', 3, 200).map((x) => x.foreperiodMs);
      expect(new Set(f).size).toBeGreaterThan(100);
    });
    it('keeps the share of changes and fakes', () => {
      const p = resolveProfile(id, { level, step: 1 }, defaultReactiveSettings('screen'));
      const s = many(id, level, 'screen', 21, 2000);
      const fakes = s.filter((x) => x.kind === 'nogo').length / s.length;
      if (id === 'fake-signal') expect(fakes).toBeCloseTo(p.fake, 1);
      const changed = s.filter((x) => x.states.length > 1).length / s.filter((x) => x.kind !== 'nogo').length;
      expect(Math.abs(changed - p.change)).toBeLessThan(0.05);
      if (p.change > 0) expect(changed).toBeLessThan(0.75);
    });
  });
});

describe('levels differ', () => {
  it('makes 35 different settings', () => {
    const all = REACTIVE_IDS.flatMap((id) => LEVELS.map((level) => `${id}:${JSON.stringify(resolveProfile(id, { level, step: 1 }, defaultReactiveSettings('screen')))}`));
    expect(new Set(all).size).toBe(35);
  });
  it('keeps custom settings safe', () => {
    for (const id of REACTIVE_IDS) for (const level of LEVELS) for (const patch of [{ directions: 2 }, { directions: 4, change: 0.6, fake: 0.6 }, { change: 0, fake: 0.1, tempo: 1.3 }, { ruleSets: 3, foot: 'left', actions: ['step-over'] }, { tempo: 0.7, actions: ['accelerate', 'ball-stop', 'v-pull'] }] as const) {
      for (const mode of ['screen', 'ball'] as const) {
        for (const s of many(id, level, mode, 77, 150, defaultCalibration(), patch)) expect(scenarioProblems(s, mode, defaultCalibration(), book), `${id} ${level} ${mode} ${JSON.stringify(patch)}`).toEqual([]);
      }
    }
  });
});

describe('rules of the exercises', () => {
  it('changes the meaning of every signal with the rule', () => {
    for (const level of LEVELS) {
      const seen = new Map<string, Set<string>>();
      for (const s of many('rule-shift', level, 'screen', 9, 400)) {
        const { scene, valid } = s.states[0]!;
        const key = `${scene.rule}:${scene.signal}`;
        seen.set(key, (seen.get(key) ?? new Set()).add(valid[0]!));
      }
      for (const v of seen.values()) expect(v.size).toBe(1);
      const by = new Map<string, string[]>();
      for (const [k, v] of seen) by.set(k.split(':')[1]!, [...(by.get(k.split(':')[1]!) ?? []), [...v][0]!]);
      for (const v of by.values()) expect(new Set(v).size).toBe(v.length);
    }
  });
  it('separates no-go from cancel', () => {
    for (const s of many('fake-signal', 5, 'screen', 4, 600)) {
      if (s.kind === 'nogo') expect(s.states).toHaveLength(1);
      if (s.kind === 'stop' || s.kind === 'change') expect(s.states[1]!.scene.word).toBe('cancel');
    }
  });
  it('switches the rule at the first level after every five tasks', () => {
    const s = many('rule-shift', 1, 'screen', 4, 21);
    expect(s.flatMap((x, i) => (x.switched ? [i] : []))).toEqual([5, 10, 15, 20]);
  });
});
