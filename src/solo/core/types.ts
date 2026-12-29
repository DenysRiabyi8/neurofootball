import type { Weekday } from '@/aerobic/core/types';
import { DIRS, type Dir, type Level, LEVELS, type Season } from '@/reactive/core/types';

export { DIRS, LEVELS };
export type { Dir, Level, Season };

export const SCENARIO_IDS = ['pressure-escape', 'tempo-control', 'protect-progress', 'opportunity-window', 'risk-reward', 'transition-play', 'game-flow'] as const;
export type ScenarioId = (typeof SCENARIO_IDS)[number];

/** Every situation the simulator can show. */
export const STATE_IDS = [
  'controlled', 'exploration', 'building', 'high', 'closing', 'escape', 'progression', 'tempo', 'protection', 'risk', 'turnover', 'defence', 'recovery', 'attack', 'reset',
] as const;
export type GameStateId = (typeof STATE_IDS)[number];

export const OBJECTIVES = ['keep', 'progress', 'escape', 'defend', 'recover', 'choose'] as const;
export type TacticalObjective = (typeof OBJECTIVES)[number];
/** 1 calm, 2 normal, 3 quick touches. Never a sprint. */
export type Tempo = 1 | 2 | 3;
export type PressureLevel = 1 | 2 | 3;
export interface PressureProfile { dir: Dir; level: PressureLevel }
/** `closing` is about to shut, `bold` is a narrow way with more to win, `off` is a side the place does not have. */
export type ZoneKind = 'open' | 'closed' | 'closing' | 'window' | 'bold' | 'off';
export interface OpportunityWindow { dir: Dir; ms: number }
/** Score of the own team against the opponent, and whether little time is left. */
export interface RiskContext { score: 'lead' | 'level' | 'trail'; late: boolean }
export const GROUPS = ['space', 'pressure', 'goal', 'tempo', 'match', 'phase'] as const;
export type ChangeGroup = (typeof GROUPS)[number];

/** One situation on the screen. */
export interface GameState {
  id: GameStateId;
  ms: number;
  goal: TacticalObjective;
  tempo: Tempo;
  zones: Record<Dir, ZoneKind>;
  windows: OpportunityWindow[];
  pressure: PressureProfile | null;
  /** False from a simulated loss until the player is back at the ball. */
  ball: boolean;
  /** Side of the short defensive movement. */
  cover: Dir | null;
  match: RiskContext | null;
  /** What differs from the situation before. */
  changed: ChangeGroup[];
}

export const POSITIONS = ['any', 'cb', 'fullback', 'dm', 'cm', 'am', 'winger', 'striker'] as const;
export type PositionId = (typeof POSITIONS)[number];

export const SPACES = ['stationary', 'compact', 'standard', 'extended', 'custom'] as const;
export type SpaceId = (typeof SPACES)[number];
export type Experience = 'new' | 'some' | 'regular';
export interface TrainingSpaceProfile {
  space: SpaceId;
  /** Side of a custom square in metres. */
  metres: number;
  distance: 1 | 2 | 3;
  /** Sides with free ground. At least two. */
  dirs: Dir[];
  readMs: number;
  /** Time of one calm action with the ball in this space. */
  moveMs: number;
  visible: boolean;
}

/** Things that make a simulation harder. One step changes one of them. */
export const PARAMS = ['options', 'pressure', 'changeRate', 'window', 'simultaneous', 'goals', 'transitions', 'technique', 'ballTempo', 'scanning', 'unpredictability', 'duration'] as const;
export type Param = (typeof PARAMS)[number];
export type Tuning = Partial<Record<Param, number>>;
export interface LevelState { level: Level; step: 0 | 1 | 2; /** Relief after a problem. It goes away first. */ ease: Param[] }

export const SITUATIONS = ['pressure', 'space', 'windows', 'tempo', 'risk', 'transition'] as const;
export type Situation = (typeof SITUATIONS)[number];
export type Emphasis = 'mixed' | 'keep' | 'progress' | 'escape';
export interface SimulationSettings {
  roundSec: number;
  rounds: number;
  restSec: number;
  position: PositionId;
  /** Null keeps what the level sets. */
  situations: Situation[] | null;
  pressureRate: number;
  pressureMax: PressureLevel | null;
  windowRate: number;
  windowLength: number;
  dirs: 2 | 4 | null;
  transitionRate: number;
  emphasis: Emphasis;
  /** Id of an action from the shared library, or `weak-foot`. */
  technique: string | null;
  /** Speed of the changes, not of the player. */
  tempo: number;
  unpredictability: number | null;
}

