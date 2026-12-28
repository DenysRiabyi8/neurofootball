import type { Build } from '../core/generator';
import { act, combo } from '../core/actions';
import type { Answer, Dir, Focus, ReactiveStimulus } from '../core/types';
import { DIRS } from '../core/types';
import { shuffle } from '@/utils/rng';
import { sorted } from './shared';

/** Digits are numbers of directions, shapes are actions. This never changes between levels. */
export const DIGIT_DIR: Record<number, Dir> = { 1: 'left', 2: 'right', 3: 'forward', 4: 'back' };
export const PRIORITY_SHAPES = ['circle', 'square'] as const;

export const priorityReaction: Build = (g) => {
  const level = g.level;
  const actions = level >= 3 ? g.actions({ count: 2, combo: level === 5 }).slice(0, 2) : [];
  const single: Focus[] = level >= 3 ? ['arrow', 'digit', 'shape'] : ['arrow', 'digit'];
  const kinds = level === 5 ? [...single, 'arrow+shape', 'digit+shape'] : single;
  const old = g.memory.get('focus') as string | undefined;
  const changed = g.due('focus');
  const name = changed ? g.draw('focus', kinds, (x) => x !== old) : old!;
  g.memory.set('focus', name);
  const focus = name.split('+') as Focus[];
  const switched = changed && old !== undefined;

  // The right direction is dealt first, so answers stay balanced when the priority switches
  const main = g.draw('answer', g.dirs);
  // The other direction disagrees more often as the level grows
  const conflict = g.share('conflict', level >= 4 ? 0.75 : 0.5);
  const other = conflict ? g.draw('other', g.dirs, (d) => d !== main) : main;
  const [arrow, digitDir] = focus.includes('digit') ? [other, main] : [main, other];
  const shape = level >= 3 ? g.draw('shape', PRIORITY_SHAPES) : undefined;
  const action = shape && actions[PRIORITY_SHAPES.indexOf(shape)]!;
  const scene: ReactiveStimulus = { arrow: { dir: arrow, style: 'solid' }, digit: DIRS.indexOf(digitDir) + 1, shape, focus };

  const dir = focus.includes('arrow') ? arrow : focus.includes('digit') ? digitDir : null;
  const valid: Answer = dir && focus.includes('shape') ? combo(dir, action!) : (dir ?? act(action!));
  let options: Answer[] = [...g.dirs, ...actions.map(act)];
  if (level === 5) {
    const second = actions.find((a) => a !== action)!;
    const far = shuffle(g.r, g.dirs.filter((d) => d !== arrow && d !== digitDir))[0]!;
    const near = [arrow, digitDir, act(action!), combo(arrow, action!), combo(digitDir, action!), combo(arrow, second), far, combo(far, action!)];
    options = [...new Set([valid, ...near])].slice(0, 6);
  }
  const announce = switched && level === 2 ? { focus, ms: 1600 } : undefined;
  return { states: [{ scene, valid: [valid] }], options: sorted(options), kind: 'go', switched, conflict: dir ? conflict : null, announce };
};
