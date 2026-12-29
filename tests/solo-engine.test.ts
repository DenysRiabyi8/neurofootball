import { describe, expect, it } from 'vitest';
import { defaultSettings, defaultSpace, startState } from '@/solo/core/defaults';
import { countState, emptyShown, simulate } from '@/solo/core/engine';
import { LEVEL_SPECS, needMs, resolveRules } from '@/solo/core/levels';
import { moveFor } from '@/solo/core/positions';
import { roundProblems } from '@/solo/core/safety';
import { STATES } from '@/solo/core/states';
import { DIRS, type Dir, LEVELS, PARAMS, POSITIONS, SCENARIO_IDS, SITUATIONS, STATE_IDS, type GameState, type SimulationSettings, type TrainingSpaceProfile } from '@/solo/core/types';
import { pick, sample, seeded } from '@/utils/rng';

const space = defaultSpace();
const rulesOf = (id: (typeof SCENARIO_IDS)[number], level: 1 | 2 | 3 | 4 | 5, s: Partial<SimulationSettings> = {}) => resolveRules(id, startState(level), { ...defaultSettings(), ...s });
const all = SCENARIO_IDS.flatMap((id) => LEVELS.map((level) => [id, level] as const));

describe('Game Dynamics Engine', () => {
  it.each(all)('%s, level %i: 150 rounds without an impossible situation', (id, level) => {
    const rules = rulesOf(id, level);
    const seen = new Set<string>();
    let held = 0;
    for (let seed = 1; seed <= 150; seed++) {
      const list = simulate(rules, space, seed);
      expect(roundProblems(list, rules, space), `seed ${seed}`).toEqual([]);
      expect(list.reduce((n, s) => n + s.ms, 0)).toBe(rules.roundSec * 1000);
      for (const s of list) {
        seen.add(s.id);
        if (s.ms > needMs(rules, space) * 4.5) held++;
      }
    }
    // Everything the level promises really comes
    for (const s of Object.keys(LEVEL_SPECS[id][level - 1]!.states)) expect([...seen], s).toContain(s);
    expect(held).toBeLessThan(15);
  });

  it('gives the same round for the same seed', () => {
    const rules = rulesOf('game-flow', 5);
    expect(simulate(rules, space, 7)).toEqual(simulate(rules, space, 7));
    expect(simulate(rules, space, 7)).not.toEqual(simulate(rules, space, 8));
  });

  it('stays safe with any settings, place and relief', () => {
    const r = seeded(42);
    for (let i = 0; i < 4000; i++) {
      const id = pick(r, SCENARIO_IDS);
      const metres = 1 + Math.floor(r() * 8);
      const place: TrainingSpaceProfile = { ...space, space: 'custom', metres, dirs: sample(r, DIRS, 2 + Math.floor(r() * 3)) as Dir[], readMs: 400 + r() * 1500, moveMs: moveFor(metres) };
      const settings: SimulationSettings = {
        ...defaultSettings(pick(r, POSITIONS)), roundSec: pick(r, [20, 30, 45, 60, 90, 180]), situations: r() < 0.5 ? null : sample(r, SITUATIONS, Math.floor(r() * 7)), pressureRate: pick(r, [0, 0.5, 1, 2]), pressureMax: pick(r, [null, 1, 2, 3]),
        windowRate: pick(r, [0, 0.5, 1, 2]), windowLength: pick(r, [0.7, 1, 1.5]), dirs: pick(r, [null, 2, 4]), transitionRate: pick(r, [0, 0.5, 1, 2]), emphasis: pick(r, ['mixed', 'keep', 'progress', 'escape']), tempo: pick(r, [0.8, 1, 1.2]), unpredictability: pick(r, [null, 0, 1]),
      };
      const rules = resolveRules(id, { level: pick(r, LEVELS), step: pick(r, [0, 1, 2]), ease: sample(r, PARAMS, Math.floor(r() * 4)) }, settings);
      const list = simulate(rules, place, i);
      expect(list.length).toBeGreaterThan(0);
      expect(roundProblems(list, rules, place), JSON.stringify({ i, id, settings, dirs: place.dirs })).toEqual([]);
    }
  });

  it('follows the map of the game', () => {
    for (const [id, level] of all) {
      const rules = rulesOf(id, level);
      for (let seed = 1; seed < 30; seed++) {
        const list = simulate(rules, space, seed);
        list.forEach((s, i) => {
          const prev = list[i - 1];
          if (prev) expect(STATES[prev.id].next[s.id] ?? (s.id === 'reset' || s.id === 'controlled' ? 1 : 0), `${prev.id} -> ${s.id}`).toBeGreaterThan(0);
        });
      }
    }
  });

  it('always recovers a lost ball', () => {
    const rules = rulesOf('transition-play', 5);
    for (let seed = 1; seed < 100; seed++) {
      const list = simulate(rules, space, seed);
      list.forEach((s, i) => s.id === 'turnover' && expect(list.slice(i + 1).some((x) => x.id === 'recovery')).toBe(true));
    }
  });

  it('is not a fixed pattern from level three on', () => {
    for (const id of SCENARIO_IDS) {
      const orders = new Set(Array.from({ length: 40 }, (_, i) => simulate(rulesOf(id, 3), space, i + 1).map((s) => s.id).join()));
      expect(orders.size, id).toBeGreaterThan(15);
    }
  });

  it('a harder level gives less time and more to handle', () => {
    for (const id of SCENARIO_IDS) {
      const mean = (level: 1 | 5) => {
        const lists = Array.from({ length: 60 }, (_, i) => simulate(rulesOf(id, level), space, i + 1));
        return lists.flat().reduce((n, s) => n + s.ms, 0) / lists.flat().length;
      };
      expect(mean(5)).toBeLessThan(mean(1));
      expect(Object.keys(rulesOf(id, 5).weights).length).toBeGreaterThan(Object.keys(rulesOf(id, 1).weights).length);
    }
  });

  it('a position changes how often situations come and where pressure is from', () => {
    const count = (position: 'striker' | 'cb', f: (s: GameState) => boolean) => {
      const list = Array.from({ length: 300 }, (_, i) => simulate(rulesOf('game-flow', 4, { position }), space, i + 1)).flat();
      return list.filter(f).length / list.length;
    };
    expect(count('striker', (s) => s.pressure?.dir === 'back')).toBeGreaterThan(count('cb', (s) => s.pressure?.dir === 'back') * 2);
    expect(count('striker', (s) => s.id === 'protection')).toBeGreaterThan(count('cb', (s) => s.id === 'protection'));
  });

  it('every relief makes the rules easier and never changes the others', () => {
    const s = { ...defaultSettings(), roundSec: 60 };
    const base = resolveRules('game-flow', startState(4), s);
    const eased = (p: (typeof PARAMS)[number]) => resolveRules('game-flow', { level: 4, step: 0, ease: [p] }, s);
    expect(eased('options').options).toBe(base.options - 1);
    expect(eased('pressure').pressure).toBe(2);
    expect(eased('changeRate').hold[0]).toBeGreaterThan(base.hold[0]);
    expect(eased('window').windowLength).toBeGreaterThan(base.windowLength);
    expect(eased('simultaneous').limit).toBe(base.limit - 1);
    expect(eased('transitions').weights.turnover!).toBeLessThan(base.weights.turnover!);
    expect(eased('ballTempo').tempos).toEqual([1, 2]);
    expect(eased('unpredictability').unpredictability).toBeLessThan(base.unpredictability);
    expect(eased('duration').roundSec).toBe(50);
    expect(resolveRules('game-flow', { level: 5, step: 0, ease: ['goals'] }, s).showGoal).toBe(true);
    expect(resolveRules('opportunity-window', { level: 3, step: 2, ease: [] }, s).flashMs).toBe(3000);
    expect(resolveRules('opportunity-window', { level: 3, step: 2, ease: ['scanning'] }, s).flashMs).toBeNull();
    expect(resolveRules('game-flow', { level: 4, step: 2, ease: [] }, s).technique).toBe('weak-foot');
  });

  it('counts what was shown', () => {
    const list = simulate(rulesOf('transition-play', 4), space, 3);
    const n = list.reduce((x, s, i) => countState(x, s, list[i - 1] ?? null), emptyShown());
    expect(n.situations).toBe(list.length);
    expect(n.phases % 2).toBe(0);
    expect(STATE_IDS).toHaveLength(15);
  });
});
