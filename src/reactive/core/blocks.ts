import { act } from './actions';
import { defaultCalibration, PACE_TEMPO } from './defaults';
import { ScenarioGenerator } from './generator';
import { resolveProfile } from './levels';
import type { SessionBlock } from './session';
import type { Answer, Calibration, LevelState, OwnAction, ProgramItem, ReactiveRule } from './types';
import type { Shape } from '@/types';
import { PRIORITY_SHAPES } from '../exercises/priority-reaction';
import { rulesFor } from '../exercises/rule-shift';

/** What has to be learned before the round. It does not depend on chance. */
export interface Legend { rules?: ReactiveRule[]; shapes?: { shape: Shape; answer: Answer }[]; digits?: number }

const inputOf = (item: ProgramItem, state: LevelState, c: Calibration, own: OwnAction[], seed: number) => {
  const { settings } = item;
  const tempo = settings.mode === 'ball' ? settings.tempo * PACE_TEMPO[c.pace] : settings.tempo;
  return { exercise: item.exercise, level: item.level, mode: settings.mode, calibration: c, seed, own, actions: settings.actions, foot: settings.foot, profile: resolveProfile(item.exercise, state, { ...settings, tempo }) };
};

export function legendOf(item: ProgramItem, own: OwnAction[] = []): Legend {
  if (item.exercise !== 'rule-shift' && item.exercise !== 'priority-reaction') return {};
  const { gen } = new ScenarioGenerator(inputOf(item, { level: item.level, step: 0 }, defaultCalibration(), own, 1));
  if (item.exercise === 'rule-shift') return { rules: rulesFor(gen) };
  const actions = item.level >= 3 ? gen.actions({ count: 2, combo: item.level === 5 }).slice(0, 2) : [];
  return { digits: gen.dirs.length, ...(actions.length && { shapes: PRIORITY_SHAPES.map((shape, i) => ({ shape, answer: act(actions[i]!) })) }) };
}

export const toBlock = (item: ProgramItem, state: LevelState, c: Calibration, own: OwnAction[], betweenSec: number): SessionBlock => ({
  exercise: item.exercise, level: item.level, rounds: item.settings.rounds, amount: { sec: item.settings.roundSec }, restSec: item.settings.restSec, betweenSec,
  // Pro has no fixed time: inside a round it follows the answers
  adaptive: item.auto && item.level === 5,
  source: (seed) => new ScenarioGenerator(inputOf(item, state, c, own, seed)),
});
