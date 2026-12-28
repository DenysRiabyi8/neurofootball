import { SIGNAL_COLORS } from '@/config/actions';
import { levelConfig } from '@/config/levels';
import type { Play } from '@/engine/run';
import type { RuleBlock, Visual } from '@/engine/views';
import type { Shape, SignalColor } from '@/types';
import { pick, pickVaried, type Rng } from '@/utils/rng';
import { colorVisual } from '../scan-colors';
import { choiceTrial } from '../shared/choice';
import { ballStream, introduceRules } from '../shared/stream';

const ACTIONS = ['pass', 'feint', 'turn', 'accelerate', 'stop', 'soleRoll'];
const CONFLICT_COLORS: SignalColor[] = ['green', 'red', 'blue'];
/** In the conflict level each shape means the same three actions as the colors, in another order. */
const CONFLICT_SHAPES: Shape[] = ['star', 'diamond', 'cross'];

export interface ConflictSignal { color: number; shape: number; byShape: boolean }
export const conflictAnswer = (s: ConflictSignal) => ACTIONS[s.byShape ? s.shape : s.color]!;
export function conflictSignal(r: Rng): ConflictSignal {
  const color = pick(r, [0, 1, 2]);
  const shape = pick(r, [0, 1, 2].filter((x) => x !== color));
  return { color, shape, byShape: r() < 0.5 };
}
const conflictVisual = (s: ConflictSignal): Visual => ({ t: 'shape', color: CONFLICT_COLORS[s.color]!, shape: CONFLICT_SHAPES[s.shape]!, framed: s.byShape });

const conflictRules: RuleBlock[] = [
  { title: 'priorityColor', rows: CONFLICT_COLORS.map((color, i) => ({ signal: { t: 'shape', shape: 'circle', color }, actions: [ACTIONS[i]!] })) },
  { title: 'priorityShape', rows: CONFLICT_SHAPES.map((shape, i) => ({ signal: { t: 'shape', shape, framed: true }, actions: [ACTIONS[i]!] })) },
];

export const play: Play = async (run) => {
  const c = levelConfig('choice-reaction', run.settings.level);
  const options = ACTIONS.slice(0, c.options);
  const colors = SIGNAL_COLORS.slice(0, c.options);
  const simple = (i: number) => ({ signal: colorVisual(colors[i]!), answer: options[i]! });
  await introduceRules(run, c.conflict ? conflictRules : [{ title: 'rules', rows: options.map((_, i) => ({ signal: simple(i).signal, actions: [simple(i).answer] })) }]);

  const history: number[] = [];
  const next = () => {
    if (c.conflict) {
      const s = conflictSignal(run.rng);
      return { signal: conflictVisual(s), answer: conflictAnswer(s) };
    }
    const i = pickVaried(run.rng, options.map((_, k) => k), history);
    history.push(i);
    return simple(i);
  };

  if (run.settings.mode === 'ball') {
    await ballStream(run, {
      every: c.ballEvery, showMs: c.ballShowMs, next,
      view: (s) => ({ kind: 'signal', visual: s.signal }),
      review: (s) => ({ visual: s.signal, answer: { t: 'actions', ids: [s.answer] } }),
    });
    return;
  }
  let first = true;
  while (first || run.now() + 2500 < run.roundEndsAt) {
    first = false;
    const s = next();
    await choiceTrial(run, { signal: s.signal, answers: [s.answer] }, options, c);
  }
};
