import type { ReactiveProfile } from '@/reactive/core/types';
import type { Position } from '@/types';
import { moveFor, positionFrom } from './positions';
import { DIRS, type LevelState, type ScenarioId, SCENARIO_IDS, type SimulationSettings, type SoloProfile, type TrainingSpaceProfile } from './types';

export const everyScenario = <T,>(make: (id: ScenarioId) => T) => Object.fromEntries(SCENARIO_IDS.map((id) => [id, make(id)])) as Record<ScenarioId, T>;
export const startState = (level: LevelState['level'] = 1): LevelState => ({ level, step: 0, ease: [] });
export const startLevels = () => everyScenario(() => startState());
export const defaultSpace = (): TrainingSpaceProfile => ({ space: 'standard', metres: 4, distance: 2, dirs: [...DIRS], readMs: 700, moveMs: moveFor(3), visible: false });
export const defaultSettings = (position: SoloProfile['position'] = 'any'): SimulationSettings => ({
  roundSec: 60, rounds: 4, restSec: 40, position, situations: null, pressureRate: 1, pressureMax: null, windowRate: 1, windowLength: 1, dirs: null, transitionRate: 1, emphasis: 'mixed', technique: null, tempo: 1, unpredictability: null,
});
/** The first profile takes over what Reactive Football already knows about the phone and the signals. */
export const defaultSoloProfile = (reactive?: Pick<ReactiveProfile, 'calibration' | 'updatedAt'> | null, position: Position = 'none'): SoloProfile => ({
  id: 'me', space: reactive?.updatedAt ? { ...defaultSpace(), distance: reactive.calibration.distance, readMs: reactive.calibration.readMs, visible: reactive.calibration.visible } : defaultSpace(),
  position: positionFrom(position), experience: 'some', season: 'in', levels: startLevels(), settings: {}, rules: { auto: true, good: 2, inside: true }, cues: true, updatedAt: 0,
});
