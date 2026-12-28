import type { Run } from '@/engine/run';

/** Tap to mark, tap again to unmark, then confirm when enough objects are marked. */
export async function selectObjects(run: Run, need: number, show: (selected: number[]) => void): Promise<number[]> {
  let selected: number[] = [];
  show(selected);
  for (;;) {
    const a = await run.input({ accept: (i) => i.t === 'pick' || (i.t === 'confirm' && selected.length === need), instant: selected.length > 0 });
    if (!a || a.input.t === 'confirm') return selected;
    if (a.input.t !== 'pick') continue;
    const { id } = a.input;
    if (selected.includes(id)) selected = selected.filter((x) => x !== id);
    else if (selected.length < need) selected = [...selected, id];
    // With one object to find the last tap simply moves the mark.
    else if (need === 1) selected = [id];
    show(selected);
  }
}

/** Tracking speed follows the result: a perfect round speeds objects up, a poor one slows them down. */
export function adaptTrackingSpeed(speed: number, hits: number, total: number) {
  const share = hits / total;
  const next = share === 1 ? speed * 1.06 : share >= 0.75 ? speed : speed * 0.93;
  return Math.round(Math.min(2, Math.max(0.6, next)) * 100) / 100;
}
