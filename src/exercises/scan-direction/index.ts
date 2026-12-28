import { levelConfig, SCAN_CUE_LEAD_MS } from '@/config/levels';
import type { Play } from '@/engine/run';
import type { Dir } from '@/engine/views';
import { pick, pickVaried, type Rng } from '@/utils/rng';
import { ballStream } from '../shared/stream';

export const DIRS: Record<2 | 4 | 8, Dir[]> = { 2: [6, 2], 4: [0, 2, 4, 6], 8: [0, 1, 2, 3, 4, 5, 6, 7] };
export const opposite = (d: Dir) => ((d + 4) % 8) as Dir;

export function directionSignal(r: Rng, set: Dir[], length: number, previous: Dir[]): Dir[] {
  const first = pickVaried(r, set, previous);
  const out = [first];
  while (out.length < length) out.push(pick(r, set.filter((d) => d !== out.at(-1))));
  return out;
}

export const play: Play = async (run) => {
  const c = levelConfig('scan-direction', run.settings.level);
  const set = DIRS[c.dirs];
  await ballStream<{ dirs: Dir[]; inverse: boolean }>(run, {
    every: c.every,
    showMs: c.showMs,
    leadMs: SCAN_CUE_LEAD_MS,
    next: (h) => ({
      dirs: directionSignal(run.rng, set, c.sequence, h.map((s) => s.dirs[0]!)),
      inverse: c.inverse && run.rng() < 0.45,
    }),
    view: (s) => ({ kind: 'signal', visual: { t: 'arrows', dirs: s.dirs, inverse: s.inverse } }),
    review: (s) => ({
      visual: { t: 'arrows', dirs: s.dirs, inverse: s.inverse },
      answer: s.inverse ? { t: 'arrows', dirs: s.dirs.map(opposite) } : undefined,
    }),
  });
};
