import { POSITION } from './positions';
import { STATES } from './states';
import { type GameStateId, type Level, type LevelState, type Param, PARAMS, type PressureLevel, type ScenarioId, type SimulationSettings, STATE_IDS, type Tempo, type TrainingSpaceProfile, type Tuning } from './types';

/** Grows when the rules of the engine change, so old results are not compared with new ones. */
export const ENGINE_VERSION = 1;

interface LevelSpec {
  states: Partial<Record<GameStateId, number>>;
  dirs: 2 | 4;
  pressure: 0 | PressureLevel;
  /** Pressure keeps one side for the whole round. */
  oneSide?: boolean;
  tempos: Tempo[];
  options: 1 | 2 | 3;
  windows: 1 | 2;
  windowLength: number;
  match: 'none' | 'fixed' | 'moving';
  showGoal: boolean;
  showTempo: boolean;
}
/** Everything the engine needs for one round. */
export interface SimulationRules extends LevelSpec {
  scenario: ScenarioId;
  level: Level;
  position: SimulationSettings['position'];
  weights: Partial<Record<GameStateId, number>>;
  hold: [number, number];
  decideMs: number;
  /** How many kinds of information may change together. */
  limit: number;
  unpredictability: number;
  /** After this time the picture hides and has to be remembered. */
  flashMs: number | null;
  technique: string | null;
  roundSec: number;
}

const spec = (states: GameStateId[] | Partial<Record<GameStateId, number>>, x: Partial<Omit<LevelSpec, 'states'>> = {}): LevelSpec => ({
  states: Array.isArray(states) ? Object.fromEntries(states.map((s) => [s, 1])) : states,
  dirs: 4, pressure: 2, tempos: [1, 2], options: 3, windows: 1, windowLength: 1, match: 'none', showGoal: true, showTempo: true, ...x,
});

