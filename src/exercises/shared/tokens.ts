import { COLOR_SHAPE, SHAPES, SIGNAL_COLORS } from '@/config/actions';
import type { Run } from '@/engine/run';
import { type Token, tokenKey } from '@/engine/views';
import { type Rng, sample, shuffle } from '@/utils/rng';

export const DIGIT_TOKENS: Token[] = Array.from({ length: 10 }, (_, i) => ({ t: 'digits', v: String(i) }));
export const COLOR_TOKENS: Token[] = SIGNAL_COLORS.map((color) => ({ t: 'shape', shape: COLOR_SHAPE[color], color }));
export const SHAPE_TOKENS: Token[] = SHAPES.map((shape) => ({ t: 'shape', shape }));

/** Distinct tokens, so the answer is never ambiguous. */
export const digitSet = (r: Rng, n: number) => sample(r, DIGIT_TOKENS, n);

export function mixedSet(r: Rng, n: number): Token[] {
  const each = [sample(r, DIGIT_TOKENS, 2), sample(r, COLOR_TOKENS, 2), sample(r, SHAPE_TOKENS, 2)];
  // At least one token of every type
  const first = each.map((g) => g[0]!);
  const rest = shuffle(r, each.map((g) => g[1]!));
  return shuffle(r, [...first, ...rest].slice(0, n));
}

export const expectedOrder = (tokens: Token[], reverse: boolean) => (reverse ? [...tokens].reverse() : tokens);

/** Asks for the sequence and scores every position. */
export async function recallSequence(run: Run, tokens: Token[], pad: Token[], reverse: boolean) {
  run.cue('approach');
  run.say({ t: 'phrase', id: 'recall' });
  run.show({ kind: 'recall', pad, length: tokens.length, reverse, ordered: true }, 'response');
  const a = await run.input({ accept: (i) => i.t === 'tokens' });
  const given = a?.input.t === 'tokens' ? a.input.tokens : [];
  const expected = expectedOrder(tokens, reverse);
  const hits = expected.filter((t, i) => given[i] && tokenKey(given[i]!) === tokenKey(t)).length;
  const ok = hits === expected.length;
  run.record({ kind: ok ? 'correct' : 'wrong', score: hits, max: expected.length });
  run.cue(ok ? 'ok' : 'bad');
  run.show({ kind: 'feedback', ok, correct: { t: 'pair', items: expected } }, 'feedback');
  await run.wait(ok ? 1200 : 2600);
}
