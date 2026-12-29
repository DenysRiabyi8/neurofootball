import type { AerobicLog, AerobicPlan, AerobicProfile, Scale5, Symptom, Weekday } from '@/aerobic/core/types';
import type { ExerciseId } from '@/strength/core/exercises';
import type { StrengthLog, StrengthPlan } from '@/strength/core/types';

export type { Scale5, Symptom, Weekday };

/** Version of the rules. Saved with every decision, so an old decision can be explained later. */
export const ALGORITHM = '1.1.0';

export const LEVELS = ['new', 'some', 'trained', 'high'] as const;
export type Level = (typeof LEVELS)[number];
export type Region = 'legs' | 'upper';
/** Exercises of one group share the weekly sets. */
export const MUSCLES = ['front', 'rear', 'calf', 'push', 'pull'] as const;
export type Muscle = (typeof MUSCLES)[number];
/** Choices for the length of one training. */
export const TIMES = [30, 45, 60] as const;
export type System = Region | 'cardio';
export type Priority = 'strength' | 'both' | 'aerobic';
export const CYCLES = [4, 8, 12, 24, 52] as const;
export type Cycle = (typeof CYCLES)[number];

export interface PgSettings {
  id: 'me';
  /** First day of the cycle. Weeks of the plan are counted from it. */
  start: string;
  weeks: Cycle;
  days: Weekday[];
  /** Two sessions on one day are allowed. */
  double: boolean;
  priority: Priority;
  bodyMass: number | null;
  /** Under 18: no single maximal attempts and more repetitions in reserve. */
  youth: boolean;
  hrRest: number | null;
  hrMax: number | null;
  hrThreshold: number | null;
  /** Longest training that fits into the day, minutes. Missing or null: no limit. */
  sessionMinutes?: number | null;
  updatedAt: number;
}

export type StrengthGoal = 'strength' | 'muscle' | 'power' | 'maintain';
export interface StrengthResult {
  /** Kilograms on the bar, in one hand or on the belt. */
  load: number;
  reps: number;
  /** Repetitions left in reserve. Null when the person does not know. */
  rir: number | null;
}
export interface StrengthTrack {
  id: string;
  kind: 'strength';
  createdAt: number;
  exerciseId: ExerciseId | null;
  /** Own exercise, when it is not in the library. */
  name: string;
  region: Region;
  /** Own exercise only: the library knows the muscles of the others. */
  muscle?: Muscle;
  /** 'belt' adds the load to body mass. */
  load: 'bar' | 'hand' | 'belt';
  level: Level;
  goal: StrengthGoal;
  perWeek: 1 | 2 | 3;
  /** Smallest possible change of the weight, kg. */
  step: number;
  result: StrengthResult & { sets: number };
  /** Tested one-repetition maximum, kg on the bar. */
  max: number | null;
  /** Wanted maximum for one repetition, kg. It never changes the loads. */
  target?: number | null;
}

export const ACTIVITIES = ['run', 'bike', 'row', 'swim', 'other'] as const;
export type Activity = (typeof ACTIVITIES)[number];
export type AerobicGoal = 'base' | 'power' | 'race' | 'maintain';
/** A best effort: distance in a time, or average power for a time. */
export interface Effort { seconds: number; metres?: number; watts?: number }
export interface AerobicTrack {
  id: string;
  kind: 'aerobic';
  createdAt: number;
  activity: Activity;
  level: Level;
  goal: AerobicGoal;
  perWeek: 1 | 2 | 3 | 4 | 5 | 6;
  /** Best efforts, one is enough. Empty: the plan works by effort and heart rate. */
  efforts: Effort[];
  /** Maximal aerobic speed, km/h. Running only. */
  mas: number | null;
  vo2max: number | null;
  /** Usual week now, minutes. */
  weekMinutes: number;
  /** Longest session of the last 30 days, minutes. */
  longest: number;
  raceMetres: number | null;
  /** Wanted time for the race, seconds. It never changes the paces. */
  target?: number | null;
}
export type Track = StrengthTrack | AerobicTrack;

export type StrengthVariant = 'base' | 'heavy' | 'medium' | 'volume' | 'fast';
export const RUN_TYPES = ['easy', 'long', 'tempo', 'vo2', 'short', 'pace', 'check'] as const;
export type AerobicType = (typeof RUN_TYPES)[number];

export interface StrengthDose {
  variant: StrengthVariant;
  load: number;
  sets: number;
  reps: number;
  range: [number, number];
  rir: number;
  /** Share of the estimated maximum. */
  pct: number;
  rest: number;
  /** Kilograms times repetitions, without body mass. */
  volume: number;
  light: boolean;
  /** Sets were removed to fit into the time of one training. */
  tight?: boolean;
}
export interface AerobicDose {
  type: AerobicType;
  /** Whole session with warm-up and cool-down. */
  minutes: number;
  warm: number;
  cool: number;
  /** Null for continuous work. */
  work: { reps: number; seconds: number; rest: number } | null;
  /** Speed in km/h or watts. Null when there is no result to count from. */
  target: [number, number] | null;
  /** Distance of the whole session, metres. */
  metres: number | null;
  rpe: [number, number];
  hr: [number, number] | null;
  light: boolean;
}

