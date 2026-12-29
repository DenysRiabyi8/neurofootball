import { between, pick, type Rng, seeded, shuffle } from '@/utils/rng';
import { needMs, type SimulationRules } from './levels';
import { POSITION } from './positions';
import { changesOf, LONGEST, optionsOf, stateProblems } from './safety';
import { OPPOSITE, STATES } from './states';
import { DIRS, type Dir, type GameState, type GameStateId, type PressureLevel, type PressureProfile, type RiskContext, type Shown, type Tempo, type TrainingSpaceProfile, type ZoneKind } from './types';

const TRIES = 6;
const weighted = <T,>(r: Rng, xs: readonly T[], w: (x: T) => number): T => {
  let left = r() * xs.reduce((s, x) => s + w(x), 0);
  return xs.find((x) => (left -= w(x)) <= 0) ?? xs.at(-1)!;
};

/**
 * Game Dynamics Engine: a state machine whose next step depends on the situation, the level,
 * the position and what has been shown lately. The same seed gives the same round.
 */
export class DynamicsEngine {
  private r: Rng;
  private need: number;
  private dirs: Dir[];
  private side: Dir;
  private recent: GameStateId[] = [];
  private high = 0;
  private fast = 0;

  constructor(private rules: SimulationRules, private space: TrainingSpaceProfile, seed: number) {
    this.r = seeded(seed);
    this.need = needMs(rules, space);
    const free = DIRS.filter((d) => space.dirs.includes(d));
    // Two sides that lie opposite each other leave room for a turn
    const pair = free.find((d) => free.includes(OPPOSITE[d]));
    this.dirs = rules.dirs === 2 && free.length > 2 ? (pair ? [pair, OPPOSITE[pair]] : free.slice(0, 2)) : free;
    this.side = this.from(this.dirs);
  }
  private from(dirs: Dir[]) {
    return weighted(this.r, dirs, (d) => POSITION[this.rules.position].pressure[d]);
  }
  private way(dirs: Dir[]) {
    return weighted(this.r, dirs, (d) => POSITION[this.rules.position].way[d]);
  }

  /** The whole round in advance. Its length is exactly what was asked for. */
  round(totalMs: number): GameState[] {
    const list: GameState[] = [];
    let left = totalMs;
    while (left > 0) {
      const prev = list.at(-1) ?? null;
      const s = this.next(prev, left);
      if (!s) {
        // Nothing safe fits here, so the current situation simply stays longer
        if (!prev) break;
        const add = Math.min(left, this.need);
        prev.windows = prev.windows.map((w) => (w.ms === prev.ms ? { ...w, ms: w.ms + add } : w));
        prev.ms += add;
        left -= add;
        continue;
      }
      list.push(s);
      left -= s.ms;
      this.recent.push(s.id);
      this.high = s.pressure?.level === 3 ? this.high + s.ms : 0;
      this.fast = s.ball && s.tempo === 3 ? this.fast + s.ms : 0;
    }
    return list;
  }

  private next(prev: GameState | null, left: number): GameState | null {
    if (left < this.need && prev) return null;
    if (!prev) return this.build('controlled', null, left);
    const { weights, unpredictability: u } = this.rules;
    const row = STATES[prev.id].next;
    const allowed = (ids: Partial<Record<GameStateId, number>>) => (Object.keys(ids) as GameStateId[]).filter((id) => (weights[id] ?? 0) > 0);
    let pool = allowed(row);
    // A hand-made set of situations can miss the usual way on. Then the game goes back to calm possession
    if (!pool.length) pool = prev.ball ? ['controlled', 'exploration', 'reset'] : ['recovery'];
    if (prev.id === 'recovery' && !pool.includes('controlled')) pool.push('controlled');
    // A lost ball needs time to be left, covered and recovered
    if (left < this.lossMs()) pool = pool.filter((id) => id !== 'turnover');
    const last = this.recent.slice(-4);
    const weight = (id: GameStateId) => {
      const n = last.lastIndexOf(id);
      const fresh = n === -1 ? 1 : [0.7, 0.5, 0.3, 0.2][n + 4 - last.length] ?? 0.2;
      return ((row[id] ?? 1) * (weights[id] ?? 0.2) * fresh) ** (1 - 0.4 * u);
    };
    while (pool.length) {
      const id = weighted(this.r, pool, weight);
      pool = pool.filter((x) => x !== id);
      for (let i = 0; i < TRIES; i++) {
        const s = this.build(id, prev, left);
        if (s) return s;
      }
    }
    return this.build('reset', prev, left) ?? this.build('controlled', prev, left);
  }

