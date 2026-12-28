import type { Build, Draft } from '../core/generator';
import { int, pick } from '@/utils/rng';
import type { Shape } from '@/types';
import type { Dir, ReactiveConstraint, Zone } from '../core/types';
import { allowed, constraintFor, openZones } from './shared';

const MARKS = ['circle', 'square'] as const satisfies Shape[];

/**
 * Mechanics of the other exercises as filters over the same four directions, always in one order:
 * cancel, then open, then real, then the active mark, then the constraint.
 */
export const chaosFootball: Build = (g) => {
  const { level } = g;
  const fakes = level === 1 || level === 3 || level === 5;
  const marks = level >= 4;
  let mark: Shape | undefined;
  let switched = false;
  if (marks) {
    const old = g.memory.get('mark') as Shape | undefined;
    const due = g.due('mark');
    mark = due ? (old ? MARKS.find((m) => m !== old)! : pick(g.r, MARKS)) : old!;
    g.memory.set('mark', mark);
    switched = due && old !== undefined;
  }
  const other = MARKS.find((m) => m !== mark)!;
  const actions = g.ball ? g.actions({ count: 3, combo: true }) : [];

  const make = (not: Dir[]) => {
    const good = openZones(g, level === 5 || level === 2 ? int(g.r, 1, 2) : 1, not);
    const free = g.dirs.filter((d) => !good.includes(d) && !not.includes(d));
    const trap = fakes && g.share('fake', g.profile.fake) ? free.splice(int(g.r, 0, free.length - 1), 1)[0] : undefined;
    // An open direction with the wrong mark, so that the rule matters
    const wrong = marks ? free.splice(int(g.r, 0, free.length - 1), 1)[0] : undefined;
    const zones = g.dirs.map((dir): Zone => {
      const m = { ...(marks && { mark: good.includes(dir) ? mark : dir === wrong ? other : pick(g.r, MARKS) }) };
      if (good.includes(dir) || (wrong && dir === wrong)) return { dir, state: 'open', ...m };
      if (trap && dir === trap) return { dir, state: 'trap', ...m };
      return { dir, state: 'closed' };
    });
    let constraint: ReactiveConstraint | undefined;
    if ((level === 2 || level === 5) && g.share('constraint', level === 2 ? 0.6 : 0.4)) constraint = constraintFor(g, good);
    return { zones, constraint, valid: allowed(good, constraint) };
  };
  const task = (x: ReturnType<typeof make>, action?: string) => ({ zones: x.zones, constraint: x.constraint, mark, ...(action && !x.constraint && { action }) });
  const action = () => (g.ball && level !== 3 && g.share('action', 0.5) ? g.draw('action', actions) : undefined);

  const first = make([]);
  const states: Draft['states'] = [{ scene: task(first, action()), valid: first.valid }];
  let kind: Draft['kind'] = 'go';
  const changes = g.changes();
  if (changes) {
    kind = 'change';
    if (level === 5 && g.r() < 0.35) {
      states.push({ scene: { word: 'cancel', mark }, valid: [], change: 'cancel' });
      kind = 'stop';
    } else {
      for (let i = changes; i > 0; i--) {
        const next = make(states.at(-1)!.valid as Dir[]);
        states.push({ scene: task(next), valid: next.valid, change: 'zones' });
      }
    }
  }
  return { states, options: g.dirs, kind, switched, announce: marks && (switched || g.n === 0) ? { mark, ms: 1500 } : undefined };
};
