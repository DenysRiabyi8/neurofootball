import type { Exercise, ExerciseId, ExerciseSettings, Level, ModuleId } from '@/types';
import { EXERCISE_IDS } from '@/types';
import { LEVEL_CONFIG, levelConfig } from './levels';

export const MODULES: { id: ModuleId; color: string }[] = [
  { id: 'scanning', color: 'var(--violet)' },
  { id: 'dual-task', color: 'var(--mint)' },
  { id: 'object-tracking', color: 'var(--blue)' },
  { id: 'reaction', color: 'var(--amber)' },
];
export const moduleColor = (id: ModuleId) => MODULES.find((m) => m.id === id)!.color;

const TIME = [30, 60, 90, 120, 180];
const base = { modes: ['ball'], measuresReaction: false, usesActions: false, hasHint: false, needsSound: false } satisfies Partial<Exercise>;

const LIST: Exercise[] = [
  { ...base, id: 'scan-numbers', module: 'scanning', abilities: ['scanning', 'divided', 'dual'], equipment: ['phone', 'ball'], placement: 'behind', amountKind: 'time', amounts: TIME, defaultAmount: 60 },
  { ...base, id: 'scan-colors', module: 'scanning', abilities: ['scanning', 'decision', 'dual'], equipment: ['phone', 'ball'], placement: 'behind', amountKind: 'time', amounts: TIME, defaultAmount: 60, usesActions: true, hasHint: true },
  { ...base, id: 'scan-direction', module: 'scanning', abilities: ['scanning', 'spatial', 'decision'], equipment: ['phone', 'ball', 'cones'], placement: 'cones', amountKind: 'time', amounts: TIME, defaultAmount: 60 },
  { ...base, id: 'scan-memory', module: 'scanning', abilities: ['scanning', 'memory', 'dual'], equipment: ['phone', 'ball'], placement: 'behind', amountKind: 'attempts', amounts: [2, 3, 4, 6, 8], defaultAmount: 3 },
  { ...base, id: 'ball-math', module: 'dual-task', abilities: ['dual', 'memory', 'divided'], equipment: ['phone', 'ball'], placement: 'front', amountKind: 'attempts', amounts: [4, 6, 8, 10, 15], defaultAmount: 6 },
  { ...base, id: 'ball-memory', module: 'dual-task', abilities: ['memory', 'dual'], equipment: ['phone', 'ball'], placement: 'front', amountKind: 'attempts', amounts: [2, 3, 4, 6, 8], defaultAmount: 3 },
  { ...base, id: 'ball-decision', module: 'dual-task', abilities: ['decision', 'dual', 'divided'], equipment: ['phone', 'ball'], placement: 'front', amountKind: 'time', amounts: TIME, defaultAmount: 60, usesActions: true },
  { ...base, id: 'rule-switching', module: 'dual-task', abilities: ['flexibility', 'memory', 'dual'], equipment: ['phone', 'ball'], placement: 'front', amountKind: 'time', amounts: [60, 90, 120, 180], defaultAmount: 90 },
  { ...base, id: 'multiple-object-tracking', module: 'object-tracking', abilities: ['tracking', 'divided', 'spatial'], equipment: ['phone'], placement: 'hand', amountKind: 'attempts', amounts: [3, 4, 6, 8, 10], defaultAmount: 4, modes: ['touch'] },
  { ...base, id: 'football-tracking', module: 'object-tracking', abilities: ['tracking', 'spatial', 'decision'], equipment: ['phone'], placement: 'hand', amountKind: 'attempts', amounts: [3, 4, 6, 8, 10], defaultAmount: 4, modes: ['touch'] },
  { ...base, id: 'peripheral-vision', module: 'object-tracking', abilities: ['peripheral', 'divided'], equipment: ['phone'], placement: 'hand', amountKind: 'attempts', amounts: [6, 10, 15, 20], defaultAmount: 10, modes: ['touch'] },
  { ...base, id: 'reaction-touch', module: 'reaction', abilities: ['reaction', 'peripheral'], equipment: ['phone'], placement: 'hand', amountKind: 'time', amounts: TIME, defaultAmount: 60, modes: ['touch'], measuresReaction: true },
  { ...base, id: 'go-no-go', module: 'reaction', abilities: ['inhibition', 'reaction'], equipment: ['phone', 'ball'], placement: 'front', amountKind: 'time', amounts: TIME, defaultAmount: 60, modes: ['touch', 'ball'], measuresReaction: true },
  { ...base, id: 'choice-reaction', module: 'reaction', abilities: ['decision', 'reaction', 'flexibility'], equipment: ['phone', 'ball'], placement: 'front', amountKind: 'time', amounts: TIME, defaultAmount: 60, modes: ['touch', 'ball'], measuresReaction: true },
  { ...base, id: 'audio-visual-reaction', module: 'reaction', abilities: ['reaction', 'divided', 'flexibility'], equipment: ['phone', 'ball'], placement: 'front', amountKind: 'time', amounts: TIME, defaultAmount: 60, modes: ['touch', 'ball'], measuresReaction: true, needsSound: true },
];

export const EXERCISES = Object.fromEntries(LIST.map((e) => [e.id, e])) as Record<ExerciseId, Exercise>;
export const exercisesOf = (m: ModuleId) => LIST.filter((e) => e.module === m);
export const isExerciseId = (s: string): s is ExerciseId => (EXERCISE_IDS as readonly string[]).includes(s);
/** The home screen network draws exercises in this order. */
export const exerciseIndex = (id: ExerciseId) => EXERCISE_IDS.indexOf(id);

export function defaultSettings(id: ExerciseId, level: Level = 1): ExerciseSettings {
  const e = EXERCISES[id];
  return { level, amount: e.defaultAmount, rounds: 1, restSec: 20, speed: 1, mode: e.modes[0]!, hint: level <= 2 };
}

/** Typical seconds one attempt takes, including the answer. */
export function attemptSeconds(id: ExerciseId, level: Level): number {
  const mid = ([a, b]: readonly [number, number]) => (a + b) / 2;
  switch (id) {
    case 'scan-memory': {
      const c = levelConfig(id, level);
      return (c.length * mid(c.every)) / 1000 + 3 + c.length * 1.5;
    }
    case 'ball-math': {
      const c = levelConfig(id, level);
      return (c.showMs + c.workMs) / 1000 + 6;
    }
    case 'ball-memory': {
      const c = levelConfig(id, level);
      return (c.showMs + c.workMs) / 1000 + 5 + c.length * 1.5;
    }
    case 'multiple-object-tracking':
      return LEVEL_CONFIG[id][level].moveMs / 1000 + 11;
    case 'football-tracking':
      return LEVEL_CONFIG[id][level].moveMs / 1000 + (LEVEL_CONFIG[id][level].ball ? 15 : 11);
    case 'peripheral-vision':
      return level >= 4 ? 9 : 6;
    default:
      return 0;
  }
}

export function estimateSeconds(id: ExerciseId, s: ExerciseSettings): number {
  const one = EXERCISES[id].amountKind === 'time' ? s.amount : s.amount * attemptSeconds(id, s.level);
  const review = EXERCISES[id].amountKind === 'time' && s.mode === 'ball' ? 12 : 0;
  return Math.round(s.rounds * (one + 3 + review) + (s.rounds - 1) * s.restSec);
}
