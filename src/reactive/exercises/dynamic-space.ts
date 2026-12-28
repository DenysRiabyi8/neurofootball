import type { Build, Draft } from '../core/generator';
import { int } from '@/utils/rng';
import type { Dir } from '../core/types';
import { allowed, constraintFor, openZones, toZones } from './shared';

const OPEN = { 1: [1, 1], 2: [1, 2], 3: [1, 2], 4: [1, 3], 5: [1, 3] } as const;

/** The player picks any open direction. Later the picked one may close. */
export const dynamicSpace: Build = (g) => {
  const [min, max] = OPEN[g.level];
  const count = () => Math.min(int(g.r, min, max), g.dirs.length - 1);
  const limit = g.level >= 4 && g.share('constraint', g.level === 5 ? 0.7 : 0.5);
  let open: Dir[] = openZones(g, count());
  let constraint = limit ? constraintFor(g, open) : undefined;
  const states: Draft['states'] = [{ scene: { zones: toZones(g.dirs, open), constraint }, valid: allowed(open, constraint) }];
  for (let i = g.changes(); i > 0; i--) {
    const before = states.at(-1)!.valid as Dir[];
    // On high levels a part of the old choice may stay right
    const keep = g.level >= 4 && before.length > 1 && g.r() < 0.35 ? before.slice(0, 1) : [];
    const fresh = openZones(g, 1, open);
    open = [...keep, ...fresh];
    if (limit && g.level === 5) constraint = constraintFor(g, open);
    else if (constraint?.kind === 'avoid' && open.includes(constraint.dir)) constraint = constraintFor(g, open);
    states.push({ scene: { zones: toZones(g.dirs, open), constraint }, valid: allowed(open, constraint), change: 'zones' });
  }
  return { states, options: g.dirs, kind: states.length > 1 ? 'change' : 'go' };
};
