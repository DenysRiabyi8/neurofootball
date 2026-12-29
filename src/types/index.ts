export type Lang = 'uk' | 'en';
export type ThemePref = 'light' | 'dark' | 'system';
export type Level = 1 | 2 | 3 | 4 | 5;
export const LEVELS: readonly Level[] = [1, 2, 3, 4, 5];

export type ModuleId = 'scanning' | 'dual-task' | 'object-tracking' | 'reaction';

export const EXERCISE_IDS = [
  'scan-numbers', 'scan-colors', 'scan-direction', 'scan-memory',
  'ball-math', 'ball-memory', 'ball-decision', 'rule-switching',
  'multiple-object-tracking', 'football-tracking', 'peripheral-vision',
  'reaction-touch', 'go-no-go', 'choice-reaction', 'audio-visual-reaction',
] as const;
export type ExerciseId = (typeof EXERCISE_IDS)[number];

export type Ability =
  | 'scanning' | 'spatial' | 'decision' | 'reaction' | 'memory' | 'divided'
  | 'peripheral' | 'tracking' | 'flexibility' | 'inhibition' | 'dual';

export type Equipment = 'phone' | 'ball' | 'cones';
export type Placement = 'behind' | 'front' | 'cones' | 'hand';

/** `time` exercises run for N seconds per round, `attempts` ones for N tasks per round. */
export type AmountKind = 'time' | 'attempts';
/** Touch: answers on screen. Ball: the player answers with an action and checks himself afterwards. */
export type PlayMode = 'touch' | 'ball';

export interface Exercise {
  id: ExerciseId;
  module: ModuleId;
  abilities: Ability[];
  equipment: Equipment[];
  placement: Placement;
  amountKind: AmountKind;
  amounts: number[];
  defaultAmount: number;
  modes: PlayMode[];
  /** Exercises whose reaction time is measured by the app in touch mode. */
  measuresReaction: boolean;
  /** Uses names of technical actions the player can edit. */
  usesActions: boolean;
  /** Can show the action name next to the signal. */
  hasHint: boolean;
  needsSound: boolean;
}

export interface ExerciseLevel<C = unknown> { level: Level; config: C }

export interface ExerciseSettings {
  level: Level;
  amount: number;
  rounds: number;
  restSec: number;
  /** Tempo multiplier: above 1 means shorter pauses and exposure. */
  speed: number;
  mode: PlayMode;
  hint: boolean;
}

export type TrialKind = 'correct' | 'wrong' | 'missed' | 'commission' | 'omission' | 'rejected' | 'falseTap';
export interface TrialResult {
  kind: TrialKind;
  /** Reaction time in ms, only when the app measured it. */
  rt?: number;
  /** Partial credit for multi-part answers, e.g. 3 of 4 targets. */
  score: number;
  max: number;
}

export type ScoreSource = 'measured' | 'self' | 'none';

export interface RoundResult {
  trials: TrialResult[];
  signals: number;
  source: ScoreSource;
  durationMs: number;
}

export interface ResultSummary {
  tasks: number;
  correct: number;
  errors: number;
  missed: number;
  /** null when the round was not scored. */
  accuracy: number | null;
  rtMean?: number;
  rtMedian?: number;
  rtBest?: number;
  commissions: number;
  omissions: number;
  falseTaps: number;
}

export interface ExerciseResult extends ResultSummary {
  id: string;
  sessionId: string;
  exerciseId: ExerciseId;
  level: Level;
  settings: ExerciseSettings;
  source: ScoreSource;
  roundAccuracies: number[];
  durationMs: number;
  /** Object speed multiplier at the end of a tracking exercise. */
  trackingSpeed?: number;
  xp: number;
  finishedAt: number;
}

export interface TrainingSession {
  id: string;
  startedAt: number;
  finishedAt: number;
  programId?: string;
  resultIds: string[];
}

export interface ProgramItem { exerciseId: ExerciseId; settings: ExerciseSettings }
export interface TrainingProgram {
  id: string;
  name: string;
  builtIn: boolean;
  restBetweenSec: number;
  items: ProgramItem[];
  createdAt: number;
}

export type AchievementId =
  | 'first-training' | 'scanning-master' | 'quick-thinker' | 'perfect-round' | 'focus-master'
  | 'streak-3' | 'streak-7' | 'streak-30' | 'sessions-10' | 'sessions-50' | 'sessions-100' | 'all-exercises' | 'level-five'
  | 'rfi-first' | 'rfi-dynamic' | 'rfi-space' | 'rfi-switcher' | 'rfi-focus' | 'rfi-rules' | 'rfi-chaos' | 'rfi-consistency'
  | 'sfs-press' | 'sfs-tempo' | 'sfs-possession' | 'sfs-opportunity' | 'sfs-tactical' | 'sfs-transition' | 'sfs-flow' | 'sfs-complete';
export interface Achievement { id: AchievementId; unlockedAt: number }

export interface PersonalBest {
  exerciseId: ExerciseId;
  level: Level;
  accuracy: number;
  rtMedian?: number;
  resultId: string;
  achievedAt: number;
}

export type ChallengeKind = 'accuracy' | 'complete' | 'program' | 'reactive' | 'solo';
export interface DailyChallenge {
  date: string;
  kind: ChallengeKind;
  exerciseId?: ExerciseId;
  target?: number;
  completedAt?: number;
  xp: number;
}

export type Position = 'goalkeeper' | 'defender' | 'midfielder' | 'forward' | 'none';
export type SkillLevel = 'beginner' | 'amateur' | 'academy' | 'pro';
export interface UserProfile { id: 'me'; name: string; age: number | null; position: Position; skill: SkillLevel; createdAt: number }

export type SignalColor = 'green' | 'red' | 'blue' | 'yellow' | 'violet' | 'orange';
export type Shape = 'circle' | 'square' | 'triangle' | 'diamond' | 'star' | 'cross';

export interface CustomAction { id: string; label: string }
export interface UserPreferences {
  id: 'me';
  lang: Lang;
  theme: ThemePref;
  volume: number;
  sounds: boolean;
  speech: boolean;
  /** Sound also with the ringer switch of an iPhone on silent. */
  overMute: boolean;
  sessionMinutes: 5 | 10 | 15 | 20;
  colorActions: Record<SignalColor, string>;
  customActions: CustomAction[];
  enabledActions: string[];
  trackingSpeed: number;
}
