import { levelConfig, SCAN_CUE_LEAD_MS } from '@/config/levels';
import type { Play } from '@/engine/run';
import type { Placed } from '@/engine/views';
import { between, int, type Rng } from '@/utils/rng';
import { ballStream } from '../shared/stream';

export function digitsSignal(r: Rng, n: number, previous?: string): string {
  let v: string;
  do v = Array.from({ length: n }, () => int(r, 0, 9)).join('');
  while (v === previous);
  return v;
}

/** One digit per vertical or horizontal band, so they never overlap. */
export function scatter(r: Rng, v: string, portrait: boolean): Placed[] {
  const n = v.length;
  return [...v].map((d, i) => {
    const along = (i + 0.5) / n;
    const across = between(r, 0.25, 0.75);
    return { visual: { t: 'digits', v: d }, x: portrait ? across : along, y: portrait ? along : across, size: 0.42 };
  });
}

export const play: Play = async (run) => {
  const c = levelConfig('scan-numbers', run.settings.level);
  await ballStream<{ v: string; placed: Placed[] }>(run, {
    every: c.every,
    showMs: c.showMs,
    leadMs: SCAN_CUE_LEAD_MS,
    next: (h) => {
      const v = digitsSignal(run.rng, c.digits, h.at(-1)?.v);
      return { v, placed: c.scatter ? scatter(run.rng, v, run.stage.h >= run.stage.w) : [] };
    },
    view: (s) => (c.scatter ? { kind: 'scatter', items: s.placed } : { kind: 'signal', visual: { t: 'digits', v: s.v } }),
    review: (s) => ({ visual: { t: 'digits', v: s.v } }),
  });
};