export type Pain = 0 | 1 | 2;
export type SetLog = StrengthResult;
export interface StrengthEntry {
  trackId: string;
  planned: StrengthDose;
  sets: SetLog[];
  pain: Pain;
  /** Bar speed of the fastest repetition, m/s, when the person has a device. */
  velocity?: number;
  decision: Decision;
}
export interface AerobicEntry {
  trackId: string;
  planned: AerobicDose;
  minutes: number;
  metres?: number;
  watts?: number;
  /** Speed of the work intervals, km/h. */
  workSpeed?: number;
  /** Share of the planned work, 0 to 1. */
  done: number;
  hrAvg?: number;
  pain: Pain;
  decision: Decision;
}
export interface PgLog {
  id: string;
  kind: 'strength' | 'aerobic';
  at: number;
  day: string;
  /** Whole session, CR10 scale. */
  rpe: number;
  minutes: number;
  fatigue: Scale5 | null;
  symptoms: Symptom[];
  strength: StrengthEntry[];
  aerobic: AerobicEntry | null;
  algorithm: string;
}

/** Morning marks. Every field may be missing. 1 is bad, 5 is good. */
export interface PgDaily {
  id: string;
  sleep: Scale5 | null;
  energy: Scale5 | null;
  legs: Scale5 | null;
  upper: Scale5 | null;
  hrRest: number | null;
  /** rMSSD, ms. */
  hrv: number | null;
}

/** Everything that changed the plan besides trainings. */
export type PgChange = { id: string; at: number; day: string } & (
  | { type: 'strengthResult'; trackId: string; result: StrengthResult }
  | { type: 'aerobicResult'; trackId: string; effort: Effort }
  /** The goal as it was before a change. Older records are judged by it. */
  | { type: 'edit'; trackId: string; was: Track }
  /** Own numbers for the next session of one track. Valid until that session is logged. */
  | { type: 'manual'; trackId: string; load?: number; sets?: number; reps?: number; minutes?: number }
  | { type: 'move'; from: string; to: string; kind: 'strength' | 'aerobic' }
  | { type: 'missed'; kind: 'strength' | 'aerobic' }
);
/** What the app promised for the next two weeks. A day that passed without a log is a missed one. */
export interface PgAgenda { id: 'me'; days: { day: string; kind: 'strength' | 'aerobic' }[] }

export type Action = 'up' | 'keep' | 'down' | 'moreVolume' | 'deload' | 'retest' | 'pause';
export type Reason =
  | 'reserve' | 'twoClean' | 'firstClean' | 'onTarget' | 'harder' | 'missed' | 'missedTwice' | 'missedMany' | 'smallStep' | 'stall' | 'decline' | 'tired' | 'pain' | 'painStrong'
  | 'symptoms' | 'maintain' | 'light' | 'easier' | 'tooHard' | 'incomplete' | 'volumeFirst' | 'topDose' | 'recent' | 'newResult' | 'slowBar' | 'hrHigh';
export interface Decision {
  action: Action;
  reasons: Reason[];
  /** The main number before and after: kilograms, repetitions, sets, minutes or share of speed. */
  what: 'load' | 'reps' | 'sets' | 'level' | 'speed' | 'none';
  from: number | null;
  to: number | null;
}

/** Signals stay separate. They are listed, never added up. */
export type Flag = 'wellness' | 'performance' | 'effort' | 'hrRest' | 'hrv';

export type SessionNote =
  | 'recovery' | 'match' | 'team' | 'sameDay' | 'otherPlan' | 'dropped' | 'hardLimit' | 'deload' | 'afterBreak' | 'manual' | 'moved' | 'check' | 'taper' | 'time';
export interface PlannedDay {
  /** `strength-3` is the fourth strength session of the plan. */
  key: string;
  day: string;
  /** Day before a shift made for recovery. A manual move refers to it. */
  slot: string;
  week: number;
  kind: 'strength' | 'aerobic';
  /** Only the nearest session of each kind is counted from facts. The rest is a forecast. */
  exact: boolean;
  strength: { trackId: string; dose: StrengthDose }[];
  aerobic: { trackId: string; dose: AerobicDose } | null;
  notes: SessionNote[];
}

export interface Outside {
  calendar: AerobicProfile;
  strPlan: StrengthPlan | null;
  aeroPlan: AerobicPlan | null;
  strLogs: StrengthLog[];
  aeroLogs: AerobicLog[];
}
