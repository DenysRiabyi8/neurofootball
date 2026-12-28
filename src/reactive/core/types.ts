import type { Level, Shape, SignalColor } from '@/types';
import type { Weekday } from '@/aerobic/core/types';
import type { SourceId } from './sources';

export type { Level } from '@/types';
export const LEVELS: Level[] = [1, 2, 3, 4, 5];

export const REACTIVE_IDS = ['dynamic-space', 'decision-override', 'priority-reaction', 'late-decision', 'rule-shift', 'fake-signal', 'chaos-football'] as const;
export type ReactiveExerciseId = (typeof REACTIVE_IDS)[number];
/** `screen` is answered by touch and measured, `ball` is done with the ball and rated by the player. */
export type ReactiveMode = 'screen' | 'ball';

export const DIRS = ['left', 'right', 'forward', 'back'] as const;
export type Dir = (typeof DIRS)[number];
export type Foot = 'left' | 'right';

/**
 * One possible decision: a direction, `stop`, `keep`, `go`, `foot:left`, `act:<id>`,
 * or a direction with an action, as in `left+act:sole-roll`.
 */
export type Answer = string;

export type ReactiveConstraint = { kind: 'foot'; foot: Foot } | { kind: 'avoid'; dir: Dir };
export type RuleId = 'A' | 'B' | 'C';
/** What one signal means while the rule is active. */
export interface ReactiveRule { id: RuleId; rows: { signal: SignalColor; answer: Answer }[] }

export type ZoneState = 'open' | 'closed' | 'trap';
export interface Zone { dir: Dir; state: ZoneState; mark?: Shape }
export type Focus = 'arrow' | 'digit' | 'shape';
export type ArrowStyle = 'solid' | 'outline' | 'dashed' | 'striped';
export interface Badge { color: SignalColor; shape: Shape }

/** Everything that is on the screen at one moment. */
export interface ReactiveStimulus {
  zones?: Zone[];
  arrow?: { dir: Dir; style: ArrowStyle };
  /** Arrows on both sides of the main one that have to be ignored. */
  flank?: Dir;
  digit?: number;
  shape?: Shape;
  action?: string;
  word?: 'stop' | 'keep' | 'cancel';
  signal?: SignalColor;
  badge?: Badge;
  dot?: boolean;
  /** Context that stays visible: what counts right now. */
  rule?: RuleId;
  mark?: Shape;
  focus?: Focus[];
  criterion?: Badge;
  constraint?: ReactiveConstraint;
}

export type ChangeKind = 'zones' | 'command' | 'cancel';
export interface ScenarioState {
  /** Milliseconds after the first signal. */
  at: number;
  scene: ReactiveStimulus;
  /** Any of these is right. Empty when the right thing is to do nothing. */
  valid: Answer[];
  change?: ChangeKind;
}
export type ScenarioKind = 'go' | 'nogo' | 'change' | 'stop';

export interface ReactiveScenario {
  n: number;
  exercise: ReactiveExerciseId | AssessmentBlockId;
  level: Level;
  kind: ScenarioKind;
  /** Free dribbling or an empty screen before the signal. */
  foreperiodMs: number;
  /** The first state is the signal, the others are planned changes. */
  states: ScenarioState[];
  options: Answer[];
  /** Time for the decision after the last state. */
  windowMs: number;
  /** The signal hides after this time. Null keeps it until the end. */
  exposureMs: number | null;
  /** The rule, priority or criterion differs from the previous task. */
  switched: boolean;
  /** Signals on the screen disagree. Null when they cannot be compared. */
  conflict: boolean | null;
  /** The new rule is shown on its own first. */
  announce?: { rule?: ReactiveRule; focus?: Focus[]; criterion?: Badge; mark?: Shape; ms: number };
  /** Time before the end of the run-up is visible as a bar. */
  gate: boolean;
}

