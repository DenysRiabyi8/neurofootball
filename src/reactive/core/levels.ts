import type { Level, LevelState, ReactiveDifficultyProfile, ReactiveExercise, ReactiveExerciseId, ReactiveExerciseSettings, ReactiveMode } from './types';
import { LEVELS } from './types';

type P = ReactiveDifficultyProfile;
/** Starting values of the product, not norms from research. The interval grows when the player needs more time. */
const COMMON: Record<Level, P> = {
  1: { options: 2, elements: 1, interval: [4, 6], exposureMs: null, change: 0.18, ruleEvery: null, fake: 0, tasks: 1, actionLevel: 1, directions: 2, sequence: 1, pace: 1, windowMs: 2600, ruleSets: 2 },
  2: { options: 4, elements: 1, interval: [3, 5], exposureMs: null, change: 0.25, ruleEvery: null, fake: 0, tasks: 1, actionLevel: 1, directions: 4, sequence: 1, pace: 1, windowMs: 2200, ruleSets: 2 },
  3: { options: 4, elements: 1, interval: [2.5, 4], exposureMs: null, change: 0.35, ruleEvery: null, fake: 0, tasks: 1, actionLevel: 2, directions: 4, sequence: 1, pace: 2, windowMs: 1900, ruleSets: 2 },
  4: { options: 6, elements: 1, interval: [1.8, 3.2], exposureMs: 1300, change: 0.45, ruleEvery: null, fake: 0, tasks: 2, actionLevel: 2, directions: 4, sequence: 1, pace: 2, windowMs: 1650, ruleSets: 2 },
  5: { options: 6, elements: 1, interval: [1.5, 3], exposureMs: 1100, change: 0.5, ruleEvery: null, fake: 0, tasks: 2, actionLevel: 3, directions: 4, sequence: 3, pace: 3, windowMs: 1450, ruleSets: 2 },
};
const OWN: Record<ReactiveExerciseId, Record<Level, Partial<P>>> = {
  'dynamic-space': {
    1: { change: 0 }, 2: { change: 0 }, 3: {}, 4: { options: 4, sequence: 2 }, 5: { options: 4 },
  },
  'decision-override': { 1: {}, 2: {}, 3: { options: 6 }, 4: { options: 4 }, 5: { sequence: 2 } },
  'priority-reaction': {
    1: { elements: 2, change: 0 }, 2: { elements: 2, change: 0, ruleEvery: [4, 6], directions: 2, options: 2 },
    3: { elements: 3, change: 0, ruleEvery: [1, 3], directions: 2 }, 4: { elements: 3, change: 0, ruleEvery: [1, 3] }, 5: { elements: 3, change: 0, ruleEvery: [1, 2], sequence: 0, exposureMs: null },
  },
  'late-decision': {
    1: { change: 0, interval: [5, 7] }, 2: { change: 0, interval: [4, 6.5] }, 3: { change: 0, interval: [4, 6], tasks: 2 },
    4: { change: 0.3, options: 4, tasks: 1, interval: [3.5, 6], exposureMs: null, windowMs: 1350 }, 5: { change: 0.45, options: 4, sequence: 2, interval: [3, 6], exposureMs: null, windowMs: 1250 },
  },
  'rule-shift': {
    1: { change: 0, ruleEvery: [5, 5] }, 2: { change: 0, ruleEvery: [3, 7], options: 2, directions: 2 }, 3: { change: 0, ruleEvery: [3, 6], options: 3, directions: 2 },
    4: { change: 0, ruleEvery: [3, 5], ruleSets: 3, options: 4, directions: 2 }, 5: { change: 0, ruleEvery: [1, 2], ruleSets: 3, options: 4, directions: 2 },
  },
  'fake-signal': {
    1: { change: 0, fake: 0.25, options: 1 }, 2: { change: 0, fake: 0.3, directions: 2, options: 2 }, 3: { change: 0, fake: 0.35 },
    4: { change: 0, fake: 0.4, ruleEvery: [4, 7], options: 4, elements: 2 }, 5: { change: 0.4, fake: 0.3, ruleEvery: [3, 6], options: 4, elements: 2, sequence: 2 },
  },
  'chaos-football': {
    1: { change: 0, fake: 0.5, directions: 4, options: 4, elements: 2, tasks: 2 }, 2: { change: 0.2, elements: 2, tasks: 2 }, 3: { fake: 0.4, elements: 3, tasks: 2 },
    4: { change: 0.35, options: 4, ruleEvery: [3, 5], elements: 3, tasks: 3 }, 5: { change: 0.4, options: 4, fake: 0.4, ruleEvery: [2, 5], sequence: 2, elements: 4, tasks: 4 },
  },
};
const levels = (id: ReactiveExerciseId) => LEVELS.map((level) => ({ level, profile: { ...COMMON[level], ...OWN[id][level] } }));

