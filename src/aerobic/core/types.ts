import type { SourceId } from './sources';

export const TEST_IDS = ['ift', 'yoyo1', 'yoyo2', 'six', 'mas', 'vameval'] as const;
export type TestId = (typeof TEST_IDS)[number];

export const PROTOCOL_IDS = ['long', 'four', 'masref', 'short', 's15', 's3015', 's3030', 'viftref', 'football', 'easy'] as const;
export type ProtocolId = (typeof PROTOCOL_IDS)[number];

/** Sessions of one family share one training dose. */
export type Family = 'long' | 'short' | 'easy';
/** `rpe` means there is no speed test behind the prescription. */
export type Reference = 'mas' | 'vift' | 'rpe';
export type Experience = 'new' | 'some' | 'trained';
export type Goal = 'build' | 'maintain';
export type Weeks = 4 | 6 | 8 | 12;
/** 0 is Sunday, as in Date.getDay(). */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface AerobicProfile {
  id: 'me';
  experience: Experience;
  goal: Goal;
  /** Days free for this program. */
  days: Weekday[];
  teamDays: Weekday[];
  matchWeekday: Weekday | null;
  /** Single dates that differ from the usual match day. */
  matches: Record<string, boolean>;
  minutes: 30 | 45 | 60 | 75;
  /** 0 is a track or a lap, otherwise the shuttle length in metres. */
  shuttle: 0 | 20 | 40;
  /** Measured maximum heart rate. */
  hrMax: number | null;
  dose: Record<Family, number>;
  lastUp: Partial<Record<Family, string>>;
  /** The next intervals are replaced by an easy run. */
  swapNext: boolean;
  /** Set after warning symptoms and cleared by a new health check. */
  hold: boolean;
  updatedAt: number;
}

export interface TestInput {
  /** Speed of the last completed stage, km/h. */
  stage?: number;
  /** Seconds held in the stage that was not completed. */
  extraSec?: number;
  metres?: number;
  seconds?: number;
}
export interface AerobicTest {
  id: string;
  testId: TestId;
  at: number;
  day: string;
  input: TestInput;
  /** Main value: km/h, or metres for the Yo-Yo tests. */
  value: number;
  mas: number | null;
  vift: number | null;
  hrMax: number | null;
}

/** What the tests say about the player now. A missing value is never guessed from another test. */
export interface Fitness {
  mas: number | null;
  masDay: string | null;
  vift: number | null;
  viftDay: string | null;
  hrMax: number | null;
  /** True when heart rate comes from the age formula. */
  hrEstimated: boolean;
}

export interface Dose { sets: number; reps: number; work: number }

export type SessionKind = 'key' | 'easy' | 'test';
export type PlanNote = 'deload' | 'md2' | 'teamDay' | 'base' | 'alternate';
export interface PlannedSession {
  id: string;
  day: string;
  week: number;
  kind: SessionKind;
  protocolId?: ProtocolId;
  testId?: TestId;
  /** Shorter session: recovery week or two days before a match. */
  light: boolean;
  notes: PlanNote[];
}
export type WeekNote = 'deload' | 'noKeyMatch' | 'oneKeyMatch' | 'oneKeyLoad' | 'base' | 'noTestDay' | 'noDays';
export interface AerobicPlan {
  id: string;
  active: boolean;
  createdAt: number;
  start: string;
  weeks: Weeks;
  goal: Goal;
  sessions: PlannedSession[];
  weekNotes: WeekNote[][];
}

export type Scale5 = 1 | 2 | 3 | 4 | 5;
export interface Readiness { sleep: Scale5; fatigue: Scale5; legs: Scale5; mood: Scale5; symptoms: Symptom[] }
export const SYMPTOMS = ['chest', 'dizzy', 'breath', 'palpitations', 'illness', 'pain'] as const;
export type Symptom = (typeof SYMPTOMS)[number];

export type Action = 'up' | 'keep' | 'down' | 'easy' | 'pause';
export type Reason =
  | 'symptoms' | 'veryIncomplete' | 'incomplete' | 'rpeVeryHigh' | 'rpeHigh' | 'wellnessLow' | 'wellnessMid' | 'hrHigh'
  | 'secondDown' | 'light' | 'maintain' | 'easyRpe' | 'twoClean' | 'firstClean' | 'rampLimit' | 'topDose' | 'floorDose';
export interface Decision { action: Action; reasons: Reason[]; family: Family; from: number; to: number }

export interface AerobicLog {
  id: string;
  kind: 'run' | 'team' | 'match';
  at: number;
  day: string;
  minutes: number;
  /** Whole session, CR10 scale. */
  rpe: number;
  load: number;
  plannedId?: string;
  planId?: string;
  protocolId?: ProtocolId;
  reference?: Reference;
  light?: boolean;
  dose?: Dose;
  level?: number;
  doneReps?: number;
  metres?: number;
  rpeLast?: number;
  hrAvg?: number;
  hrPeak?: number;
  fatigue?: Scale5;
  wellbeing?: Scale5;
  recovery?: Scale5;
  symptoms?: Symptom[];
  decision?: Decision;
}

export type Evidence = 'study' | 'review' | 'consensus' | 'manual' | 'own';
export interface Cited { sources: SourceId[]; evidence: Evidence }
