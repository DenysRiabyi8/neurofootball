import type { Cue } from '@/engine/views';
import { browserFrames, type FrameSource, Scheduler } from '@/engine/scheduler';
import { isTimed, SessionMachine, type SessionPhase } from './machine';
import { countTask, emptyCounts, summariseTrials } from './scoring';
import type { Answer, AssessmentBlockId, Level, ReactiveExerciseId, ReactiveMode, ReactiveRoundResult, ReactiveScenario, ReactiveSelfAssessment, ReactiveStimulus, TrialRecord } from './types';

export interface ScenarioSource { next(scale?: number): ReactiveScenario }
export interface SessionBlock {
  exercise: ReactiveExerciseId | AssessmentBlockId;
  level: Level;
  rounds: number;
  /** A round ends after this time or number of tasks. */
  amount: { sec: number } | { trials: number };
  restSec: number;
  /** Rest before the next exercise. */
  betweenSec?: number;
  /** Tasks that are explained and not counted. */
  practice?: number;
  /** The available time follows the answers during a round. */
  adaptive?: boolean;
  source: (seed: number, practice: boolean) => ScenarioSource;
}
/** `demo` waits for the answer, `practice` explains mistakes, `test` gives no feedback. */
export type SessionKind = 'training' | 'practice' | 'demo' | 'test';

export type SessionView =
  | { kind: 'empty' }
  | { kind: 'intro' } | { kind: 'visible' } | { kind: 'familiar' }
  | { kind: 'count'; n: number }
  | { kind: 'blank' }
  | { kind: 'announce'; announce: NonNullable<ReactiveScenario['announce']> }
  | { kind: 'scene'; scene: ReactiveStimulus; options: Answer[]; hidden: boolean; given: Answer | null; valid: Answer[]; verdict: 'right' | 'wrong' | 'missed' | 'held' | null; changed: boolean }
  | { kind: 'rest'; left: number; total: number }
  | { kind: 'self' };

interface Options {
  blocks: SessionBlock[];
  mode: ReactiveMode;
  kind: SessionKind;
  seed: number;
  /** Ask whether the signals can be seen from the training place. */
  checkView?: boolean;
  onCue?: (c: Cue) => void;
  frames?: FrameSource;
}

/** A faster answer cannot be a reaction to what has just appeared. */
export const FASTEST_MS = 150;
const DEMO_WINDOW = 20_000;
const COUNT = { ball: 8, ballNext: 5, screen: 3 };
/** A round gives the time back to the player when accuracy falls. */
const ADAPT = { every: 4, look: 8, up: 0.88, down: 0.7, min: 0.75, max: 1.3 };

/** Runs a training from the first instruction to the last round. One clock drives everything, so nothing can pile up. */
export class ReactiveSession {
  view: SessionView = { kind: 'empty' };
  /** The gate shows how much of the run-up is left. */
  gate: { from: number; to: number } | null = null;
  /** Answer buttons of the current task. `early` means they give nothing away before the signal. */
  pad: { options: Answer[]; early: boolean } = { options: [], early: true };
  block = 0;
  round = 0;
  practising = false;
  /** Finished rounds of every block. */
  readonly rounds: ReactiveRoundResult[][];
  private machine = new SessionMachine();
  private clock: Scheduler;
  private listeners = new Set<() => void>();
  private version = 0;
  private waits = new Set<() => void>();
  private confirm: ((x: ReactiveSelfAssessment | null) => void) | null = null;
  private onTap: ((a: Answer, at: number) => void) | null = null;
  private skipping = false;
  private seeds: () => number;
  private roundFrom = 0;
  private tasks = 0;

  constructor(readonly o: Options) {
    this.clock = new Scheduler(o.frames ?? browserFrames);
    this.rounds = o.blocks.map(() => []);
    let s = o.seed >>> 0;
    this.seeds = () => (s = (Math.imul(s, 1_664_525) + 1_013_904_223) >>> 0);
  }

