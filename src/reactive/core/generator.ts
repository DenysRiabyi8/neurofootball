import { BUILDERS } from '../exercises';
import { between, int, type Rng, seeded, shuffle } from '@/utils/rng';
import { type ActionNeed, actionBook, actionPool, moveTime } from './actions';
import type { Answer, Calibration, ChangeKind, Dir, Foot, OwnAction, ReactiveAction, ReactiveDifficultyProfile, ReactiveExerciseId, ReactiveScenario, ReactiveStimulus, RuleId, ScenarioKind } from './types';
import { DIRS, type Level, type ReactiveMode } from './types';

export interface GeneratorInput {
  exercise: ReactiveExerciseId;
  level: Level;
  profile: ReactiveDifficultyProfile;
  mode: ReactiveMode;
  calibration: Calibration;
  seed: number;
  actions?: string[];
  foot?: Foot | 'both';
  own?: OwnAction[];
}
/** What an exercise decides. Times and limits are added in one place for all of them. */
export interface Draft {
  states: { scene: ReactiveStimulus; valid: Answer[]; change?: ChangeKind }[];
  options: Answer[];
  kind: ScenarioKind;
  switched?: boolean;
  conflict?: boolean | null;
  announce?: ReactiveScenario['announce'];
  gate?: boolean;
}
export type Build = (g: Gen) => Draft;

/** Balanced random order: every item comes equally often, never three times in a row. */
class Deck<T> {
  private bag: T[] = [];
  private last: T[] = [];
  constructor(private r: Rng, private items: readonly T[], private copies = 2) {}
  next(fits: (x: T) => boolean = () => true): T {
    if (!this.bag.some(fits)) this.bag.push(...shuffle(this.r, Array.from({ length: this.copies }, () => this.items).flat()));
    const [a, b] = this.last;
    const third = (x: T) => this.items.length > 1 && x === a && a === b;
    let i = this.bag.findIndex((x) => fits(x) && !third(x));
    if (i < 0) {
      const other = shuffle(this.r, this.items).find((x) => fits(x) && !third(x));
      if (other !== undefined) return this.keep(other);
      i = this.bag.findIndex(fits);
    }
    if (i < 0) throw new Error('No item fits');
    return this.keep(this.bag.splice(i, 1)[0]!);
  }
  private keep(x: T) {
    this.last = [x, ...this.last].slice(0, 2);
    return x;
  }
}

const BLOCK = 10;
/** Tasks of any kind never come more than this many times in a row. */
const MAX_RUN = 4;

/** Random tools shared by the exercises. The same seed always gives the same training. */
export class Gen {
  readonly r: Rng;
  readonly dirs: Dir[];
  n = 0;
  /** Memory of one exercise: active rule, last priority and so on. */
  readonly memory = new Map<string, unknown>();
  private decks = new Map<string, Deck<unknown>>();
  private quotas = new Map<string, { left: boolean[]; run: number; last: boolean }>();
  constructor(readonly input: GeneratorInput, readonly book: Map<string, ReactiveAction>) {
    this.r = seeded(input.seed);
    this.dirs = input.profile.directions === 2 ? ['left', 'right'] : [...DIRS];
  }
  get profile() { return this.input.profile; }
  get level() { return this.input.level; }
  get ball() { return this.input.mode === 'ball'; }
  get foot() { return this.input.foot ?? 'both'; }

  draw<T>(name: string, items: readonly T[], fits?: (x: T) => boolean): T {
    const key = `${name}:${items.join()}`;
    let d = this.decks.get(key) as Deck<T> | undefined;
    if (!d) this.decks.set(key, (d = new Deck(this.r, items)) as Deck<unknown>);
    return d.next(fits);
  }
  /** True for about this share of tasks, counted over blocks of ten. */
  share(name: string, p: number): boolean {
    if (p <= 0) return false;
    if (p >= 1) return true;
    let q = this.quotas.get(name);
    if (!q) this.quotas.set(name, (q = { left: [], run: 0, last: false }));
    if (!q.left.length) {
      const yes = Math.floor(p * BLOCK) + (this.r() < (p * BLOCK) % 1 ? 1 : 0);
      q.left = shuffle(this.r, Array.from({ length: BLOCK }, (_, i) => i < yes));
    }
    let i = 0;
    if (q.run >= MAX_RUN - 1) i = Math.max(0, q.left.indexOf(!q.last));
    const x = q.left.splice(i, 1)[0]!;
    q.run = x === q.last ? q.run + 1 : 1;
    q.last = x;
    return x;
  }
  /** Number of changes inside one task. */
  changes() {
    if (!this.share('change', this.profile.change)) return 0;
    let n = 1;
    while (n < this.profile.sequence && this.r() < 0.4) n++;
    return n;
  }
  /** True when it is time to switch the rule. The first task sets it. */
  due(name: string) {
    const every = this.profile.ruleEvery;
    const at = this.memory.get(`${name}:at`) as number | undefined;
    if (at !== undefined && (!every || this.n < at)) return false;
    this.memory.set(`${name}:at`, every ? this.n + int(this.r, every[0], every[1]) : Infinity);
    return true;
  }
  rule(count: 2 | 3): { id: RuleId; switched: boolean } {
    const ids = (['A', 'B', 'C'] as const).slice(0, count);
    const old = this.memory.get('rule') as RuleId | undefined;
    if (!this.due('rule')) return { id: old!, switched: false };
    const id = this.draw('rule', ids, (x) => x !== old);
    this.memory.set('rule', id);
    return { id, switched: old !== undefined };
  }
  actions(need: Omit<ActionNeed, 'level'>) {
    return actionPool(this.input.actions ?? [], this.book, { ...need, level: this.profile.actionLevel }).map((x) => x.id);
  }
}

