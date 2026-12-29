import { needMs, type SimulationRules } from './levels';
import { RELIEF, STATES } from './states';
import { type ChangeGroup, DIRS, type Dir, type GameState, type RiskContext, type TrainingSpaceProfile, type ZoneKind } from './types';

const OPTION: ZoneKind[] = ['open', 'window', 'bold'];
export const optionsOf = (s: Pick<GameState, 'zones'>): Dir[] => DIRS.filter((d) => OPTION.includes(s.zones[d]));

/** Kinds of information on the screen that differ between two situations. */
export function changesOf(prev: GameState | null, s: GameState, r: Pick<SimulationRules, 'showGoal' | 'showTempo'>): ChangeGroup[] {
  if (!prev) return [];
  if (prev.ball !== s.ball) return ['phase'];
  if (!s.ball) return prev.id === s.id ? [] : ['goal'];
  const list: ChangeGroup[] = [];
  // A zone that finished closing is the same story, not a new one
  const same = (a: ZoneKind, b: ZoneKind) => a === b || (a === 'closing' && b === 'closed');
  if (DIRS.some((d) => !same(prev.zones[d], s.zones[d]))) list.push('space');
  if (prev.pressure?.dir !== s.pressure?.dir || prev.pressure?.level !== s.pressure?.level) list.push('pressure');
  if (r.showGoal && prev.goal !== s.goal) list.push('goal');
  if (r.showTempo && prev.tempo !== s.tempo) list.push('tempo');
  if (JSON.stringify(prev.match) !== JSON.stringify(s.match)) list.push('match');
  return list;
}
const SCORE: RiskContext['score'][] = ['trail', 'level', 'lead'];

/** Longest time in a row under the strongest pressure, and with quick touches. */
export const LONGEST = { high: 20_000, fast: 18_000 } as const;

/** Names every rule a situation breaks. An empty list means it can be shown. */
export function stateProblems(s: GameState, prev: GameState | null, r: SimulationRules, space: TrainingSpaceProfile): string[] {
  const out: string[] = [];
  const need = needMs(r, space);
  const rule = STATES[s.id];
  if (s.ms < Math.floor(need * (s.ball ? 1 : 0.75))) out.push('too short');
  if (s.ball !== rule.ball) out.push('ball');
  if (DIRS.some((d) => !space.dirs.includes(d) && s.zones[d] !== 'off')) out.push('side without ground');
  if (s.windows.some((w) => w.ms < need || w.ms > s.ms || s.zones[w.dir] !== 'window')) out.push('window');
  if (DIRS.some((d) => s.zones[d] === 'window' && !s.windows.some((w) => w.dir === d))) out.push('window without time');
  const ways = optionsOf(s);
  if (s.ball) {
    if (!ways.length) out.push('no way out');
    if (s.goal === 'defend' || s.goal === 'recover') out.push('goal without the ball');
    // The last window may not shut before the situation ends
    if (ways.every((d) => s.zones[d] === 'window') && !s.windows.some((w) => w.ms === s.ms)) out.push('every way shuts');
    if (s.pressure && !['closed', 'off'].includes(s.zones[s.pressure.dir])) out.push('open way into pressure');
    if (s.pressure && s.pressure.level > r.pressure) out.push('too much pressure');
    if (s.goal === 'escape' && !s.pressure) out.push('nothing to escape');
    if (s.id === 'protection' && s.tempo !== 1) out.push('fast protection');
    if (!r.tempos.includes(s.tempo)) out.push('tempo');
  } else {
    if (s.goal !== 'defend' && s.goal !== 'recover') out.push('attack without the ball');
    if (s.pressure || s.windows.length) out.push('noise without the ball');
    if ((s.id === 'defence') !== !!s.cover || (s.cover && !space.dirs.includes(s.cover))) out.push('cover');
  }
  if (!prev) {
    if (s.pressure || !s.ball) out.push('hard start');
    return out;
  }
  if (prev.id === s.id && s.id !== 'tempo' && s.id !== 'risk') out.push('repeat');
  if (!prev.ball && s.ball && prev.id !== 'recovery') out.push('ball came back by itself');
  if (Math.max(0, (s.pressure?.level ?? 0) - (prev.pressure?.level ?? 0)) > 2) out.push('pressure jump');
  if (prev.pressure && s.pressure && prev.pressure.dir === s.pressure.dir && DIRS.some((d) => prev.zones[d] === 'closing' && s.zones[d] === 'open')) out.push('closed way opened');
  if (prev.match && s.match) {
    if (prev.match.late && !s.match.late) out.push('time went back');
    if (Math.abs(SCORE.indexOf(prev.match.score) - SCORE.indexOf(s.match.score)) > 1) out.push('score jump');
  }
  const changes = changesOf(prev, s, r);
  if (!changes.length) out.push('nothing changed');
  if (!RELIEF.includes(s.id) && changes.length > r.limit) out.push('too many changes');
  return out;
}

/** Rules that need the whole round. */
export function roundProblems(list: GameState[], r: SimulationRules, space: TrainingSpaceProfile): string[] {
  const out = list.flatMap((s, i) => stateProblems(s, list[i - 1] ?? null, r, space).map((p) => `${i} ${s.id}: ${p}`));
  if (list.at(-1) && !list.at(-1)!.ball) out.push('ended without the ball');
  let high = 0;
  let fast = 0;
  for (const s of list) {
    high = s.pressure?.level === 3 ? high + s.ms : 0;
    fast = s.ball && s.tempo === 3 ? fast + s.ms : 0;
    if (high > LONGEST.high) out.push('long high pressure');
    if (fast > LONGEST.fast) out.push('long fast tempo');
  }
  return out;
}
