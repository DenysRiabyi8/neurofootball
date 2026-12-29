import type { Position } from '@/types';
import type { Dir, GameStateId, PositionId, SpaceId, TrainingSpaceProfile } from './types';

export interface PositionProfile {
  /** How often a situation comes compared with the neutral game. */
  states: Partial<Record<GameStateId, number>>;
  /** Where pressure tends to come from and where the way forward opens. */
  pressure: Record<Dir, number>;
  way: Record<Dir, number>;
  /** Time of a situation: below one the picture changes sooner. */
  pace: number;
}
const flat: Record<Dir, number> = { left: 1, right: 1, forward: 1, back: 1 };

/** Accents of a position. They are coaching assumptions of this app, not measured norms. */
export const POSITION: Record<PositionId, PositionProfile> = {
  any: { states: {}, pressure: flat, way: { left: 1, right: 1, forward: 1.5, back: 0.5 }, pace: 1 },
  cb: { states: { building: 1.4, tempo: 1.4, risk: 1.4, progression: 0.8, high: 0.7, defence: 1.3 }, pressure: { left: 1, right: 1, forward: 3, back: 0.2 }, way: { left: 1.4, right: 1.4, forward: 1, back: 0.6 }, pace: 1.08 },
  fullback: { states: { building: 1.3, closing: 1.4, progression: 1.2, turnover: 1.2 }, pressure: { left: 2, right: 2, forward: 1.5, back: 0.4 }, way: { left: 1, right: 1, forward: 2, back: 0.6 }, pace: 1 },
  dm: { states: { building: 1.4, protection: 1.4, tempo: 1.3, turnover: 1.3, defence: 1.3 }, pressure: { left: 1, right: 1, forward: 1, back: 1.6 }, way: { left: 1.3, right: 1.3, forward: 1, back: 0.6 }, pace: 1 },
  cm: { states: { exploration: 1.4, tempo: 1.4, building: 1.2, closing: 1.2 }, pressure: flat, way: { left: 1, right: 1, forward: 1.3, back: 0.7 }, pace: 0.96 },
  am: { states: { high: 1.4, escape: 1.3, progression: 1.5, risk: 1.3 }, pressure: { left: 1, right: 1, forward: 0.8, back: 2 }, way: { left: 1, right: 1, forward: 2, back: 0.3 }, pace: 0.94 },
  winger: { states: { progression: 1.6, escape: 1.3, attack: 1.4, risk: 1.2 }, pressure: { left: 1.6, right: 1.6, forward: 1.6, back: 0.4 }, way: { left: 1.4, right: 1.4, forward: 1.8, back: 0.3 }, pace: 0.96 },
  striker: { states: { protection: 1.6, high: 1.3, progression: 1.4, attack: 1.4, tempo: 0.7 }, pressure: { left: 0.8, right: 0.8, forward: 0.4, back: 3 }, way: { left: 1.3, right: 1.3, forward: 1.2, back: 0.3 }, pace: 0.97 },
};
/** First guess from the profile of the player. */
export const positionFrom = (p: Position): PositionId => ({ goalkeeper: 'cb', defender: 'cb', midfielder: 'cm', forward: 'striker', none: 'any' } as const)[p];

export const SPACE_SIDE: Record<Exclude<SpaceId, 'custom'>, number> = { stationary: 1, compact: 2, standard: 3, extended: 5 };
export const sideOf = (s: Pick<TrainingSpaceProfile, 'space' | 'metres'>) => (s.space === 'custom' ? s.metres : SPACE_SIDE[s.space]);
/** Starting time of one calm action. The player corrects it in the calibration. */
export const moveFor = (metres: number) => Math.round((900 + metres * 330) / 100) * 100;
