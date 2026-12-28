import { COLOR_SHAPE, SIGNAL_COLORS } from '@/config/actions';
import { levelConfig, SCAN_CUE_LEAD_MS } from '@/config/levels';
import type { Play } from '@/engine/run';
import type { RuleBlock, Visual } from '@/engine/views';
import type { SignalColor } from '@/types';
import { pickVaried, type Rng, shuffle } from '@/utils/rng';
import { announceRule, ballStream, introduceRules, switchTimer } from '../shared/stream';

export type ColorMap = Partial<Record<SignalColor, string>>;
export const colorVisual = (color: SignalColor): Visual => ({ t: 'shape', shape: COLOR_SHAPE[color], color });

export const rulesOf = (map: ColorMap, title: RuleBlock['title']): RuleBlock => ({
  title,
  rows: (Object.keys(map) as SignalColor[]).map((c) => ({ signal: colorVisual(c), actions: [map[c]!] })),
});

/** New color meanings: the same actions, at least one of them moved to another color. */
export function remap(r: Rng, map: ColorMap): ColorMap {
  const colors = Object.keys(map) as SignalColor[];
  const actions = colors.map((c) => map[c]!);
  if (new Set(actions).size < 2) return map;
  let next: string[];
  do next = shuffle(r, actions);
  while (next.every((a, i) => a === actions[i]));
  return Object.fromEntries(colors.map((c, i) => [c, next[i]!]));
}

export const play: Play = async (run) => {
  const c = levelConfig('scan-colors', run.settings.level);
  const colors = SIGNAL_COLORS.slice(0, c.colors);
  let map: ColorMap = Object.fromEntries(colors.map((k) => [k, run.prefs.colorActions[k]]));
  await introduceRules(run, [rulesOf(map, 'rules')]);
  const due = c.remapEveryMs ? switchTimer(run, run.demo ? [6000, 7000] : c.remapEveryMs) : () => false;

  await ballStream<{ color: SignalColor; action: string }>(run, {
    every: c.every,
    showMs: c.showMs,
    leadMs: SCAN_CUE_LEAD_MS,
    between: async () => {
      if (!due()) return false;
      map = remap(run.rng, map);
      await announceRule(run, rulesOf(map, 'newRule'), 6000);
      return true;
    },
    next: (h) => {
      const color = pickVaried(run.rng, colors, h.map((s) => s.color));
      return { color, action: map[color]! };
    },
    view: (s) => ({ kind: 'signal', visual: colorVisual(s.color), hint: run.settings.hint ? [s.action] : undefined }),
    review: (s) => ({ visual: colorVisual(s.color), answer: { t: 'actions', ids: [s.action] } }),
  });
};
