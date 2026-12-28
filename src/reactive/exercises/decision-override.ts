import type { Build, Draft, Gen } from '../core/generator';
import { combo, parts } from '../core/actions';
import type { Answer, ReactiveStimulus } from '../core/types';
import { comboOptions, sorted } from './shared';

export const commandScene = (a: Answer): ReactiveStimulus => {
  const p = parts(a);
  return { ...(p.dir && { arrow: { dir: p.dir, style: 'solid' } }), ...(p.action && { action: p.action }), ...((p.word === 'stop' || p.word === 'keep') && { word: p.word }) };
};

function command(g: Gen, actions: string[], before: Answer | null): Answer {
  const level = g.level;
  const words = level === 3 || level === 5;
  // Stopping and going on are mostly changes of a plan, rarely the plan itself
  if (words && g.r() < (before ? 0.4 : 0.12)) return g.draw('word', ['stop', 'keep'], (w) => w !== before);
  const old = before ? parts(before) : null;
  const dir = g.draw('dir', g.dirs, (d) => d !== old?.dir);
  return level >= 4 ? combo(dir, g.draw('action', actions, (x) => actions.length < 2 || x !== old?.action)) : dir;
}

/** A command that sometimes changes after the player has already started. */
export const decisionOverride: Build = (g) => {
  const actions = g.level >= 4 ? g.actions({ count: 3, combo: true }) : [];
  const answers = [command(g, actions, null)];
  for (let i = g.changes(); i > 0; i--) answers.push(command(g, actions, answers.at(-1)!));
  const states: Draft['states'] = answers.map((a, i) => ({ scene: commandScene(a), valid: [a], ...(i && { change: 'command' as const }) }));
  const words = ['stop', 'keep'];
  const options = g.level >= 4
    ? [...comboOptions(g, answers.filter((a) => !words.includes(a)), g.dirs, actions, 4), ...(g.level === 5 ? words : [])]
    : sorted([...g.dirs, ...(g.level === 3 ? words : [])]);
  return { states, options, kind: states.length > 1 ? 'change' : 'go' };
};