/** Changes closer than this cannot be noticed one by one. */
export const MIN_CHANGE_GAP = 250;
/** Shortest pause between two tasks with the ball, so the last touch can be finished. */
export const MIN_BALL_PAUSE = 500;
const SCREEN_DELAY: Record<Level, [number, number]> = { 1: [350, 650], 2: [350, 700], 3: [300, 700], 4: [250, 850], 5: [250, 950] };

/** Time to notice a signal and carry it out, in the player's own tempo. */
export const safeTime = (valid: Answer[], c: Calibration, book: Map<string, ReactiveAction>) =>
  c.readMs + (valid.length ? Math.max(...valid.map((v) => moveTime(v, c, book))) : Math.round(c.moveMs / 2));

export class ScenarioGenerator {
  readonly gen: Gen;
  private build: Build;
  constructor(readonly input: GeneratorInput) {
    this.gen = new Gen(input, actionBook(input.own));
    this.build = BUILDERS[input.exercise];
  }

  /** `scale` stretches or shortens the available time during a round. Safe limits still apply. */
  next(scale = 1): ReactiveScenario {
    const { gen: g, input: { exercise, level, profile: p, mode, calibration: c } } = this;
    const d = this.build(g);
    const ball = mode === 'ball';
    const last = d.states.at(-1)!;
    let at = 0;
    const states = d.states.map((s, i) => {
      if (i) at += this.delay(i, d.states[i - 1]!.valid);
      return { ...s, at };
    });
    const interval = between(g.r, p.interval[0], p.interval[1]) * 1000 * scale;
    const windowMs = Math.round(ball ? Math.max(interval * 0.7, ...states.map((s) => safeTime(s.valid, c, g.book)), safeTime(last.valid, c, g.book)) : p.windowMs * scale);
    // The gap before a signal varies, so its moment cannot be learned
    const calm = ball
      ? Math.max(MIN_BALL_PAUSE, (interval - windowMs) * between(g.r, 0.8, 1.2), d.gate ? between(g.r, 1200, 3800) : between(g.r, MIN_BALL_PAUSE, 1500))
      : d.gate ? between(g.r, 700, 2600) : between(g.r, 500, 1300);
    const n = g.n++;
    const announce = d.announce && { ...d.announce, ms: ball ? Math.max(3000, d.announce.ms * 1.6) : d.announce.ms };
    return {
      n, exercise, level, kind: d.kind, foreperiodMs: Math.round(calm), states, options: d.options, windowMs,
      // From a distance the signal has to wait for a glance, so it stays
      exposureMs: ball || !p.exposureMs ? null : Math.max(700, Math.round(p.exposureMs * scale)),
      switched: d.switched ?? false, conflict: d.conflict ?? null, gate: d.gate ?? false, ...(announce && { announce }),
    };
  }

  private delay(i: number, before: Answer[]) {
    const { gen: g, input: { level, mode, calibration: c } } = this;
    if (mode === 'screen') return Math.round(between(g.r, ...SCREEN_DELAY[level]));
    // Without sensors the start of the movement is only planned from the player's own estimate
    if (i > 1) return Math.round(safeTime(before, c, g.book) * between(g.r, 0.75, 1));
    return Math.round(level <= 2 ? c.readMs * between(g.r, 0.7, 1.1) : c.readMs + c.moveMs * between(g.r, 0.2, 0.55));
  }
}