/** Twelve things that make a task harder. Progression moves one of them at a time. */
export interface ReactiveDifficultyProfile {
  options: number;
  elements: number;
  /** Seconds between signals in the ball mode, before the safety limit. */
  interval: [number, number];
  exposureMs: number | null;
  change: number;
  /** Tasks between changes of the rule or priority. */
  ruleEvery: [number, number] | null;
  fake: number;
  tasks: number;
  actionLevel: 1 | 2 | 3;
  directions: 2 | 4;
  /** Largest number of changes inside one task. */
  sequence: number;
  pace: Pace;
  /** Time for a touch answer. */
  windowMs: number;
  ruleSets: 2 | 3;
}
export type Pace = 1 | 2 | 3;

export interface ReactiveExerciseLevel { level: Level; profile: ReactiveDifficultyProfile }
export type Ability = 'decision' | 'flexibility' | 'attention' | 'inhibition' | 'space' | 'dual';
export type EvidenceLabel = 'evidence' | 'theory' | 'design';
export interface ReactiveExercise {
  id: ReactiveExerciseId;
  abilities: Ability[];
  levels: ReactiveExerciseLevel[];
  sources: SourceId[];
}

export interface ReactiveExerciseSettings {
  mode: ReactiveMode;
  roundSec: number;
  rounds: number;
  restSec: number;
  /** Null takes the value of the level. */
  directions: 2 | 4 | null;
  tempo: number;
  change: number | null;
  fake: number | null;
  ruleSets: 2 | 3 | null;
  /** Empty uses the actions that fit the level. */
  actions: string[];
  foot: Foot | 'both';
}

export type ActionKind = 'touch' | 'turn' | 'cut' | 'feint' | 'stop' | 'run' | 'dribble' | 'shield';
export interface ReactiveAction {
  id: string;
  kind: ActionKind;
  level: 1 | 2 | 3;
  /** Side of a square, metres. */
  space: number;
  ms: number;
  /** Can be done on the way in a given direction. */
  combo: boolean;
}
export interface OwnAction { id: string; name: string; level: 1 | 2 | 3; ms: number; combo: boolean; note: string; signal: SignalColor | null }

export interface Calibration {
  distance: 1 | 2 | 3;
  space: 3 | 5 | 8;
  /** From the signal to the start of the movement, by the player's own estimate. */
  readMs: number;
  /** A comfortable simple action. */
  moveMs: number;
  pace: Pace;
  /** The signals were readable from the training place. */
  visible: boolean;
}

export interface TrialRecord {
  kind: ScenarioKind;
  correct: boolean;
  /** Only for a right answer. */
  rt: number | null;
  missed: boolean;
  /** Answered when nothing had to be done. */
  commission: boolean;
  /** Kept the old decision after a change. */
  changeError: boolean;
  /** Answered before the change or cancel came. */
  before: boolean;
  switched: boolean;
  conflict: boolean | null;
}

export type Share = 0 | 1 | 2 | 3 | 4;
/** Filled in by the player. It never mixes with measured values. */
export interface ReactiveSelfAssessment {
  /** From "almost none" to "almost all" of the decisions. */
  decisions: Share;
  losses: number;
  wrong?: number;
  technique: 1 | 2 | 3 | 4 | 5;
  cognitive?: number;
  physical?: number;
}
export interface ScreenMetrics {
  trials: number;
  correct: number;
  incorrect: number;
  missed: number;
  accuracy: number;
  rtMedian: number | null;
  rtMean: number | null;
  rtSd: number | null;
  go: number;
  omissions: number;
  nogo: number;
  commissions: number;
  changes: number;
  changeErrors: number;
  stops: number;
  stopErrors: number;
  switches: number;
  switchErrors: number;
  switchCost: number | null;
  interferenceCost: number | null;
}
/** What the app generated. It says nothing about how the player did. */
export interface TaskCounts { tasks: number; changes: number; rules: number; fakes: number; cancels: number }
export interface ReactiveRoundResult { seed: number; ms: number; counts: TaskCounts; metrics: ScreenMetrics | null; self?: ReactiveSelfAssessment }

export interface LevelState { level: Level; step: 0 | 1 | 2 }
export type ProgressionAction = 'progress' | 'maintain' | 'repeat' | 'regress' | 'recovery';
export type ProgressionReason =
  | 'tired' | 'twoHard' | 'lowAccuracy' | 'midAccuracy' | 'okAccuracy' | 'highOnce' | 'highStable' | 'fasterButWorse' | 'fewTasks'
  | 'losses' | 'technique' | 'decisions' | 'controlOnce' | 'controlStable' | 'hard' | 'noSelf' | 'top' | 'bottom' | 'manual' | 'skipped';
