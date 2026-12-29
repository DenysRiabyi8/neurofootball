import { browserFrames, type FrameSource, Scheduler } from '@/engine/scheduler';
import type { Cue } from '@/engine/views';
import { isTimed, SessionMachine, type SessionPhase } from '@/reactive/core/machine';
import { countState, emptyShown, simulate } from './engine';
import { resolveRules, type SimulationRules } from './levels';
import { easeInside } from './progression';
import type { GameState, LevelState, Param, SimulationFeedback, SimulationItem, SimulationRound, TrainingSpaceProfile } from './types';

export interface SessionBlock { item: SimulationItem; state: LevelState; /** Seconds to get used to the task. They are not saved. */ familiarSec?: number }
export type SessionKind = 'training' | 'practice' | 'demo' | 'test';
export type SessionView =
  | { kind: 'empty' } | { kind: 'intro' } | { kind: 'visible' } | { kind: 'familiar' } | { kind: 'blank' } | { kind: 'self' }
  | { kind: 'count'; n: number }
  | { kind: 'game'; state: GameState; index: number; hidden: boolean; /** Grows when a situation starts again after a pause. */ turn: number }
  | { kind: 'rest'; left: number; total: number };

interface Options {
  blocks: SessionBlock[];
  kind: SessionKind;
  space: TrainingSpaceProfile;
  betweenSec: number;
  seed: number;
  /** A named problem makes the next round easier at once. */
  inside: boolean;
  checkView?: boolean;
  onCue?: (c: Cue) => void;
  frames?: FrameSource;
}
/** Time to walk from the phone to the ball. */
export const COUNT = { first: 8, next: 5 } as const;
export const SHORT_SEC = { demo: 60, practice: 40 } as const;

/** Runs one training. The clock and the phases are the same as in Reactive Football, the content comes from the engine. */
export class SoloSession {
  view: SessionView = { kind: 'empty' };
  block = 0;
  round = 0;
  practising = false;
  rules: SimulationRules;
  readonly rounds: SimulationRound[][];
  private machine = new SessionMachine();
  private clock: Scheduler;
  private listeners = new Set<() => void>();
  private version = 0;
  private waits = new Set<() => void>();
  private confirm: ((x: SimulationFeedback | null) => void) | null = null;
  private skipping = false;
  private replay = false;
  private seed: number;
  private from = 0;
  private length = 1;
  private ease: Param[][];

  constructor(readonly o: Options) {
    this.clock = new Scheduler(o.frames ?? browserFrames);
    this.rounds = o.blocks.map(() => []);
    this.ease = o.blocks.map(() => []);
    this.seed = o.seed >>> 0;
    this.rules = this.rulesOf(0);
  }
  private rulesOf(b: number) {
    const { item, state } = this.o.blocks[b]!;
    return resolveRules(item.scenario, state, item.settings, this.ease[b]);
  }
  private nextSeed = () => (this.seed = (Math.imul(this.seed, 1_664_525) + 1_013_904_223) >>> 0);

  get phase(): SessionPhase { return this.machine.phase; }
  get current() { return this.o.blocks[this.block]!; }
  get eased() { return this.ease[this.block]!; }
  now = () => this.clock.now();
  subscribe = (f: () => void) => {
    this.listeners.add(f);
    return () => void this.listeners.delete(f);
  };
  snapshot = () => this.version;
  private emit() {
    this.version++;
    for (const f of this.listeners) f();
  }
  private to(phase: SessionPhase, view: SessionView = this.view) {
    this.machine.to(phase);
    this.view = view;
    this.emit();
  }
  /** From 0 to 1 inside the current round. */
  share() {
    return this.view.kind === 'game' ? Math.min(1, (this.now() - this.from) / this.length) : 0;
  }
  private wait(ms: number) {
    return new Promise<void>((done) => {
      const end = () => {
        off();
        this.waits.delete(end);
        done();
      };
      const off = this.clock.after(ms, end);
      this.waits.add(end);
    });
  }
  private asked() {
    return new Promise<SimulationFeedback | null>((done) => {
      this.confirm = (x) => {
        this.confirm = null;
        done(x);
      };
    });
  }
  /** The button of a screen that waits for the player. */
  next = (self: SimulationFeedback | null = null) => {
    if (this.confirm) this.confirm(self);
    else if (this.phase === 'rest') this.flush();
  };
  private flush() {
    for (const end of [...this.waits]) end();
  }
  /** Leaves the round. What has been shown so far counts. */
  skipRound() {
    this.skipping = true;
    if (this.phase === 'paused') this.resume();
    if (isTimed(this.phase)) this.flush();
  }
  pause() {
    if (!isTimed(this.phase)) return;
    this.clock.pause();
    this.to('paused');
  }
  /** The interrupted situation starts from its beginning, so the player gets its full time. */
  resume() {
    if (!this.machine.resume()) return;
    this.clock.start();
    if (this.view.kind === 'game') {
      this.replay = true;
      this.flush();
    }
    this.emit();
  }
  stop() {
    this.clock.dispose();
    this.waits.clear();
    this.confirm = null;
    this.listeners.clear();
  }