export const LEVEL_SPECS: Record<ScenarioId, [LevelSpec, LevelSpec, LevelSpec, LevelSpec, LevelSpec]> = {
  'pressure-escape': [
    spec(['controlled', 'building', 'escape'], { pressure: 1, oneSide: true, windowLength: 1.3 }),
    spec(['controlled', 'building', 'escape', 'exploration'], { pressure: 2 }),
    spec(['controlled', 'building', 'high', 'escape', 'exploration'], { pressure: 3 }),
    spec(['controlled', 'building', 'high', 'closing', 'escape', 'protection'], { pressure: 3, options: 2 }),
    spec({ controlled: 0.6, building: 1.4, high: 1.4, closing: 1.2, escape: 1, protection: 1, progression: 0.8, exploration: 0.6, tempo: 0.6 }, { pressure: 3, options: 2, tempos: [1, 2, 3] }),
  ],
  'tempo-control': [
    spec({ controlled: 1, tempo: 2 }, { pressure: 0, tempos: [1, 2] }),
    spec({ controlled: 0.6, tempo: 3 }, { pressure: 0, tempos: [1, 2, 3] }),
    spec({ controlled: 0.6, tempo: 2.5, exploration: 1 }, { pressure: 0, tempos: [1, 2, 3] }),
    spec({ controlled: 0.6, exploration: 1.4, building: 1.4, escape: 1, progression: 1 }, { pressure: 2, tempos: [1, 2, 3], showTempo: false }),
    spec({ controlled: 0.6, exploration: 1, building: 1.2, closing: 1, escape: 1, progression: 1.2, risk: 0.8, high: 0.6 }, { pressure: 3, tempos: [1, 2, 3], showTempo: false, match: 'moving' }),
  ],
  'protect-progress': [
    spec(['controlled', 'progression'], { dirs: 2, pressure: 0, windowLength: 1.3 }),
    spec(['controlled', 'progression', 'building', 'exploration', 'protection'], { pressure: 2, windowLength: 1.1 }),
    spec({ controlled: 0.8, progression: 1.6, building: 1, exploration: 1, protection: 1.2, closing: 0.8, escape: 0.6 }, { pressure: 2 }),
    spec({ controlled: 0.6, progression: 1.4, building: 1.2, protection: 1.6, high: 1, closing: 1, escape: 0.8 }, { pressure: 3, windowLength: 0.9, options: 2 }),
    spec({ controlled: 0.5, progression: 1.4, building: 1, protection: 1.4, high: 1, closing: 1, escape: 1, exploration: 0.8, risk: 0.8 }, { pressure: 3, windowLength: 0.9, windows: 2, options: 2 }),
  ],
  'opportunity-window': [
    spec(['controlled', 'progression'], { pressure: 0, windowLength: 1.4 }),
    spec({ controlled: 1, exploration: 1.4, progression: 1.6 }, { pressure: 1, windowLength: 1.15 }),
    spec({ controlled: 0.8, exploration: 1.2, progression: 1.6, building: 1 }, { pressure: 2, windowLength: 0.9 }),
    spec({ controlled: 0.6, exploration: 1, progression: 1.8, building: 1, risk: 1.2, escape: 0.8 }, { pressure: 2, windowLength: 0.9, windows: 2 }),
    spec({ controlled: 0.5, exploration: 1, progression: 1.8, building: 1, closing: 1, risk: 1, escape: 1, tempo: 0.6 }, { pressure: 3, windowLength: 0.85, windows: 2, showGoal: false, tempos: [1, 2, 3] }),
  ],
  'risk-reward': [
    spec({ controlled: 0.7, risk: 1.6, exploration: 0.7 }, { pressure: 0, options: 1, match: 'fixed' }),
    spec({ controlled: 0.7, risk: 1.8, exploration: 0.7 }, { pressure: 0, options: 2, match: 'fixed' }),
    spec({ controlled: 0.6, risk: 1.8, building: 1.2, exploration: 0.8, escape: 0.8 }, { pressure: 2, options: 2, match: 'fixed' }),
    spec({ controlled: 0.6, risk: 2, building: 1, progression: 0.8, exploration: 0.8, escape: 0.8 }, { pressure: 2, options: 2, match: 'moving' }),
    spec({ controlled: 0.5, risk: 2, building: 1, progression: 1, protection: 0.9, escape: 0.8, closing: 0.7 }, { pressure: 3, options: 2, match: 'moving', showGoal: false }),
  ],
  'transition-play': [
    spec({ controlled: 1, exploration: 0.5, turnover: 2.5, recovery: 1 }, { pressure: 0 }),
    spec({ controlled: 0.8, exploration: 1, turnover: 2, defence: 1, recovery: 1, attack: 1 }, { pressure: 0 }),
    spec({ controlled: 0.7, exploration: 0.8, building: 1, turnover: 1.8, defence: 1, recovery: 1, attack: 1.4, progression: 0.8 }, { pressure: 2 }),
    spec({ controlled: 0.6, exploration: 0.8, building: 1, closing: 0.9, escape: 0.8, tempo: 0.8, turnover: 1.8, defence: 1, recovery: 1, attack: 1.4 }, { pressure: 2, tempos: [1, 2, 3] }),
    spec({ controlled: 0.5, exploration: 0.8, building: 1, high: 0.8, closing: 0.8, escape: 1, tempo: 0.7, progression: 1, protection: 0.7, turnover: 1.8, defence: 1, recovery: 1, attack: 1.4 }, { pressure: 3, tempos: [1, 2, 3], options: 2 }),
  ],
  'game-flow': [
    spec(['controlled', 'exploration', 'building'], { pressure: 1 }),
    spec({ controlled: 0.9, exploration: 1, building: 1.1, closing: 1, escape: 1, tempo: 1 }, { pressure: 2 }),
    spec({ controlled: 0.7, exploration: 0.9, building: 1, high: 0.7, closing: 0.9, escape: 1, tempo: 0.9, progression: 1.2, protection: 1, risk: 0.8 }, { pressure: 3, tempos: [1, 2, 3], match: 'fixed' }),
    spec({ controlled: 0.6, exploration: 0.8, building: 1, high: 0.8, closing: 0.9, escape: 1, tempo: 0.8, progression: 1.1, protection: 0.9, risk: 0.6, turnover: 1.2, defence: 1, recovery: 1, attack: 1.2 }, { pressure: 3, tempos: [1, 2, 3], options: 2 }),
    spec(Object.fromEntries(STATE_IDS.filter((s) => s !== 'reset').map((s) => [s, s === 'controlled' ? 0.5 : 1])), { pressure: 3, tempos: [1, 2, 3], options: 2, windows: 2, match: 'moving', showGoal: false }),
  ],
};
const HOLD: [number, number][] = [[1.7, 2.3], [1.5, 2.1], [1.3, 2], [1.15, 1.9], [1.05, 1.8]];
const DECIDE = [1200, 1000, 850, 700, 600];
const LIMIT = [2, 2, 3, 3, 4];
const RANDOM = [0.1, 0.35, 0.55, 0.7, 0.85];

