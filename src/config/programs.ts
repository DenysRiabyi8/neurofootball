import type { ExerciseId, ExerciseSettings, Level, ProgramItem, TrainingProgram } from '@/types';
import { defaultSettings, estimateSeconds } from './exercises';

const item = (exerciseId: ExerciseId, level: Level, amount: number, extra: Partial<ExerciseSettings> = {}): ProgramItem => ({
  exerciseId,
  settings: { ...defaultSettings(exerciseId, level), amount, ...extra },
});
const program = (id: string, name: string, items: ProgramItem[], restBetweenSec = 20): TrainingProgram => ({ id, name, items, restBetweenSec, builtIn: true, createdAt: 0 });

export const PROGRAMS: TrainingProgram[] = [
  program('quick-brain', 'Quick Brain', [
    item('reaction-touch', 2, 60), item('multiple-object-tracking', 2, 4), item('go-no-go', 2, 60), item('peripheral-vision', 1, 6),
  ], 10),
  program('daily-cognitive', 'Daily Cognitive', [
    item('scan-numbers', 2, 90), item('ball-math', 1, 5), item('multiple-object-tracking', 2, 5), item('go-no-go', 2, 90), item('choice-reaction', 2, 60),
  ]),
  program('football-intelligence', 'Football Intelligence', [
    item('scan-direction', 2, 90), item('scan-colors', 2, 90), item('football-tracking', 3, 6), item('ball-decision', 2, 90), item('choice-reaction', 3, 90), item('multiple-object-tracking', 2, 6),
  ]),
  program('advanced-cognitive', 'Advanced Cognitive', [
    item('scan-memory', 3, 4), item('rule-switching', 3, 120), item('football-tracking', 5, 6), item('ball-math', 4, 8), item('audio-visual-reaction', 4, 90), item('go-no-go', 4, 90), item('choice-reaction', 4, 90), item('multiple-object-tracking', 4, 6),
  ]),
  program('scanning-focus', 'Scanning Focus', [
    item('scan-numbers', 2, 90), item('scan-colors', 2, 90), item('scan-direction', 2, 90), item('scan-memory', 2, 3),
  ]),
  program('reaction-focus', 'Reaction Focus', [
    item('reaction-touch', 2, 90), item('go-no-go', 2, 90), item('choice-reaction', 2, 90), item('audio-visual-reaction', 2, 90),
  ]),
  program('object-tracking-focus', 'Object Tracking Focus', [
    item('multiple-object-tracking', 2, 6), item('football-tracking', 2, 6), item('peripheral-vision', 2, 15), item('multiple-object-tracking', 3, 4),
  ]),
  program('ball-and-brain', 'Ball & Brain', [
    item('ball-math', 2, 6), item('ball-memory', 2, 3), item('ball-decision', 2, 90), item('rule-switching', 1, 90),
  ]),
  program('pre-match', 'Pre-Match Activation', [
    item('scan-direction', 1, 60), item('reaction-touch', 1, 45), item('go-no-go', 1, 60), item('football-tracking', 1, 3),
  ], 15),
];

/** Instruction card before each exercise. */
export const INTRO_SECONDS = 10;

export const programSeconds = (p: Pick<TrainingProgram, 'items' | 'restBetweenSec'>) =>
  p.items.reduce((s, i) => s + estimateSeconds(i.exerciseId, i.settings) + INTRO_SECONDS, 0) + Math.max(0, p.items.length - 1) * p.restBetweenSec;

/** The daily training follows the length chosen in the profile. */
export const dailyProgram = (minutes: 5 | 10 | 15 | 20) =>
  PROGRAMS.find((p) => p.id === { 5: 'quick-brain', 10: 'daily-cognitive', 15: 'football-intelligence', 20: 'advanced-cognitive' }[minutes])!;