  async play() {
    const { blocks, kind, checkView, betweenSec, inside } = this.o;
    this.clock.start();
    if (kind !== 'demo') {
      this.to('instructions', { kind: 'intro' });
      await this.asked();
    }
    if (checkView) {
      this.to('calibration', { kind: 'visible' });
      await this.asked();
    }
    for (let b = 0; b < blocks.length; b++) {
      this.block = b;
      this.round = 0;
      const { item, familiarSec } = this.current;
      this.rules = this.rulesOf(b);
      if (familiarSec) {
        this.practising = true;
        this.to('practice', { kind: 'familiar' });
        await this.asked();
        await this.countdown(COUNT.next);
        await this.runRound(this.nextSeed(), familiarSec);
        this.practising = false;
      }
      const short = kind === 'demo' || kind === 'practice' ? SHORT_SEC[kind] : null;
      for (const last = short ? 1 : item.settings.rounds; this.round < last; this.round++) {
        this.rules = this.rulesOf(b);
        await this.countdown(b === 0 && this.round === 0 ? COUNT.first : COUNT.next);
        const result = await this.runRound(this.nextSeed(), short ?? this.rules.roundSec);
        if (result && (kind === 'training' || kind === 'test')) {
          this.to('self', { kind: 'self' });
          this.o.onCue?.('rest');
          const self = await this.asked();
          if (self) result.self = self;
          if (inside && item.auto && kind === 'training') this.ease[b] = easeInside(self, this.ease[b]!);
        }
        if (result) this.rounds[b]!.push(result);
        const end = this.round === last - 1;
        const sec = end ? betweenSec : item.settings.restSec;
        if (!(end && b === blocks.length - 1) && sec) await this.rest(sec);
      }
    }
    this.to('completed', { kind: 'empty' });
    this.o.onCue?.('finish');
    this.clock.pause();
  }

  private async countdown(from: number) {
    this.skipping = false;
    this.to('setup', { kind: 'blank' });
    for (let n = from; n > 0 && !this.skipping; n--) {
      this.to('countdown', { kind: 'count', n });
      if (n <= 3) this.o.onCue?.('count');
      await this.wait(1000);
    }
    if (!this.skipping) this.o.onCue?.('go');
  }
  private async rest(sec: number) {
    this.skipping = false;
    this.to('rest', { kind: 'rest', left: sec, total: sec });
    let on = true;
    const over = this.wait(sec * 1000).then(() => (on = false));
    const from = this.now();
    const off = this.clock.onFrame(() => {
      const left = Math.max(0, Math.ceil(sec - (this.now() - from) / 1000));
      if (on && this.view.kind === 'rest' && left !== this.view.left) {
        this.view = { kind: 'rest', left, total: sec };
        this.emit();
      }
    });
    await over;
    off();
  }

  private async runRound(seed: number, sec: number): Promise<SimulationRound | null> {
    const list = simulate(this.rules, this.o.space, seed, sec * 1000);
    let shown = emptyShown();
    this.from = this.now();
    this.length = sec * 1000;
    this.to('active', { kind: 'blank' });
    for (let i = 0, turn = 0; i < list.length && !this.skipping; i++) {
      const state = list[i]!;
      const prev = list[i - 1] ?? null;
      const start = this.now();
      this.replay = false;
      this.view = { kind: 'game', state, index: i, hidden: false, turn };
      this.to('initial');
      if (prev && !turn) this.o.onCue?.(state.ball === prev.ball ? 'high' : 'double');
      if (!turn) shown = countState(shown, state, prev);
      const { flashMs } = this.rules;
      const hide = flashMs && state.ball && !this.practising && this.o.kind !== 'demo' && flashMs < state.ms ? this.clock.after(flashMs, () => {
        this.view = { kind: 'game', state, index: i, hidden: true, turn };
        this.emit();
      }) : null;
      await this.wait(state.ms);
      hide?.();
      this.to('active');
      if (this.replay && !this.skipping) {
        this.length += this.now() - start;
        turn++;
        i--;
      } else turn = 0;
    }
    const ms = Math.round(this.now() - this.from);
    return this.practising || !shown.situations ? null : { seed, ms, shown };
  }
}