  get phase(): SessionPhase { return this.machine.phase; }
  get current() { return this.o.blocks[this.block]!; }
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
    const { amount } = this.current;
    if (!isTimed(this.phase) || this.phase === 'countdown' || this.phase === 'rest') return 0;
    return Math.min(1, 'sec' in amount ? (this.now() - this.roundFrom) / (amount.sec * 1000) : this.tasks / (this.practising ? this.current.practice! : amount.trials));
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
    return new Promise<ReactiveSelfAssessment | null>((done) => {
      this.confirm = (x) => {
        this.confirm = null;
        done(x);
      };
    });
  }
  /** The button of a screen that waits for the player. */
  next = (self: ReactiveSelfAssessment | null = null) => {
    if (this.confirm) this.confirm(self);
    else if (this.phase === 'rest') this.flush();
  };
  private flush() {
    for (const end of [...this.waits]) end();
  }
  /** Leaves the round. What has been done so far counts. */
  skipRound() {
    if (this.phase === 'paused') this.resume();
    if (!isTimed(this.phase)) return;
    this.skipping = true;
    this.flush();
  }
  pause() {
    if (!isTimed(this.phase)) return;
    this.clock.pause();
    this.to('paused');
  }
  resume() {
    if (!this.machine.resume()) return;
    this.clock.start();
    this.emit();
  }
  stop() {
    this.clock.dispose();
    this.waits.clear();
    this.confirm = null;
    this.onTap = null;
    this.listeners.clear();
  }
  answer(a: Answer, timestamp: number) {
    this.onTap?.(a, this.clock.toActive(timestamp));
  }

  async play() {
    const { blocks, kind, mode, checkView } = this.o;
    this.clock.start();
    if (kind === 'training' || kind === 'test') {
      this.to('instructions', { kind: 'intro' });
      await this.asked();
    }
    if (mode === 'ball' && checkView) {
      this.to('calibration', { kind: 'visible' });
      await this.asked();
    }
    for (let b = 0; b < blocks.length; b++) {
      this.block = b;
      this.round = 0;
      const block = this.current;
      if (block.practice) {
        this.practising = true;
        this.to('practice', { kind: 'familiar' });
        await this.asked();
        await this.countdown(COUNT.screen);
        await this.runRound(block, block.practice, block.source(this.seeds(), true), 0);
        this.practising = false;
      }
      for (; this.round < block.rounds; this.round++) {
        const first = b === 0 && this.round === 0;
        await this.countdown(mode === 'screen' ? COUNT.screen : first ? COUNT.ball : COUNT.ballNext);
        const seed = this.seeds();
        const result = await this.runRound(block, 'trials' in block.amount ? block.amount.trials : null, block.source(seed, false), seed);
        if (result && mode === 'ball' && kind === 'training') {
          this.to('self', { kind: 'self' });
          this.o.onCue?.('rest');
          const self = await this.asked();
          if (self) result.self = self;
        }
        if (result) this.rounds[b]!.push(result);
        const last = b === blocks.length - 1 && this.round === block.rounds - 1;
        const sec = this.round === block.rounds - 1 ? (block.betweenSec ?? block.restSec) : block.restSec;
        if (!last && sec) await this.rest(sec);
      }
    }
    this.gate = null;
    this.to('completed', { kind: 'empty' });
    this.o.onCue?.('finish');
    this.clock.pause();
  }

  private async countdown(from: number) {
    this.skipping = false;
    this.gate = null;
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
    if (this.o.mode === 'screen') this.o.onCue?.('rest');
    this.to('rest', { kind: 'rest', left: sec, total: sec });
    let go = true;
    const over = this.wait(sec * 1000).then(() => (go = false));
    const from = this.now();
    const off = this.clock.onFrame(() => {
      const left = Math.max(0, Math.ceil(sec - (this.now() - from) / 1000));
      if (go && this.view.kind === 'rest' && left !== this.view.left) {
        this.view = { kind: 'rest', left, total: sec };
        this.emit();
      }
    });
    await over;
    off();
  }

  private async runRound(block: SessionBlock, trials: number | null, source: ScenarioSource, seed: number): Promise<ReactiveRoundResult | null> {
    const records: TrialRecord[] = [];
    let counts = emptyCounts();
    let scale = 1;
    const from = (this.roundFrom = this.now());
    const limit = 'sec' in block.amount ? block.amount.sec * 1000 : Infinity;
    this.tasks = 0;
    this.to('active', { kind: 'blank' });
    while (!this.skipping && (trials === null ? this.now() - from < limit : this.tasks < trials)) {
      const s = source.next(scale);
      const record = await this.trial(s);
      this.tasks++;
      // A task that was cut off is not a mistake
      if (this.skipping) break;
      counts = countTask(counts, s);
      if (record) records.push(record);
      if (block.adaptive && records.length >= ADAPT.look && records.length % ADAPT.every === 0) {
        const share = records.slice(-ADAPT.look).filter((r) => r.correct).length / ADAPT.look;
        scale = Math.min(ADAPT.max, Math.max(ADAPT.min, scale * (share >= ADAPT.up ? 0.94 : share < ADAPT.down ? 1.08 : 1)));
      }
    }
    this.gate = null;
    if (!counts.tasks || this.practising) return null;
    return { seed, ms: Math.round(this.now() - from), counts, metrics: this.o.mode === 'screen' ? summariseTrials(records) : null };
  }

  private async trial(s: ReactiveScenario): Promise<TrialRecord | null> {
    const { mode, kind } = this.o;
    const screen = mode === 'screen';
    const slow = kind === 'demo';
    const same = s.options.join() === this.pad.options.join();
    this.pad = { options: s.options, early: !s.options.some((o) => o.includes('+')) && (same || !!s.announce || this.tasks === 0) };
    if (s.announce) {
      this.gate = null;
      this.to('active', { kind: 'announce', announce: s.announce });
      this.o.onCue?.('rule');
      await this.wait(slow ? s.announce.ms * 1.5 : s.announce.ms);
      if (this.skipping) return null;
    }
    this.to('active', { kind: 'blank' });
    const windowMs = slow && screen ? DEMO_WINDOW : s.windowMs;
    if (s.gate) this.gate = { from: this.now(), to: this.now() + s.foreperiodMs + (slow && screen ? s.windowMs : windowMs) };
    this.emit();
    await this.wait(s.foreperiodMs);
    if (this.skipping) return null;

    let index = 0;
    let onset = this.now();
    /** First answer to every state. */
    const taps: ({ a: Answer; at: number } | undefined)[] = [];
    const onsets: number[] = [];
    let finish: () => void = () => {};
    const show = (hidden = false) => {
      const st = s.states[index]!;
      this.view = { kind: 'scene', scene: st.scene, options: s.options, hidden, given: taps[index]?.a ?? null, valid: st.valid, verdict: null, changed: index > 0 };
    };
    if (screen) {
      this.onTap = (a, at) => {
        let i = index;
        if (at - onset < FASTEST_MS) i--;
        if (i < 0 || taps[i]) return;
        taps[i] = { a, at };
        if (i === index && index === s.states.length - 1) finish();
        else if (i === index) {
          show();
          this.to('response');
        }
      };
    }
    for (index = 0; index < s.states.length; index++) {
      onset = onsets[index] = this.now();
      show();
      this.to(index ? 'change' : 'initial');
      if (!screen) this.o.onCue?.(index ? 'double' : 'high');
      const last = index === s.states.length - 1;
      const st = s.states[index]!;
      const kept = index > 0 && taps[index - 1] && st.valid.includes(taps[index - 1]!.a);
      const ms = last ? (kept && screen ? Math.min(900, windowMs) : slow && !st.valid.length ? s.windowMs : windowMs) : s.states[index + 1]!.at - st.at;
      const hide = s.exposureMs !== null && last && !slow && s.exposureMs < ms ? this.clock.after(s.exposureMs, () => {
        show(true);
        this.emit();
      }) : null;
      const over = this.wait(ms);
      finish = () => this.flush();
      await over;
      hide?.();
      if (this.skipping) break;
    }
    this.onTap = null;
    if (this.skipping || !screen) return null;
    this.gate = null;

    const end = s.states.length - 1;
    const { valid, scene } = s.states[end]!;
    const tap = taps[end];
    const before = taps.slice(0, end).some(Boolean);
    const lastTap = taps.slice(0, end).findLast(Boolean);
    const kept = !tap && !!lastTap && valid.includes(lastTap.a);
    const right = tap ? valid.includes(tap.a) : valid.length === 0 || kept;
    const missed = !tap && !kept && valid.length > 0;
    const record: TrialRecord = {
      kind: s.kind, correct: right, rt: tap && right ? Math.round(tap.at - onsets[end]!) : null, missed,
      commission: s.kind === 'nogo' && !!tap,
      changeError: end > 0 && !!tap && !right && (!valid.length || s.states.slice(0, end).some((x) => x.valid.includes(tap.a))),
      before, switched: s.switched, conflict: s.conflict,
    };
    if (kind === 'test' && !this.practising) {
      this.to('feedback', { kind: 'blank' });
      await this.wait(150);
      return record;
    }
    const verdict = right ? (valid.length ? 'right' : 'held') : missed ? 'missed' : 'wrong';
    if (right) this.o.onCue?.('ok');
    else this.o.onCue?.('bad');
    this.to('feedback', { kind: 'scene', scene, options: s.options, hidden: false, given: tap?.a ?? (kept ? lastTap!.a : null), valid, verdict, changed: end > 0 });
    await this.wait(kind === 'demo' ? 1700 : kind === 'practice' || this.practising ? (right ? 600 : 1400) : right ? 260 : 700);
    return record;
  }
}
