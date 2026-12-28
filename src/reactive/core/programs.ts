import { defaultReactiveSettings } from './levels';
import type { Level, LevelState, ProgramItem, ReactiveExerciseId, ReactiveGoal, ReactiveMode, ReactiveTrainingProgram, SessionMinutes } from './types';
import { REACTIVE_IDS } from './types';

export const GOAL_EXERCISES: Record<ReactiveGoal, ReactiveExerciseId[]> = {
  reaction: ['late-decision', 'dynamic-space', 'fake-signal', 'decision-override'],
  speed: ['decision-override', 'late-decision', 'dynamic-space', 'priority-reaction'],
  flexibility: ['rule-shift', 'priority-reaction', 'decision-override', 'fake-signal'],
  ball: ['dynamic-space', 'late-decision', 'decision-override', 'rule-shift'],
  attention: ['priority-reaction', 'fake-signal', 'dynamic-space', 'rule-shift'],
  inhibition: ['fake-signal', 'decision-override', 'late-decision', 'priority-reaction'],
  adaptation: ['dynamic-space', 'decision-override', 'rule-shift', 'late-decision'],
  complex: ['chaos-football', 'dynamic-space', 'priority-reaction', 'decision-override'],
};

export const READY_IDS = ['quick', 'ball-control', 'switching', 'focus', 'flex', 'advanced', 'prematch', 'low-load'] as const;
export type ReadyId = (typeof READY_IDS)[number];
export interface ReadyProgram { id: ReadyId; mode: ReactiveMode; minutes: SessionMinutes; light: boolean; exercises: ReactiveExerciseId[] }
export const READY: Record<ReadyId, ReadyProgram> = {
  quick: { id: 'quick', mode: 'screen', minutes: 5, light: false, exercises: ['late-decision', 'fake-signal'] },
  'ball-control': { id: 'ball-control', mode: 'ball', minutes: 15, light: false, exercises: ['dynamic-space', 'late-decision', 'decision-override'] },
  switching: { id: 'switching', mode: 'ball', minutes: 10, light: false, exercises: ['decision-override', 'late-decision'] },
  focus: { id: 'focus', mode: 'screen', minutes: 10, light: false, exercises: ['priority-reaction', 'fake-signal', 'dynamic-space'] },
  flex: { id: 'flex', mode: 'screen', minutes: 10, light: false, exercises: ['rule-shift', 'priority-reaction', 'rule-shift'] },
  advanced: { id: 'advanced', mode: 'ball', minutes: 20, light: false, exercises: ['dynamic-space', 'decision-override', 'fake-signal', 'chaos-football'] },
  prematch: { id: 'prematch', mode: 'ball', minutes: 5, light: true, exercises: ['dynamic-space'] },
  'low-load': { id: 'low-load', mode: 'ball', minutes: 10, light: true, exercises: ['dynamic-space', 'rule-shift'] },
};

/** Countdown and self-rating around a round, seconds. */
const EXTRA_SEC: Record<ReactiveMode, number> = { screen: 4, ball: 18 };
export const REST_BETWEEN: Record<ReactiveMode, number> = { screen: 20, ball: 60 };
export const itemSeconds = (i: ProgramItem) => {
  const s = i.settings;
  return s.rounds * (s.roundSec + EXTRA_SEC[s.mode]) + (s.rounds - 1) * s.restSec;
};
export const planSeconds = (items: ProgramItem[], between: number) => items.reduce((sum, i) => sum + itemSeconds(i), 0) + Math.max(0, items.length - 1) * between;

const COUNT: Record<ReactiveMode, Record<SessionMinutes, number>> = { screen: { 5: 2, 10: 3, 15: 4, 20: 4 }, ball: { 5: 1, 10: 2, 15: 3, 20: 4 } };
const ROUND: Record<ReactiveMode, { min: number; best: number; max: number }> = { screen: { min: 40, best: 60, max: 90 }, ball: { min: 30, best: 45, max: 60 } };
const LIGHT_TEMPO = 0.85;

export interface SessionInput { exercises: ReactiveExerciseId[]; minutes: SessionMinutes; mode: ReactiveMode; levels: Record<ReactiveExerciseId, LevelState>; light?: boolean; tempo?: number }
/** Splits the time into rounds with rest. Light sessions go one level lower, slower and with longer rest. */
export function buildSession({ exercises, minutes, mode, levels, light = false, tempo = 1 }: SessionInput): ProgramItem[] {
  const chosen = exercises.slice(0, Math.min(exercises.length, COUNT[mode][minutes]));
  const between = REST_BETWEEN[mode];
  const per = (minutes * 60 - between * (chosen.length - 1)) / chosen.length;
  const rest = defaultReactiveSettings(mode).restSec + (light ? 15 : 0);
  const { min, best, max } = ROUND[mode];
  const extra = EXTRA_SEC[mode];
  const rounds = Math.max(1, Math.round((per + rest) / (best + extra + rest)));
  const roundSec = Math.min(max, Math.max(min, Math.round(((per + rest) / rounds - extra - rest) / 5) * 5));
  return chosen.map((exercise) => ({
    exercise, auto: !light, level: (light ? Math.max(1, levels[exercise].level - 1) : levels[exercise].level) as Level,
    settings: { ...defaultReactiveSettings(mode), roundSec, rounds, restSec: rest, tempo: light ? LIGHT_TEMPO * tempo : tempo },
  }));
}

/** The mix of everything makes sense when most of its parts are familiar. */
export const readyForChaos = (levels: Record<ReactiveExerciseId, LevelState>) => REACTIVE_IDS.filter((id) => id !== 'chaos-football' && levels[id].level >= 2).length >= 4;
export function exercisesFor(goal: ReactiveGoal, levels: Record<ReactiveExerciseId, LevelState>, turn = 0): ReactiveExerciseId[] {
  const all = GOAL_EXERCISES[goal].filter((id) => id !== 'chaos-football' || readyForChaos(levels));
  // The first exercise names the goal and stays, the others take turns
  const [first, ...rest] = all;
  const k = turn % rest.length;
  return [first!, ...rest.slice(k), ...rest.slice(0, k)];
}

export const PROGRAM_LIMITS = { items: 8, rounds: 10, roundSec: [20, 180], restSec: [0, 180] } as const;
export const emptyProgram = (id: string, at: number): ReactiveTrainingProgram => ({ id, name: '', createdAt: at, items: [], restBetweenSec: 45 });