  /** Longest way from a loss back to the ball, with one more situation after it. */
  private lossMs() {
    const chain = (['turnover', 'defence', 'recovery'] as const).filter((id) => id !== 'defence' || this.rules.weights.defence).reduce((n, id) => n + STATES[id].hold[1], 0);
    return this.need * (Math.max(1, this.rules.hold[1] * POSITION[this.rules.position].pace) * chain + 1.2);
  }

  private time(id: GameStateId, left: number) {
    const { hold, unpredictability: u } = this.rules;
    const own = STATES[id].hold;
    const mid = (hold[0] + hold[1]) / 2;
    const spread = ((hold[1] - hold[0]) / 2) * (0.5 + u * 0.5);
    const least = this.need * (STATES[id].ball ? 1 : 0.75);
    const ms = Math.max(least, this.need * between(this.r, mid - spread, mid + spread) * between(this.r, own[0], own[1]) * POSITION[this.rules.position].pace);
    const whole = Math.ceil(ms / 100) * 100;
    // What is left must fit another situation, or it joins this one
    return STATES[id].ball && left - whole < this.need * 1.05 ? left : whole;
  }

  private build(id: GameStateId, prev: GameState | null, left: number): GameState | null {
    const { r, rules, dirs } = this;
    const rule = STATES[id];
    const ms = this.time(id, left);
    if (!rule.ball && ms > left) return null;
    const zones = Object.fromEntries(DIRS.map((d) => [d, dirs.includes(d) || this.space.dirs.includes(d) ? 'closed' : 'off'])) as Record<Dir, ZoneKind>;
    const s: GameState = { id, ms, goal: rule.goal, tempo: 1, zones, windows: [], pressure: null, ball: rule.ball, cover: null, match: prev?.match ?? this.firstMatch(), changed: [] };
    if (!rule.ball) {
      if (id === 'defence') s.cover = pick(r, dirs);
      s.tempo = prev && rule.tempo.includes(prev.tempo) ? prev.tempo : 1;
      return this.checked(s, prev);
    }
    s.tempo = this.tempo(id, prev);
    if (rule.pressure[1] > 0 && rules.pressure > 0) s.pressure = this.press(id, prev);
    if (!s.pressure && rule.pressure[0] > 0) return null;
    const ways = shuffle(r, dirs.filter((d) => d !== s.pressure?.dir));
    const open = (list: Dir[], n: number) => list.slice(0, n).forEach((d) => (zones[d] = 'open'));

    if (id === 'controlled' || id === 'reset') open(ways, 4);
    else if (id === 'exploration') open(ways, Math.min(rules.options, dirs.length - 1));
    else if (id === 'building') open(ways, rules.options);
    else if (id === 'high') open(ways, Math.min(2, rules.options));
    else if (id === 'protection') {
      const away = OPPOSITE[s.pressure!.dir];
      zones[ways.includes(away) ? away : ways[0]!] = 'open';
    } else if (id === 'closing') {
      const was = prev ? ways.filter((d) => ['open', 'window', 'bold'].includes(prev.zones[d])) : ways;
      const shut = was[0] ?? ways[0]!;
      if (ways.length < 2) return null;
      open(ways.filter((d) => d !== shut), Math.min(2, rules.options));
      zones[shut] = 'closing';
    } else if (id === 'escape' || id === 'progression' || id === 'attack') {
      const first = this.way(ways);
      const windows = id === 'progression' && rules.windows === 2 && ways.length > 2 && r() < 0.55 ? [first, ways.find((d) => d !== first)!] : [first];
      windows.forEach((dir, i) => {
        zones[dir] = 'window';
        const share = i === 0 ? 1 : 0.72;
        s.windows.push({ dir, ms: i === 0 && windows.length === 1 && id !== 'progression' ? ms : Math.max(this.need, Math.round(Math.min(ms, ms * share * Math.min(1, rules.windowLength)) / 100) * 100) });
      });
      // An opportunity does not have to be used, so a calm way stays open
      if (id !== 'escape' || rules.level === 1) open(ways.filter((d) => !windows.includes(d)), Math.max(1, rules.options - windows.length));
      else if (ways.length > 2 && r() < 0.4) open(ways.filter((d) => !windows.includes(d)), 1);
    } else if (id === 'risk') {
      const bold = this.way(ways);
      zones[bold] = 'bold';
      open(ways.filter((d) => d !== bold), Math.max(1, Math.min(rules.options, 2)));
    } else if (id === 'tempo') {
      if (prev?.ball) for (const d of DIRS) zones[d] = d === s.pressure?.dir ? zones[d] : ({ open: 'open', window: 'open', bold: 'open', closing: 'closed', closed: 'closed', off: 'off' } as const)[prev.zones[d]];
      if (!optionsOf(s).length) open(ways, 2);
    }
    if (rules.match !== 'none' && id === 'risk') s.match = this.match(prev);
    s.goal = this.goal(s, prev);
    return this.checked(s, prev);
  }

