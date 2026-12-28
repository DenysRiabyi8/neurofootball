import type { Calibration, LevelState, ReactiveExerciseId, ReactiveProfile } from './types';
import { REACTIVE_IDS } from './types';

export const defaultCalibration = (): Calibration => ({ distance: 2, space: 5, readMs: 700, moveMs: 1800, pace: 1, visible: false });
export const everyExercise = <T>(make: (id: ReactiveExerciseId) => T) => Object.fromEntries(REACTIVE_IDS.map((id) => [id, make(id)])) as Record<ReactiveExerciseId, T>;
const start = (): LevelState => ({ level: 1, step: 0 });
export const startLevels = (): ReactiveProfile['levels'] => ({ screen: everyExercise(start), ball: everyExercise(start) });

export const defaultReactiveProfile = (): ReactiveProfile => ({
  id: 'me', calibration: defaultCalibration(), season: 'in', levels: startLevels(), settings: {}, ownActions: [], updatedAt: 0,
});

/** The player's own tempo changes how far apart the signals are. */
export const PACE_TEMPO = { 1: 0.85, 2: 1, 3: 1.1 } as const;
