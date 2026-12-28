import type { Build, Draft } from '../core/generator';
import { combo } from '../core/actions';
import { int } from '@/utils/rng';
import type { Answer, Dir } from '../core/types';
import { commandScene } from './decision-override';
import { comboOptions, openZones, sorted, toZones } from './shared';

/** The run-up starts without a task. The signal comes at an unknown moment before the decision line. */
export const lateDecision: Build = (g) => {
  if (g.level === 5) {
    let open: Dir[] = openZones(g, Math.min(int(g.r, 1, 3), g.dirs.length - 1));
    const states: Draft['states'] = [{ scene: { zones: toZones(g.dirs, open) }, valid: open }];
    for (let i = g.changes(); i > 0; i--) {
      open = openZones(g, 1, open);
      states.push({ scene: { zones: toZones(g.dirs, open) }, valid: open, change: 'zones' });
    }
    return { states, options: g.dirs, kind: states.length > 1 ? 'change' : 'go', gate: true };
  }
  const actions = g.level === 3 ? g.actions({ count: 2, combo: true }) : [];
  const first = g.draw('dir', g.dirs);
  const answers: Answer[] = [actions.length ? combo(first, g.draw('action', actions)) : first];
  for (let i = g.changes(); i > 0; i--) answers.push(g.draw('dir', g.dirs, (d) => d !== answers.at(-1)));
  return {
    states: answers.map((a, i) => ({ scene: commandScene(a), valid: [a], ...(i && { change: 'command' as const }) })),
    options: actions.length ? comboOptions(g, answers, g.dirs, actions, 4) : sorted(g.dirs),
    kind: answers.length > 1 ? 'change' : 'go', gate: true,
  };
};