export const REACTIVE: Record<ReactiveExerciseId, ReactiveExercise> = {
  'dynamic-space': { id: 'dynamic-space', abilities: ['space', 'decision'], levels: levels('dynamic-space'), sources: ['araujo2006', 'pinder2011', 'renshaw2010', 'young2014', 'chaalali2016'] },
  'decision-override': { id: 'decision-override', abilities: ['decision', 'inhibition'], levels: levels('decision-override'), sources: ['resulaj2009', 'verbruggen2009', 'verbruggen2019', 'logan1984', 'giesche2021'] },
  'priority-reaction': { id: 'priority-reaction', abilities: ['attention', 'flexibility'], levels: levels('priority-reaction'), sources: ['eriksen1974', 'monsell2003', 'mann2007', 'roca2013'] },
  'late-decision': { id: 'late-decision', abilities: ['decision', 'space'], levels: levels('late-decision'), sources: ['niemi1981', 'heitz2014', 'sheppard2006', 'giesche2021', 'xu2025'] },
  'rule-shift': { id: 'rule-shift', abilities: ['flexibility'], levels: levels('rule-shift'), sources: ['monsell2003', 'miyake2000', 'broadbent2015ci'] },
  'fake-signal': { id: 'fake-signal', abilities: ['inhibition', 'attention'], levels: levels('fake-signal'), sources: ['raud2020', 'verbruggen2019', 'logan1984', 'harris2023'] },
  'chaos-football': { id: 'chaos-football', abilities: ['dual', 'decision', 'flexibility', 'attention', 'inhibition', 'space'], levels: levels('chaos-football'), sources: ['friebe2024', 'moreira2025', 'renshaw2019', 'broadbent2015', 'pinder2011'] },
};

export const defaultReactiveSettings = (mode: ReactiveMode): ReactiveExerciseSettings => ({
  mode, roundSec: mode === 'ball' ? 45 : 60, rounds: 3, restSec: mode === 'ball' ? 45 : 20, directions: null, tempo: 1, change: null, fake: null, ruleSets: null, actions: [], foot: 'both',
});

/** Exercises where a value changes nothing do not offer it. */
export const TUNABLE: Record<ReactiveExerciseId, { directions: Level[]; change: Level[]; fake: Level[]; ruleSets: Level[]; actions: Level[]; foot: Level[] }> = {
  'dynamic-space': { directions: LEVELS, change: LEVELS, fake: [], ruleSets: [], actions: [], foot: [4, 5] },
  'decision-override': { directions: LEVELS, change: LEVELS, fake: [], ruleSets: [], actions: [4, 5], foot: [] },
  'priority-reaction': { directions: LEVELS, change: [], fake: [], ruleSets: [], actions: [3, 4, 5], foot: [] },
  'late-decision': { directions: LEVELS, change: LEVELS, fake: [], ruleSets: [], actions: [3], foot: [] },
  'rule-shift': { directions: [], change: [], fake: [], ruleSets: LEVELS, actions: [4, 5], foot: [] },
  'fake-signal': { directions: [2, 3, 4, 5], change: [5], fake: LEVELS, ruleSets: [], actions: [], foot: [] },
  'chaos-football': { directions: [], change: LEVELS, fake: [1, 3, 5], ruleSets: [], actions: [2, 4, 5], foot: [2, 5] },
};

/** A new level starts slower, then gets its normal tempo, then more changes. Only one thing moves at a time. */
const SLOW_START = 1.12;
const FASTER = 0.92;
const EXTRA = 0.06;

/** What the last step of a level adds. Levels without changes, fakes and rules get a faster tempo instead. */
export function lastStep(id: ReactiveExerciseId, level: Level, s: ReactiveExerciseSettings): 'tempo' | 'changes' {
  const p = REACTIVE[id].levels[level - 1]!.profile;
  const changes = p.change > 0 && s.change === null;
  const fakes = p.fake > 0 && s.fake === null;
  return changes || fakes || (p.ruleEvery && p.ruleEvery[1] > 2) ? 'changes' : 'tempo';
}

export function resolveProfile(id: ReactiveExerciseId, { level, step }: LevelState, s: ReactiveExerciseSettings): P {
  const base = REACTIVE[id].levels[level - 1]!.profile;
  const last = step === 2 ? lastStep(id, level, s) : null;
  const slow = (step === 0 ? SLOW_START : last === 'tempo' ? FASTER : 1) / s.tempo;
  const more = last === 'changes' ? EXTRA : 0;
  const share = (own: number | null, x: number) => own ?? (x > 0 ? x + more : x);
  return {
    ...base,
    interval: [base.interval[0] * slow, base.interval[1] * slow],
    windowMs: Math.round(base.windowMs * slow),
    change: share(s.change, base.change),
    fake: share(s.fake, base.fake),
    directions: TUNABLE[id].directions.includes(level) ? (s.directions ?? base.directions) : base.directions,
    ruleSets: s.ruleSets ?? base.ruleSets,
    ruleEvery: base.ruleEvery && last === 'changes' ? [Math.max(1, base.ruleEvery[0] - 1), Math.max(2, base.ruleEvery[1] - 1)] : base.ruleEvery,
  };
}
