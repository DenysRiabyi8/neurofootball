import type { Dir, GameStateId, PressureLevel, Situation, TacticalObjective, Tempo } from './types';

export interface StateRule {
  goal: TacticalObjective;
  /** Share of the usual time of a situation. */
  hold: [number, number];
  tempo: Tempo[];
  pressure: [PressureLevel | 0, PressureLevel | 0];
  ball: boolean;
  /** Which kind of situation it belongs to. The basic ones are always there. */
  group: Situation | null;
  /** Where the game can go from here and how likely it is. */
  next: Partial<Record<GameStateId, number>>;
}

/**
 * The map of the game. Each situation leads only to those that can follow it on a pitch:
 * pressure grows before it is high, a lost ball is recovered before the next attack.
 * The numbers are a design choice. They are not match statistics.
 */
export const STATES: Record<GameStateId, StateRule> = {
  controlled: { goal: 'keep', hold: [1, 1.2], tempo: [1, 2], pressure: [0, 0], ball: true, group: null, next: { exploration: 3, building: 4, progression: 2, tempo: 2, risk: 2, turnover: 1.2 } },
  exploration: { goal: 'progress', hold: [1, 1.2], tempo: [1, 2], pressure: [0, 1], ball: true, group: null, next: { building: 4, progression: 3, tempo: 2, controlled: 1.5, risk: 2, turnover: 1.2, closing: 1 } },
  building: { goal: 'keep', hold: [0.95, 1.1], tempo: [1, 2], pressure: [1, 2], ball: true, group: 'pressure', next: { high: 3, closing: 3, escape: 3, protection: 2, controlled: 1, risk: 1.5, tempo: 1, turnover: 0.6 } },
  high: { goal: 'escape', hold: [0.9, 1], tempo: [1, 2], pressure: [2, 3], ball: true, group: 'pressure', next: { escape: 5, protection: 2, closing: 1.5, turnover: 1.5, controlled: 0.6 } },
  closing: { goal: 'escape', hold: [0.9, 1.05], tempo: [1, 2], pressure: [1, 3], ball: true, group: 'space', next: { escape: 5, high: 1.5, protection: 2, turnover: 1.2, controlled: 0.8 } },
  escape: { goal: 'escape', hold: [0.95, 1.1], tempo: [1, 2, 3], pressure: [1, 3], ball: true, group: 'pressure', next: { progression: 3, controlled: 3, tempo: 2, exploration: 2, building: 1.5, risk: 1 } },
  progression: { goal: 'progress', hold: [1, 1.15], tempo: [1, 2, 3], pressure: [0, 1], ball: true, group: 'windows', next: { tempo: 2, controlled: 3, exploration: 2, building: 2.5, risk: 1.5, turnover: 1.5, closing: 1 } },
  tempo: { goal: 'keep', hold: [0.95, 1.2], tempo: [1, 2, 3], pressure: [0, 1], ball: true, group: 'tempo', next: { tempo: 2, building: 3, exploration: 2, controlled: 2, progression: 2, risk: 1, turnover: 1 } },
  protection: { goal: 'keep', hold: [0.9, 1.05], tempo: [1], pressure: [2, 3], ball: true, group: 'pressure', next: { escape: 4, turnover: 1.5, controlled: 1.5, closing: 0.8, progression: 1 } },
  risk: { goal: 'choose', hold: [1.05, 1.25], tempo: [1, 2], pressure: [0, 1], ball: true, group: 'risk', next: { risk: 2, controlled: 2, progression: 1.5, building: 2, turnover: 1.2, tempo: 1, exploration: 1 } },
  turnover: { goal: 'defend', hold: [0.75, 0.85], tempo: [1], pressure: [0, 0], ball: false, group: 'transition', next: { defence: 4, recovery: 1 } },
  defence: { goal: 'defend', hold: [0.85, 1.05], tempo: [1, 2], pressure: [0, 0], ball: false, group: 'transition', next: { recovery: 1 } },
  recovery: { goal: 'recover', hold: [0.8, 0.9], tempo: [1], pressure: [0, 0], ball: false, group: 'transition', next: { attack: 3, controlled: 2, protection: 1 } },
  attack: { goal: 'progress', hold: [0.95, 1.1], tempo: [2, 3], pressure: [0, 0], ball: true, group: 'transition', next: { controlled: 2.5, progression: 2, tempo: 1.5, exploration: 1.5, building: 1.5, risk: 1 } },
  reset: { goal: 'keep', hold: [1, 1.2], tempo: [1], pressure: [0, 0], ball: true, group: null, next: { controlled: 1, exploration: 3, building: 2, progression: 2, tempo: 2, risk: 1.5 } },
};

/** These calm the game down, so they may change everything at once. */
export const RELIEF: GameStateId[] = ['controlled', 'reset'];
export const OPPOSITE: Record<Dir, Dir> = { left: 'right', right: 'left', forward: 'back', back: 'forward' };
