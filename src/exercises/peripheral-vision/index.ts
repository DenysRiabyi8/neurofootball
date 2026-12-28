import { SHAPES } from '@/config/actions';
import { levelConfig } from '@/config/levels';
import type { Play } from '@/engine/run';
import { type Placed, type Token, tokenKey } from '@/engine/views';
import { between, int, type Rng, sample } from '@/utils/rng';
import { DIGIT_TOKENS } from '../shared/tokens';

const PAD: Token[] = SHAPES.map((shape) => ({ t: 'shape', shape }));

/** Symbols around the edges, spread evenly so they never overlap. */
export function edgeSymbols(r: Rng, n: number, distance: number): Placed[] {
  const start = r() * Math.PI * 2;
  return sample(r, SHAPES, n).map((shape, i) => {
    const a = start + (i / n) * Math.PI * 2 + (n > 1 ? between(r, -0.35, 0.35) : 0);
    return {
      visual: { t: 'shape', shape },
      x: 0.5 + Math.cos(a) * 0.5 * distance * 0.82,
      y: 0.5 + Math.sin(a) * 0.5 * distance * 0.9,
      size: 0.15,
    };
  });
}

export const play: Play = async (run) => {
  const c = levelConfig('peripheral-vision', run.settings.level);
  for (let i = 0; i < run.settings.amount; i++) {
    run.attempt = i;
    const centre = c.centre ? String(int(run.rng, 0, 9)) : null;
    const items = edgeSymbols(run.rng, c.items, c.distance);
    run.show({ kind: 'peripheral', centre: null, items: [] }, 'stimulus');
    await run.wait(run.random([1000, 2400]));
    run.countSignal();
    run.show({ kind: 'peripheral', centre, items }, 'stimulus');
    await run.wait(run.tempo(c.showMs));
    run.show({ kind: 'peripheral', centre: null, items: [] }, 'stimulus');
    await run.wait(250);

    let score = 0;
    if (centre !== null) {
      run.show({ kind: 'recall', pad: DIGIT_TOKENS, length: 1, reverse: false, ordered: false, ask: 'centre' }, 'response');
      const a = await run.input({ accept: (x) => x.t === 'tokens' });
      if (a?.input.t === 'tokens' && a.input.tokens[0] && tokenKey(a.input.tokens[0]) === centre) score++;
    }
    run.show({ kind: 'recall', pad: PAD, length: c.items, reverse: false, ordered: false, ask: 'edges' }, 'response');
    const a = await run.input({ accept: (x) => x.t === 'tokens' });
    const given = new Set(a?.input.t === 'tokens' ? a.input.tokens.map(tokenKey) : []);
    const shown = items.map((p) => p.visual as Token);
    score += shown.filter((t) => given.has(tokenKey(t))).length;

    const max = c.items + (centre === null ? 0 : 1);
    const ok = score === max;
    run.record({ kind: ok ? 'correct' : 'wrong', score, max });
    run.cue(ok ? 'ok' : 'bad');
    const correct = centre === null ? shown : [{ t: 'digits' as const, v: centre }, ...shown];
    run.show({ kind: 'feedback', ok, correct: { t: 'pair', items: correct } }, 'feedback');
    await run.wait(ok ? 900 : 1900);
  }
};