export const PROBLEMS = ['late', 'wrong', 'lost', 'unclear', 'technique', 'fast', 'tired', 'visibility'] as const;
export type Problem = (typeof PROBLEMS)[number];
export type Scale5 = 1 | 2 | 3 | 4 | 5;
export type Share = 0 | 1 | 2 | 3 | 4;
/** The player's own view of a round. Null stands for "I do not know". */
export interface SimulationFeedback {
  decisions: Share | null;
  control: Scale5 | null;
  cognitive: Scale5 | null;
  physical: Scale5 | null;
  problem: Problem | null;
  technique?: Scale5;
  adaptability?: Scale5;
  confidence?: Scale5;
  realism?: Scale5;
  losses?: number;
  wrong?: number;
  missed?: number;
}
/** What the app itself showed. */
export interface Shown { situations: number; pressure: number; windows: number; tempo: number; phases: number; goals: number }
export interface SimulationRound { seed: number; ms: number; shown: Shown; self?: SimulationFeedback }

export interface SimulationItem { scenario: ScenarioId; level: Level; /** The level comes from the profile and may change after the training. */ auto: boolean; settings: SimulationSettings }
export type DecisionAction = 'progress' | 'maintain' | 'repeat' | 'regress' | 'reduce';
export type DecisionReason = 'manual' | 'off' | 'noRating' | 'good' | 'goodOnce' | 'mixed' | 'low' | 'control' | 'tired' | 'mind' | 'top' | 'bottom' | 'easeOff' | 'problem';
export interface ProgressionDecision { action: DecisionAction; reasons: DecisionReason[]; params: Param[]; from: LevelState; to: LevelState; changed: boolean }
export interface SimulationItemResult extends SimulationItem { state: LevelState; rounds: SimulationRound[]; decision: ProgressionDecision }

export const MODES = ['scenario', 'match', 'position', 'free', 'high-pressure', 'technical', 'activation', 'custom'] as const;
export type ModeId = (typeof MODES)[number];
export interface SimulationSession {
  id: string;
  at: number;
  day: string;
  /** Rules of the engine at that time. */
  version: number;
  mode: ModeId;
  space: SpaceId;
  ms: number;
  items: SimulationItemResult[];
  xp: number;
  programId?: string;
  planId?: string;
  plannedId?: string;
}

export interface AdaptRules { auto: boolean; /** Good trainings in a row before a step up. */ good: 1 | 2 | 3; /** Between rounds the next one gets easier after a named problem. */ inside: boolean }
export interface SoloProfile {
  id: 'me';
  space: TrainingSpaceProfile;
  position: PositionId;
  experience: Experience;
  season: Season;
  levels: Record<ScenarioId, LevelState>;
  settings: Partial<Record<ScenarioId, SimulationSettings>>;
  rules: AdaptRules;
  cues: boolean;
  /** Zero until the space is saved for the first time. */
  updatedAt: number;
}

export interface SoloFootballProgram { id: string; name: string; createdAt: number; items: SimulationItem[]; betweenSec: number }

export interface SoloFootballAssessment { version: number; level: Level; roundSec: number; familiarSec: number }
export interface SoloFootballAssessmentResult {
  id: string;
  at: number;
  day: string;
  version: number;
  space: SpaceId;
  moveMs: number;
  position: PositionId;
  blocks: { scenario: ScenarioId; round: SimulationRound }[];
  levels: Record<ScenarioId, Level>;
}

export type CycleWeeks = 4 | 6 | 8;
export type Minutes = 5 | 10 | 15 | 20 | 30;
export type CycleKind = 'test' | 'learn' | 'build' | 'light';
export type CycleNote = 'matchNear' | 'afterMatch' | 'hardDay' | 'reactive' | 'team' | 'lightWeek';
export interface CycleSession { id: string; day: string; week: number; kind: CycleKind; scenarios: ScenarioId[]; notes: CycleNote[] }
export interface SoloCycle {
  id: string;
  active: boolean;
  createdAt: number;
  start: string;
  weeks: CycleWeeks;
  perWeek: 2 | 3 | 4;
  minutes: Minutes;
  days: Weekday[];
  sessions: CycleSession[];
}
export type EvidenceLabel = 'evidence' | 'theory' | 'design';