export type StepChange = 'tempo' | 'changes' | 'level' | null;
export interface ReactiveProgressionDecision { action: ProgressionAction; reasons: ProgressionReason[]; from: LevelState; to: LevelState; changed: StepChange }

export interface ReactiveItemResult {
  exercise: ReactiveExerciseId;
  level: Level;
  step: 0 | 1 | 2;
  auto: boolean;
  settings: ReactiveExerciseSettings;
  profile: ReactiveDifficultyProfile;
  rounds: ReactiveRoundResult[];
  metrics: ScreenMetrics | null;
  decision: ReactiveProgressionDecision;
}
export type SessionSource = 'exercise' | 'program' | 'custom' | 'personal' | 'cycle';
export interface ReactiveTrainingSession {
  id: string;
  at: number;
  day: string;
  mode: ReactiveMode;
  source: SessionSource;
  programId?: string;
  planId?: string;
  plannedId?: string;
  ms: number;
  items: ReactiveItemResult[];
  /** 0 to 10, by the player. */
  cognitive: number | null;
  physical: number | null;
  xp: number;
}

export interface ProgramItem { exercise: ReactiveExerciseId; level: Level; auto: boolean; settings: ReactiveExerciseSettings }
export interface ReactiveTrainingProgram { id: string; name: string; createdAt: number; items: ProgramItem[]; restBetweenSec: number }

export const ASSESSMENT_BLOCKS = ['simple', 'choice', 'gonogo', 'switching', 'interference', 'override'] as const;
export type AssessmentBlockId = (typeof ASSESSMENT_BLOCKS)[number];
export interface ReactiveAssessment { id: AssessmentBlockId; practice: number; trials: number }
export interface ReactiveAssessmentResult {
  id: string;
  at: number;
  day: string;
  /** Results are compared only inside one version of the protocol. */
  version: number;
  part: ReactiveMode;
  screen?: Record<AssessmentBlockId, ScreenMetrics>;
  ball?: { exercise: ReactiveExerciseId; self: ReactiveSelfAssessment }[];
  levels: Record<ReactiveExerciseId, Level>;
}

export type Season = 'off' | 'pre' | 'in';
export interface ReactiveProfile {
  id: 'me';
  calibration: Calibration;
  season: Season;
  levels: Record<ReactiveMode, Record<ReactiveExerciseId, LevelState>>;
  settings: Partial<Record<ReactiveExerciseId, ReactiveExerciseSettings>>;
  ownActions: OwnAction[];
  /** Zero until the calibration is saved. */
  updatedAt: number;
}

export type CycleWeeks = 4 | 6 | 8;
export type CycleKind = 'test' | 'learn' | 'build' | 'light';
export type CycleNote = 'match' | 'matchNear' | 'afterMatch' | 'hardDay' | 'lightWeek' | 'team';
export interface CycleSession { id: string; day: string; week: number; kind: CycleKind; mode: ReactiveMode; goal: ReactiveGoal; notes: CycleNote[] }
export type CycleWeekNote = 'start' | 'build' | 'light' | 'retest' | 'fewDays';
export interface ReactiveCycle {
  id: string;
  active: boolean;
  createdAt: number;
  start: string;
  weeks: CycleWeeks;
  minutes: SessionMinutes;
  perWeek: 2 | 3 | 4;
  days: Weekday[];
  sessions: CycleSession[];
  weekNotes: CycleWeekNote[][];
}

export const GOALS = ['reaction', 'speed', 'flexibility', 'ball', 'attention', 'inhibition', 'adaptation', 'complex'] as const;
export type ReactiveGoal = (typeof GOALS)[number];
export type SessionMinutes = 5 | 10 | 15 | 20;

export interface ReactivePersonalBest { exercise: ReactiveExerciseId; level: Level; accuracy: number; rtMedian: number | null; sessionId: string; day: string }
