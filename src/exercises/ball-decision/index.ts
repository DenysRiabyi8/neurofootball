import { COMMAND_ACTIONS } from '@/config/actions';
import { levelConfig } from '@/config/levels';
import type { Play } from '@/engine/run';
import type { Visual } from '@/engine/views';
import type { Shape, SignalColor } from '@/types';
import { pick, pickVaried, type Rng, sample } from '@/utils/rng';
import { ballStream, introduceRules } from '../shared/stream';

/** The player's own list, topped up with standard commands when it is too short. */
export function commandPool(enabled: string[], need: number): string[] {
  const pool = [...new Set(enabled)];
  for (const a of COMMAND_ACTIONS) {
    if (pool.length >= need) break;
    if (!pool.includes(a)) pool.push(a);
  }
  return pool;
}

export function comboSignal(r: Rng, actions: string[]): string[] {
  const a = pick(r, actions);
  return [a, pick(r, actions.filter((x) => x !== a))];
}

const CODES: { color: SignalColor; shape: Shape }[] = [
  { color: 'green', shape: 'circle' }, { color: 'green', shape: 'triangle' },
  { color: 'blue', shape: 'circle' }, { color: 'blue', shape: 'triangle' },
];

export const play: Play = async (run) => {
  const c = levelConfig('ball-decision', run.settings.level);
  const actions = sample(run.rng, commandPool(run.prefs.enabledActions, c.actions), c.actions);

  if (c.coded) {
    const table = CODES.map((code, i) => ({ signal: { t: 'shape', ...code } as Visual, actions: [actions[i]!] }));
    await introduceRules(run, [{ title: 'rules', rows: table }]);
    await ballStream<number>(run, {
      every: c.every, showMs: c.showMs,
      next: (h) => pickVaried(run.rng, [0, 1, 2, 3], h),
      view: (i) => ({ kind: 'signal', visual: table[i]!.signal }),
      review: (i) => ({ visual: table[i]!.signal, answer: { t: 'actions', ids: table[i]!.actions } }),
    });
    return;
  }
  await ballStream<string[]>(run, {
    every: c.every, showMs: c.showMs,
    next: (h) => (c.combo ? comboSignal(run.rng, actions) : [pickVaried(run.rng, actions, h.map((x) => x[0]!))]),
    view: (ids) => ({ kind: 'signal', visual: { t: 'actions', ids } }),
    speech: (ids) => ({ t: 'actions', ids }),
    review: (ids) => ({ visual: { t: 'actions', ids } }),
  });
};
