import { defaultSettings } from './defaults';
import type { Level, LevelState, Minutes, ModeId, PositionId, ScenarioId, SimulationItem, SimulationSettings, SoloFootballProgram, SoloProfile } from './types';

export const MINUTES: Minutes[] = [5, 10, 15, 20, 30];
export const READY_IDS = ['complete', 'press-resistance', 'midfielder', 'winger', 'attacking', 'possession', 'transition', 'adaptability', 'high-pressure', 'activation', 'low-load'] as const;
export type ReadyId = (typeof READY_IDS)[number];
interface Ready { minutes: Minutes; scenarios: ScenarioId[]; position?: PositionId; settings?: Partial<SimulationSettings>; light?: boolean; mode?: ModeId }

export const READY: Record<ReadyId, Ready> = {
  complete: { minutes: 20, scenarios: ['pressure-escape', 'tempo-control', 'opportunity-window', 'transition-play', 'game-flow'] },
  'press-resistance': { minutes: 15, scenarios: ['pressure-escape', 'protect-progress', 'game-flow'], settings: { pressureRate: 1.4 } },
  midfielder: { minutes: 20, scenarios: ['pressure-escape', 'tempo-control', 'protect-progress', 'game-flow'], position: 'cm' },
  winger: { minutes: 15, scenarios: ['opportunity-window', 'pressure-escape', 'transition-play'], position: 'winger' },
  attacking: { minutes: 15, scenarios: ['opportunity-window', 'risk-reward', 'game-flow'], position: 'am', settings: { windowRate: 1.4 } },
  possession: { minutes: 15, scenarios: ['tempo-control', 'protect-progress', 'risk-reward'], settings: { emphasis: 'keep' } },
  transition: { minutes: 15, scenarios: ['transition-play', 'opportunity-window', 'game-flow'], settings: { transitionRate: 1.4 } },
  adaptability: { minutes: 20, scenarios: ['risk-reward', 'opportunity-window', 'transition-play', 'game-flow'], settings: { unpredictability: 0.9 } },
  'high-pressure': { minutes: 10, scenarios: ['pressure-escape', 'game-flow'], settings: { pressureRate: 1.8 }, mode: 'high-pressure' },
  activation: { minutes: 5, scenarios: ['tempo-control', 'pressure-escape'], light: true, mode: 'activation' },
  'low-load': { minutes: 10, scenarios: ['tempo-control', 'protect-progress'], light: true, mode: 'technical' },
};

/** Self-rating between the rounds takes time too. */
export const RATE_SEC = 20;
export const BETWEEN_SEC = 45;
const COUNT: Record<Minutes, number> = { 5: 2, 10: 3, 15: 4, 20: 5, 30: 7 };
const LIGHT: Partial<SimulationSettings> = { tempo: 0.85, pressureRate: 0.6, transitionRate: 0.5 };

export interface BuildInput { scenarios: ScenarioId[]; minutes: Minutes; levels: Record<ScenarioId, LevelState>; position: PositionId; settings?: Partial<SimulationSettings>; light?: boolean }
/** Splits the minutes into rounds of about one minute, rest and rating included. */
export function buildItems({ scenarios, minutes, levels, position, settings, light = false }: BuildInput): SimulationItem[] {
  const chosen = scenarios.slice(0, Math.min(scenarios.length, COUNT[minutes]));
  const rest = light ? 45 : 35;
  const per = (minutes * 60 - BETWEEN_SEC * (chosen.length - 1)) / chosen.length;
  const best = light ? 45 : 60;
  const rounds = Math.max(1, Math.min(8, Math.round((per + rest) / (best + RATE_SEC + rest))));
  const roundSec = Math.min(90, Math.max(30, Math.round(((per + rest) / rounds - RATE_SEC - rest) / 5) * 5));
  return chosen.map((scenario) => ({
    scenario, auto: !light, level: (light ? Math.max(1, levels[scenario].level - 1) : levels[scenario].level) as Level,
    settings: { ...defaultSettings(position), ...settings, ...(light ? LIGHT : {}), roundSec, rounds, restSec: rest },
  }));
}
export const readyItems = (id: ReadyId, p: Pick<SoloProfile, 'levels' | 'position'>, minutes: Minutes = READY[id].minutes) => {
  const x = READY[id];
  return buildItems({ scenarios: x.scenarios, minutes, levels: p.levels, position: x.position ?? p.position, ...(x.settings && { settings: x.settings }), light: x.light ?? false });
};
export const planSeconds = (items: SimulationItem[], between = BETWEEN_SEC) =>
  items.reduce((n, i, k) => n + i.settings.rounds * (i.settings.roundSec + RATE_SEC) + (i.settings.rounds - 1) * i.settings.restSec + (k ? between : 0), 0);

/** Every mode is one engine with other settings. */
export function modeItems(mode: Exclude<ModeId, 'scenario' | 'custom'>, p: Pick<SoloProfile, 'levels' | 'position'>, x: { minutes: Minutes; position?: PositionId; technique?: string | null }): SimulationItem[] {
  const position = x.position ?? p.position;
  const base = { minutes: x.minutes, levels: p.levels, position };
  if (mode === 'match') return buildItems({ ...base, scenarios: ['game-flow'] });
  if (mode === 'position') return buildItems({ ...base, scenarios: ['game-flow', ...POSITION_FOCUS[position]] });
  if (mode === 'high-pressure') return readyItems('high-pressure', { ...p, position }, x.minutes);
  if (mode === 'activation') return readyItems('activation', { ...p, position }, 5);
  if (mode === 'technical') return buildItems({ ...base, scenarios: ['protect-progress', 'tempo-control'], settings: { technique: x.technique ?? 'weak-foot', tempo: 0.9 } });
  const free = buildItems({ ...base, scenarios: ['game-flow'], settings: { tempo: 0.9 } });
  // Free play is one long calm flow
  return free.map((i) => ({ ...i, auto: false, settings: { ...i.settings, roundSec: 120, rounds: Math.max(1, Math.round((x.minutes * 60 + 30) / 150)), restSec: 30 } }));
}
export const POSITION_FOCUS: Record<PositionId, ScenarioId[]> = {
  any: ['pressure-escape', 'opportunity-window'], cb: ['tempo-control', 'risk-reward'], fullback: ['opportunity-window', 'transition-play'], dm: ['protect-progress', 'tempo-control'],
  cm: ['pressure-escape', 'tempo-control'], am: ['opportunity-window', 'pressure-escape'], winger: ['opportunity-window', 'transition-play'], striker: ['protect-progress', 'opportunity-window'],
};
export const PROGRAM_LIMITS = { items: 8, rounds: 10, roundSec: [20, 180], restSec: [0, 180] } as const;
export const emptyProgram = (id: string, at: number): SoloFootballProgram => ({ id, name: '', createdAt: at, items: [], betweenSec: BETWEEN_SEC });
