import { levelConfig, type ReactionTouchCfg } from '@/config/levels';
import type { Play } from '@/engine/run';
import type { TouchTarget } from '@/engine/views';
import { between, int, type Rng, shuffle } from '@/utils/rng';

/** Targets sit in a grid that follows the screen orientation; sizes are shares of the shorter side. */
export function layout(r: Rng, c: Pick<ReactionTouchCfg, 'targets' | 'varied' | 'moving'>, stage: { w: number; h: number }): TouchTarget[] {
  const portrait = stage.h >= stage.w;
  const short = c.targets === 9 ? 3 : 2;
  const long = c.targets / short;
  const cols = portrait ? short : long;
  const rows = portrait ? long : short;
  const min = Math.min(stage.w, stage.h);
  // Cell size in the same units as target size
  const cw = stage.w / cols / min;
  const ch = stage.h / rows / min;
  const cell = Math.min(cw, ch);
  const cells = shuffle(r, Array.from({ length: c.targets }, (_, i) => i));
  return cells.map((k, id) => {
    const size = cell * (c.varied ? between(r, 0.42, 0.74) : 0.76);
    const swayRoom = c.moving ? (cell - size) * 0.42 : 0;
    const freeX = (cw - size) / 2 - swayRoom - 0.02;
    const freeY = (ch - size) / 2 - swayRoom - 0.02;
    const jx = c.varied ? between(r, -1, 1) * Math.max(0, freeX) : 0;
    const jy = c.varied ? between(r, -1, 1) * Math.max(0, freeY) : 0;
    return {
      id,
      x: ((k % cols) + 0.5) / cols + (jx * min) / stage.w,
      y: (Math.floor(k / cols) + 0.5) / rows + (jy * min) / stage.h,
      size,
      state: 'idle',
      sway: c.moving ? { ax: (swayRoom * min) / stage.w, ay: (swayRoom * min) / stage.h, period: between(r, 2600, 4200), phase: r() * 6.28 } : undefined,
    };
  });
}

const LATE_MS = 350;

export const play: Play = async (run) => {
  const c = levelConfig('reaction-touch', run.settings.level);
  let targets = layout(run.rng, c, run.stage);
  let stage = { ...run.stage };
  let previous = -1;
  // A tap just after the time ran out is a late answer, already counted as missed.
  let quietUntil = 0;
  run.watchStray((i) => {
    if ((i.t === 'target' || i.t === 'tap') && run.phase === 'stimulus' && run.now() >= quietUntil) run.record({ kind: 'falseTap' });
  });
  const show = (state: Record<number, TouchTarget['state']>, phase: 'stimulus' | 'feedback') =>
    run.show({ kind: 'targets', targets: targets.map((t) => ({ ...t, state: state[t.id] ?? 'idle' })) }, phase);

  let first = true;
  while (first || run.now() + 1500 < run.roundEndsAt) {
    first = false;
    if (c.varied || stage.w !== run.stage.w || stage.h !== run.stage.h) {
      targets = layout(run.rng, c, run.stage);
      stage = { ...run.stage };
      previous = -1;
    }
    show({}, 'stimulus');
    await run.wait(run.tempo(run.random(c.delay)));

    let id: number;
    do id = int(run.rng, 0, targets.length - 1);
    while (id === previous);
    previous = id;
    const roll = run.rng();
    const decoyOnly = roll < c.decoys / 2;
    const withDecoy = !decoyOnly && roll < c.decoys;
    const decoyId = (id + int(run.rng, 1, targets.length - 1)) % targets.length;

    run.countSignal();
    show(decoyOnly ? { [decoyId]: 'decoy' } : withDecoy ? { [id]: 'on', [decoyId]: 'decoy' } : { [id]: 'on' }, 'stimulus');
    const onset = run.now();
    const pauses = run.pauses;
    const a = await run.input({ timeoutMs: run.tempo(c.windowMs), accept: (i) => i.t === 'target', instant: true });
    const hit = a?.input.t === 'target' ? a.input.id : null;

    if (decoyOnly) run.record({ kind: hit === null ? 'rejected' : 'commission' });
    else if (hit === null) run.record({ kind: 'missed' });
    else if (hit !== id) run.record({ kind: withDecoy && hit === decoyId ? 'commission' : 'wrong' });
    else run.record({ kind: 'correct', rt: run.pauses === pauses ? a!.at - onset : undefined });

    quietUntil = run.now() + LATE_MS;
    if (hit !== null) {
      const ok = !decoyOnly && hit === id;
      if (!ok) run.cue('bad');
      show({ [hit]: ok ? 'ok' : 'bad' }, 'feedback');
      await run.wait(220);
    }
  }
  run.watchStray(null);
};