  private checked(s: GameState, prev: GameState | null) {
    if (s.pressure?.level === 3 && this.high + s.ms > LONGEST.high) return null;
    if (s.ball && s.tempo === 3 && this.fast + s.ms > LONGEST.fast) return null;
    // Two situations in turn again and again would be easy to guess
    const { recent, rules } = this;
    const [a, b, c, d] = recent.slice(-4);
    if (rules.level > 2 && recent.length > 3 && a === c && b === d && a === s.id && Object.keys(rules.weights).length > 3) return null;
    if (stateProblems(s, prev, rules, this.space).length) return null;
    s.changed = changesOf(prev, s, rules);
    return s;
  }

  private tempo(id: GameStateId, prev: GameState | null): Tempo {
    // Without a tempo sign the player sets the tempo, so nothing is asked for
    if (!this.rules.showTempo) return 1;
    const can = STATES[id].tempo.filter((t) => this.rules.tempos.includes(t));
    const pool = can.length ? can : ([1] as Tempo[]);
    if (id === 'tempo') {
      const other = pool.filter((t) => t !== prev?.tempo);
      return pick(this.r, other.length ? other : pool);
    }
    // Tempo has its own situations, elsewhere it stays as it was
    if (prev && pool.includes(prev.tempo)) return prev.tempo;
    return pool.reduce((best, t) => (Math.abs(t - (prev?.tempo ?? 1)) < Math.abs(best - (prev?.tempo ?? 1)) ? t : best));
  }

  private press(id: GameStateId, prev: GameState | null): PressureProfile | null {
    const { r, rules, dirs } = this;
    const [min, max] = STATES[id].pressure;
    const before = prev?.pressure ?? null;
    const top = Math.min(max, rules.pressure);
    const low = Math.min(Math.max(min, ['high', 'protection', 'closing', 'escape'].includes(id) ? before?.level ?? 0 : 0), top);
    if (min === 0) return before && before.level === 1 && r() < 0.5 ? before : id === 'risk' && r() < 0.35 ? { dir: this.from(dirs), level: 1 } : null;
    const level = Math.max(1, Math.round(between(r, low, top))) as PressureLevel;
    // Successive waves on the top level may come from a new side
    const stays = before && !(rules.level === 5 && id === 'building' && r() < 0.6);
    return { dir: stays ? before.dir : rules.oneSide ? this.side : this.from(dirs), level };
  }

  private firstMatch(): RiskContext | null {
    if (this.rules.match === 'none') return null;
    const { r, rules } = this;
    return { score: rules.level === 1 ? pick(r, ['lead', 'trail'] as const) : pick(r, ['lead', 'level', 'trail'] as const), late: rules.level === 1 || r() < 0.4 };
  }
  private match(prev: GameState | null): RiskContext | null {
    const m = prev?.match ?? this.firstMatch();
    if (!m || this.rules.match !== 'moving' || this.r() < 0.45) return m;
    if (!m.late && this.r() < 0.4) return { ...m, late: true };
    return { ...m, score: m.score === 'level' ? pick(this.r, ['lead', 'trail'] as const) : 'level' };
  }
  /** Goals follow from the situation, so two of them never pull in opposite directions. */
  private goal(s: GameState, prev: GameState | null) {
    if (s.id === 'risk') return s.match?.score === 'lead' && s.match.late ? 'keep' : s.match?.score === 'trail' && s.match.late ? 'progress' : 'choose';
    // Little time left and a lead: going forward is possible, but nobody asks for it
    if (this.rules.match !== 'none' && s.goal === 'progress' && s.match?.late && s.match.score === 'lead') return 'keep';
    if (s.id === 'progression' && this.rules.scenario === 'opportunity-window' && this.rules.level > 1) return this.r() < 0.45 ? 'choose' : 'progress';
    if (s.id === 'tempo' && prev?.ball && (prev.goal === 'progress' || prev.goal === 'keep')) return prev.goal;
    return s.goal;
  }
}

export const simulate = (rules: SimulationRules, space: TrainingSpaceProfile, seed: number, totalMs = rules.roundSec * 1000) => new DynamicsEngine(rules, space, seed).round(totalMs);

export const emptyShown = (): Shown => ({ situations: 0, pressure: 0, windows: 0, tempo: 0, phases: 0, goals: 0 });
/** Counts only what was on the screen. */
export const countState = (n: Shown, s: GameState, prev: GameState | null): Shown => ({
  situations: n.situations + 1,
  pressure: n.pressure + +(!!s.pressure && !prev?.pressure),
  windows: n.windows + s.windows.length,
  tempo: n.tempo + +s.changed.includes('tempo'),
  phases: n.phases + +(!!prev && s.ball !== prev.ball),
  goals: n.goals + +s.changed.includes('goal'),
});
