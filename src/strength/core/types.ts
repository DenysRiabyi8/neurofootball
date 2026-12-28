import type { Goal as RunGoal, Scale5, Symptom, Weekday, Weeks } from '@/aerobic/core/types';
import type { ExerciseId } from './exercises';

export type { RunGoal, Scale5, Symptom, Weekday, Weeks };

export const STRENGTH_TEST_IDS = [
  'squat', 'front', 'trap', 'deadlift', 'bench', 'thrust', 'bulgarian', 'pullup',
  'cmj', 'sj', 'drop', 'rsi', 'broad', 'hop',
  'imtp', 'nordic', 'squeeze', 'isosplit', 'calf',
] as const;
export type StrengthTestId = (typeof STRENGTH_TEST_IDS)[number];

export type Experience = 'new' | 'some' | 'trained';
export type Equipment = 'gym' | 'dumbbells' | 'body';
export type StrengthGoal = 'strength' | 'power' | 'maintain';

/** What the player can do in one exercise now. */
export interface LiftState {
  /** Working one-repetition maximum, kg. For pull-ups it includes body mass. Null until the first session or test. */
  max: number | null;
  /** Repetitions or seconds for exercises without added load. */
  amount?: number;
  /** Sessions in a row that met the target. */
  clean: number;
  /** Sessions in a row with missed repetitions. */
  missed: number;
  /** Set after pain. The plan uses another exercise until the player returns to it. */
  blocked?: boolean;
}

export interface StrengthProfile {
  id: 'me';
  experience: Experience;
  goal: StrengthGoal;
  equipment: Equipment;
  days: Weekday[];
  perWeek: 1 | 2 | 3;
  minutes: 30 | 45 | 60 | 75;
  bodyMass: number;
  /** Under 18: no maximal attempts in the app. */
  youth: boolean;
  /** Smallest change of the bar, kg. */
  step: 1 | 2.5 | 5;
  lifts: Partial<Record<ExerciseId, LiftState>>;
  /** Exercise chosen for a slot instead of the default one. */
  choice: Partial<Record<Slot, ExerciseId>>;
  /** 0: one set less, 1: as planned, 2: one more set in the main lift. */
  volume: 0 | 1 | 2;
  cleanSessions: number;
  /** The next session is replaced by a short one. */
  easyNext: boolean;
  updatedAt: number;
}

export type Slot = 'squat' | 'hinge' | 'thrust' | 'push' | 'pull' | 'single' | 'ham' | 'add' | 'calf' | 'trunk' | 'jumpV' | 'jumpH' | 'reactive' | 'loaded' | 'iso';
export type Template = 'A' | 'B' | 'C' | 'F';
export type Phase = 'tech' | 'base' | 'strength' | 'heavy' | 'power' | 'maintain';

/** One exercise of a session with everything the player has to do. */
export interface Item {
  slot: Slot;
  exerciseId: ExerciseId;
  sets: number;
  /** Repetitions, or seconds when `unit` is 'sec'. For one-sided work: on each side. */
  reps: number;
  unit: 'reps' | 'sec';
  rir: [number, number] | null;
  pct: number | null;
  /** Kilograms on the bar, in one hand or on the belt. Null means "find it by feel". */
  load: number | null;
  rest: number;
  main: boolean;
}

export type StrengthNote = 'deload' | 'md2' | 'withRun' | 'beforeRun' | 'teamDay';
export type StrengthWeekNote = 'deload' | 'tech' | 'match' | 'matches' | 'load' | 'fewDays' | 'noDays' | 'noTestDay';
export interface PlannedStrength {
  id: string;
  day: string;
  week: number;
  kind: 'lift' | 'test';
  template: Template;
  phase: Phase;
  light: boolean;
  /** Match within three days: no Nordic curls. */
  noEccentric: boolean;
  /** Moved by hand. The day stays while the rules allow it. */
  moved?: boolean;
  notes: StrengthNote[];
}
export interface StrengthPlan {
  id: string;
  active: boolean;
  createdAt: number;
  start: string;
  weeks: Weeks;
  goal: StrengthGoal;
  sessions: PlannedStrength[];
  weekNotes: StrengthWeekNote[][];
}

export interface SetLog { load: number | null; reps: number; rir: number | null }
export type LiftAction = 'up' | 'keep' | 'down' | 'start' | 'harder' | 'pain';
export type LiftReason = 'found' | 'reserveHigh' | 'twoClean' | 'firstClean' | 'light' | 'lowered' | 'maintain' | 'reserveLow' | 'toFailure' | 'missed' | 'missedMany' | 'missedTwice' | 'pain' | 'topAmount' | 'top' | 'smallStep' | 'jump' | 'notDone';
export interface LiftDecision { action: LiftAction; reason: LiftReason; from: number | null; to: number | null; unit: 'kg' | 'reps' | 'sec'; next?: ExerciseId }

export type SessionAction = 'keep' | 'down' | 'easy' | 'restore' | 'pause';
export type SessionReason = 'symptoms' | 'incomplete' | 'veryIncomplete' | 'rpeHigh' | 'rpeVeryHigh' | 'wellnessMid' | 'wellnessLow' | 'secondDown' | 'floor' | 'fine' | 'twoFine';
export interface SessionDecision { action: SessionAction; reasons: SessionReason[]; from: 0 | 1 | 2; to: 0 | 1 | 2 }

export interface ItemLog { exerciseId: ExerciseId; slot: Slot; target: { sets: number; reps: number; load: number | null; unit: 'reps' | 'sec' }; sets: SetLog[]; pain: boolean; decision: LiftDecision }
export interface StrengthLog {
  id: string;
  at: number;
  day: string;
  minutes: number;
  rpe: number;
  load: number;
  template: Template;
  phase: Phase;
  light: boolean;
  plannedId?: string;
  planId?: string;
  items: ItemLog[];
  /** Kilograms lifted, bar and dumbbells only. */
  tonnage: number;
  fatigue: Scale5;
  wellbeing: Scale5;
  recovery: Scale5;
  symptoms: Symptom[];
  decision: SessionDecision;
}

export interface StrengthTestInput {
  load?: number;
  reps?: number;
  /** Trials: centimetres, milliseconds, newtons, degrees or seconds. */
  left?: number[];
  right?: number[];
  trials?: number[];
  /** Drop jump: one row for each box. */
  drops?: { box: number; contact: number; flight: number }[];
  mode?: string;
  bodyMass?: number;
}
export interface StrengthTest {
  id: string;
  testId: StrengthTestId;
  at: number;
  day: string;
  input: StrengthTestInput;
  value: number;
  unit: 'kg' | 'cm' | 'rsi' | 'N' | 'mmHg' | 'deg' | 'sec' | 'reps';
  /** True when the maximum was calculated from several repetitions. */
  estimated: boolean;
  /** Relative to body mass, where it makes sense. */
  relative: number | null;
  left: number | null;
  right: number | null;
  /** Difference between the sides, percent of the stronger one. */
  asymmetry: number | null;
  /** Box height with the best RSI. */
  bestBox?: number;
}

/** A session on the screen. Survives a closed app. */
export interface StrengthDraft { id: 'me'; startedAt: number; items: Item[]; done: SetLog[][]; pain: boolean[]; index: number; meta: { template: Template; phase: Phase; light: boolean; planId?: string; plannedId?: string } }
