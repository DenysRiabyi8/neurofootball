import { ASSESSMENT, assessmentItems } from '../core/assessment';
import { defaultSettings } from '../core/defaults';
import { BETWEEN_SEC, buildItems, MINUTES, modeItems, READY, READY_IDS, readyItems, type ReadyId } from '../core/programs';
import { weakScenarios } from '../core/stats';
import { type Minutes, MODES, type ModeId, POSITIONS, type PositionId, SCENARIO_IDS, type ScenarioId, type SimulationItem, type SimulationSettings, type SoloProfile } from '../core/types';
import type { SoloData } from './useSolo';

export type PlanTitle = { scenario: ScenarioId } | { ready: ReadyId } | { mode: ModeId } | { name: string } | { test: true } | { cycle: ScenarioId[] };
export interface Plan { kind: 'training' | 'practice' | 'demo' | 'test'; mode: ModeId; title: PlanTitle; items: SimulationItem[]; between: number; back: string; programId?: string; planId?: string; plannedId?: string; familiarSec?: number }

export const isScenario = (x: string): x is ScenarioId => (SCENARIO_IDS as readonly string[]).includes(x);
/** The position is one for the whole module until a scenario gets its own. */
export const scenarioSettings = (p: SoloProfile, id: ScenarioId): SimulationSettings => p.settings[id] ?? defaultSettings(p.position);
const own = (p: SoloProfile, id: ScenarioId): SimulationItem => ({ scenario: id, level: p.levels[id].level, auto: true, settings: scenarioSettings(p, id) });
const minutesOf = (x: string | null, other: Minutes): Minutes => MINUTES.find((m) => String(m) === x) ?? other;

/** Everything a training needs, read from its address. Null when there is nothing to run. */
export function planFor(d: SoloData, kind: string, id: string, q: URLSearchParams): Plan | null {
  const { profile: p } = d;
  const base = { between: BETWEEN_SEC, back: '/solo' };
  if ((kind === 'scenario' || kind === 'practice' || kind === 'demo') && isScenario(id)) {
    return { ...base, kind: kind === 'scenario' ? 'training' : kind, mode: 'scenario', title: { scenario: id }, items: [own(p, id)], back: `/solo/scenario/${id}` };
  }
  if (kind === 'ready' && (READY_IDS as readonly string[]).includes(id)) {
    const ready = id as ReadyId;
    return { ...base, kind: 'training', mode: READY[ready].mode ?? 'custom', title: { ready }, items: readyItems(ready, p, minutesOf(q.get('min'), READY[ready].minutes)), back: '/solo/programs' };
  }
  if (kind === 'mode' && (MODES as readonly string[]).includes(id) && id !== 'scenario' && id !== 'custom') {
    const mode = id as Exclude<ModeId, 'scenario' | 'custom'>;
    const position = POSITIONS.find((x) => x === q.get('pos')) as PositionId | undefined;
    return { ...base, kind: 'training', mode, title: { mode }, items: modeItems(mode, p, { minutes: minutesOf(q.get('min'), 10), ...(position && { position }), technique: q.get('tech') }) };
  }
  if (kind === 'personal') {
    const scenarios = q.get('list')?.split(',').filter(isScenario) ?? weakScenarios(p, d.rows);
    return scenarios.length ? { ...base, kind: 'training', mode: 'custom', title: { cycle: [] }, items: buildItems({ scenarios, minutes: minutesOf(q.get('min'), 15), levels: p.levels, position: p.position, light: q.get('light') === '1' }), back: '/solo/programs' } : null;
  }
  if (kind === 'custom') {
    const x = d.programs.find((y) => y.id === id);
    return x?.items.length ? { ...base, kind: 'training', mode: 'custom', title: { name: x.name }, items: x.items, between: x.betweenSec, back: '/solo/programs', programId: x.id } : null;
  }
  if (kind === 'cycle' && d.cycle) {
    const x = d.cycle.sessions.find((y) => y.id === id);
    if (!x || x.kind === 'test') return null;
    const items = x.notes.includes('matchNear') ? readyItems('activation', p) : buildItems({ scenarios: x.scenarios, minutes: d.cycle.minutes, levels: p.levels, position: p.position, light: x.kind === 'light' });
    return { ...base, kind: 'training', mode: 'custom', title: { cycle: x.scenarios }, items, back: '/solo/plan', planId: d.cycle.id, plannedId: x.id };
  }
  if (kind === 'test' && id === 'start') return { ...base, kind: 'test', mode: 'scenario', title: { test: true }, items: assessmentItems(), between: 25, back: '/solo/test', familiarSec: ASSESSMENT.familiarSec };
  return null;
}
