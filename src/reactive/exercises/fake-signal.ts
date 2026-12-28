import type { Build, Draft } from '../core/generator';
import type { ArrowStyle, Badge, Dir, ReactiveStimulus } from '../core/types';
import { sorted } from './shared';

const REAL: Badge[] = [{ color: 'green', shape: 'circle' }, { color: 'violet', shape: 'square' }];
const FAKES: Record<number, ArrowStyle[]> = { 1: ['outline'], 2: ['outline'], 3: ['outline', 'dashed', 'striped'], 4: ['outline'], 5: ['outline'] };

/**
 * Go and no-go: the first signal itself says whether to act.
 * Stop and change: a real signal is cancelled after it was shown. The two are counted apart.
 */
export const fakeSignal: Build = (g) => {
  const { level } = g;
  const dirs: Dir[] = level === 1 ? ['left', 'right'] : g.dirs;
  const badges = level >= 4;
  let criterion: Badge | undefined;
  let switched = false;
  if (badges) {
    const old = g.memory.get('criterion') as Badge | undefined;
    const due = g.due('criterion');
    criterion = due ? (REAL.find((b) => b !== old && (old || b === REAL[g.r() < 0.5 ? 0 : 1])) ?? REAL[0]!) : old!;
    g.memory.set('criterion', criterion);
    switched = due && old !== undefined;
  }
  const fake = g.share('fake', g.profile.fake);
  const signal = (dir: Dir, real: boolean): ReactiveStimulus => {
    if (!criterion) return { arrow: { dir, style: real ? 'solid' : g.draw('style', FAKES[level]!) } };
    if (real) return { arrow: { dir, style: 'solid' }, badge: criterion, criterion };
    const other = REAL.find((b) => b !== criterion)!;
    // A fake shares the colour or the shape with the real one, or is the real one of another rule
    const kind = g.draw('trap', ['colour', 'shape', 'both'] as const);
    const badge = { color: kind === 'colour' ? criterion.color : other.color, shape: kind === 'shape' ? criterion.shape : other.shape };
    return { arrow: { dir, style: 'solid' }, badge, criterion };
  };
  const answer = (d: Dir) => (level === 1 ? 'go' : d);
  const dir = g.draw('dir', dirs);
  const states: Draft['states'] = [{ scene: signal(dir, !fake), valid: fake ? [] : [answer(dir)] }];
  let kind: Draft['kind'] = fake ? 'nogo' : 'go';
  const changes = fake ? 0 : g.changes();
  if (changes) {
    states.push({ scene: { word: 'cancel', criterion }, valid: [], change: 'cancel' });
    kind = 'stop';
    if (changes > 1) {
      const next = g.draw('dir', dirs, (d) => d !== dir);
      states.push({ scene: signal(next, true), valid: [answer(next)], change: 'command' });
      kind = 'change';
    }
  }
  return { states, options: level === 1 ? ['go'] : sorted(dirs), kind, switched, announce: switched || (badges && g.n === 0) ? { criterion, ms: 1600 } : undefined };
};