/** What gets harder first in every scenario. The third step is a new level. */
export const GROWTH: Record<ScenarioId, [Param, Param]> = {
  'pressure-escape': ['changeRate', 'pressure'],
  'tempo-control': ['unpredictability', 'ballTempo'],
  'protect-progress': ['window', 'options'],
  'opportunity-window': ['window', 'scanning'],
  'risk-reward': ['goals', 'simultaneous'],
  'transition-play': ['transitions', 'duration'],
  'game-flow': ['unpredictability', 'technique'],
};
export function tuningOf(scenario: ScenarioId, s: LevelState): Tuning {
  const t: Tuning = {};
  for (const p of GROWTH[scenario].slice(0, s.step)) t[p] = (t[p] ?? 0) + 1;
  for (const p of s.ease) t[p] = (t[p] ?? 0) - 1;
  return t;
}

const clamp = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x));

/** Level, own steps and settings of the player come together here. */
export function resolveRules(scenario: ScenarioId, state: LevelState, s: SimulationSettings, extra: Param[] = []): SimulationRules {
  const base = LEVEL_SPECS[scenario][state.level - 1]!;
  const tuning = tuningOf(scenario, { ...state, ease: [...state.ease, ...extra] });
  const t = (p: Param) => clamp(tuning[p] ?? 0, -2, 2);
  const i = state.level - 1;
  const own = s.situations;
  const weights: SimulationRules['weights'] = {};
  for (const id of STATE_IDS) {
    const { group, goal } = STATES[id];
    let w = base.states[id] ?? (own && group && own.includes(group) ? 1 : 0);
    if (own && group && !own.includes(group)) w = 0;
    if (group === 'pressure' || group === 'space') w *= s.pressureRate * (1 + 0.25 * t('pressure'));
    if (group === 'windows') w *= s.windowRate;
    if (id === 'turnover') w *= s.transitionRate * (1 + 0.35 * t('transitions'));
    if (id === 'risk' || id === 'tempo') w *= 1 + 0.2 * t(id === 'risk' ? 'goals' : 'ballTempo');
    if (s.emphasis !== 'mixed' && goal === s.emphasis) w *= 1.7;
    if (id === 'tempo' && !base.showTempo) w = 0;
    if (w > 0) weights[id] = w * (POSITION[s.position].states[id] ?? 1);
  }
  const has = (id: GameStateId) => (weights[id] ?? 0) > 0;
  // Pressure of level two needs its situations, and a side to come from
  const pressing = STATE_IDS.some((id) => STATES[id].pressure[1] > 1 && has(id));
  const top = own?.includes('pressure') && base.pressure === 0 ? 2 : base.pressure;
  const pressure = clamp(Math.min(s.pressureMax ?? 3, top + Math.min(0, t('pressure'))), pressing ? 1 : 0, 3) as 0 | PressureLevel;
  const tempos = (own?.includes('tempo') && base.tempos.length < 3 ? [1, 2, 3] : base.tempos).filter((x) => x < 3 || t('ballTempo') >= 0) as Tempo[];
  const rate = (1 - 0.1 * t('changeRate')) / s.tempo;
  const random = clamp((s.unpredictability ?? RANDOM[i]!) + 0.12 * t('unpredictability'), 0, 1);
  return {
    ...base, scenario, level: state.level, position: s.position, weights, pressure, tempos,
    dirs: s.dirs ?? base.dirs,
    options: clamp(base.options + t('options'), 1, 3) as 1 | 2 | 3,
    windowLength: clamp(base.windowLength * s.windowLength * (1 - 0.12 * t('window')), 0.6, 2),
    match: base.match === 'none' && own?.includes('risk') ? 'fixed' : base.match,
    showGoal: base.showGoal || t('goals') < 0,
    hold: [HOLD[i]![0] * rate, HOLD[i]![1] * rate],
    decideMs: DECIDE[i]!, limit: clamp(LIMIT[i]! + t('simultaneous'), 2, 4), unpredictability: random,
    flashMs: t('scanning') > 0 && state.level >= 2 ? 3000 : null,
    technique: s.technique ?? (t('technique') > 0 ? 'weak-foot' : null),
    roundSec: clamp(s.roundSec + 10 * t('duration'), 20, 180),
  };
}
/** The time without which a situation cannot be read and finished with a calm action. */
export const SETTLE_MS = 500;
export const needMs = (r: Pick<SimulationRules, 'decideMs'>, s: Pick<TrainingSpaceProfile, 'readMs' | 'moveMs'>) => s.readMs + r.decideMs + s.moveMs + SETTLE_MS;
export const isParam = (x: unknown): x is Param => (PARAMS as readonly unknown[]).includes(x);
