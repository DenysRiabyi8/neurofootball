import type { Gen } from '../core/generator';
import { combo } from '../core/actions';
import { type Answer, type Dir, DIRS, type ReactiveConstraint, type Zone } from '../core/types';
import { sample, shuffle } from '@/utils/rng';

const order = (a: Answer) => {
  const dir = DIRS.findIndex((d) => a === d || a.startsWith(`${d}+`));
  return dir < 0 ? (a.startsWith('act:') ? 8 : a.startsWith('foot:') ? 6 : 9) : dir;
};
/** Same place for the same answer, so the eyes do not search for a button. */
export const sorted = (xs: Answer[]) => [...new Set(xs)].sort((a, b) => order(a) - order(b) || (a < b ? -1 : 1));

/** Right answers and look-alikes that share a direction or an action with them. */
export function comboOptions(g: Gen, needed: Answer[], dirs: Dir[], actions: string[], count: number) {
  const all = dirs.flatMap((d) => actions.map((a) => combo(d, a)));
  const rest = shuffle(g.r, all.filter((x) => !needed.includes(x)));
  const near = (x: Answer) => needed.some((n) => n.split('+')[0] === x.split('+')[0] || n.split('+')[1] === x.split('+')[1]);
  rest.sort((a, b) => +near(b) - +near(a));
  return sorted([...needed, ...rest].slice(0, Math.max(count, new Set(needed).size)));
}

/** Zones where at least one direction is always available. */
export function openZones(g: Gen, count: number, not: Dir[] = []) {
  const first = g.draw('open', g.dirs, (d) => !not.includes(d));
  return [first, ...sample(g.r, g.dirs.filter((d) => d !== first && !not.includes(d)), count - 1)];
}
export const toZones = (dirs: Dir[], open: Dir[]): Zone[] => dirs.map((dir) => ({ dir, state: open.includes(dir) ? 'open' : 'closed' }));

/** A foot is a task for the ball only. On the screen one direction is ruled out instead. */
export function constraintFor(g: Gen, open: Dir[], avoidOnly = false): ReactiveConstraint {
  if (g.ball && !avoidOnly) return { kind: 'foot', foot: g.foot === 'both' ? g.draw('foot', ['left', 'right'] as const) : g.foot };
  // With one open direction the ruled out one is closed anyway
  return { kind: 'avoid', dir: g.draw('avoid', g.dirs, (d) => !open.includes(d) || open.length > 1) };
}
export const allowed = (open: Dir[], c?: ReactiveConstraint) => (c?.kind === 'avoid' ? open.filter((d) => d !== c.dir) : open);
