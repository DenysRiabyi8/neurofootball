import type { ExerciseSettings, RoundResult, ScoreSource, TrialResult, UserPreferences } from '@/types';
import { between, type Rng } from '@/utils/rng';
import { isActive, type Phase, PhaseMachine } from './machine';
import { browserFrames, type FrameSource, Scheduler } from './scheduler';
import type { Cue, Input, Speech, View } from './views';

export interface RunOptions {
  settings: ExerciseSettings;
  prefs: Pick<UserPreferences, 'colorActions' | 'enabledActions' | 'trackingSpeed'>;
  rng?: Rng;
  frames?: FrameSource;
  demo?: boolean;
  onCue?: (cue: Cue) => void;
  onSay?: (speech: Speech) => void;
}

export interface Answer { input: Input; at: number }

export type Play = (run: Run) => Promise<void>;

/** Ignores the second half of a double tap that lands on the next question. */
const ARM_MS = 220;

/**
 * Everything an exercise needs: time, input, views, scoring.
 * Exercises are plain async functions, so the same code runs in the app and in tests.
 */
export class Run {
  readonly clock: Scheduler;
  readonly machine = new PhaseMachine();
  readonly rng: Rng;
  readonly settings: ExerciseSettings;
  readonly prefs: RunOptions['prefs'];
  readonly demo: boolean;
  readonly rounds: RoundResult[] = [];

  view: View = { kind: 'blank' };
  /** Stage size in CSS pixels, provided by the UI. */
  stage = { w: 390, h: 844 };
  trackingSpeed: number;
  pauses = 0;
  version = 0;
  /** Current task of an attempts-based exercise, for the progress bar. */
  attempt = 0;

  private trials: TrialResult[] = [];
  private signals = 0;
  private source: ScoreSource = 'measured';
  private roundStart = 0;
  private roundEnd = Infinity;
  private waiting: { resolve: (a: Answer | null) => void; armedAt: number; accept?: (i: Input) => boolean } | null = null;
  private listeners = new Set<() => void>();
  private stopped = false;
  private onStray: ((i: Input) => void) | null = null;

  constructor(private opts: RunOptions) {
    this.clock = new Scheduler(opts.frames ?? browserFrames);
    this.rng = opts.rng ?? Math.random;
    this.settings = opts.settings;
    this.prefs = opts.prefs;
    this.demo = !!opts.demo;
    this.trackingSpeed = opts.prefs.trackingSpeed;
  }

  // Store interface for useSyncExternalStore
  subscribe = (cb: () => void) => {
    this.listeners.add(cb);
    return () => void this.listeners.delete(cb);
  };
  snapshot = () => this.version;
  private emit() {
    this.version++;
    for (const l of this.listeners) l();
  }

  get phase(): Phase {
    return this.machine.phase;
  }

  show(view: View, phase?: Phase) {
    this.view = view;
    if (phase) this.machine.to(phase);
    this.emit();
  }

  to(phase: Phase) {
    this.machine.to(phase);
    this.emit();
  }

  // Time
  now() {
    return this.clock.now();
  }
  /** Tempo-adjusted duration. */
  tempo(ms: number) {
    return ms / this.settings.speed;
  }
  wait(ms: number) {
    return this.waitUntil(this.now() + ms);
  }
  waitUntil(time: number) {
    return new Promise<void>((resolve) => this.clock.at(time, resolve));
  }
  random([min, max]: readonly [number, number]) {
    return between(this.rng, min, max);
  }
  get roundEndsAt() {
    return this.roundEnd;
  }
  get roundStartedAt() {
    return this.roundStart;
  }

  /** Restarts the round timer, so reading the rules does not use up training time. */
  beginTimer() {
    this.roundStart = this.now();
    this.roundEnd = this.roundStart + this.settings.amount * 1000;
  }

  // Input
  send(input: Input, ts: number = performance.now()) {
    if (!isActive(this.phase)) return;
    const w = this.waiting;
    if (!w || (w.accept && !w.accept(input))) {
      this.onStray?.(input);
      return;
    }
    const at = this.clock.toActive(ts);
    if (at < w.armedAt) return;
    this.waiting = null;
    w.resolve({ input, at });
  }

  /** Waits for one accepted input. Resolves with null on timeout. */
  input(opts: { timeoutMs?: number; accept?: (i: Input) => boolean; instant?: boolean } = {}) {
    return new Promise<Answer | null>((resolve) => {
      const entry = { resolve, armedAt: this.now() + (opts.instant ? 0 : ARM_MS), accept: opts.accept };
      this.waiting = entry;
      if (opts.timeoutMs !== undefined) {
        this.clock.after(opts.timeoutMs, () => {
          if (this.waiting !== entry) return;
          this.waiting = null;
          resolve(null);
        });
      }
    });
  }

  /** Taps that arrive when nothing is being asked, e.g. before the signal. */
  watchStray(cb: ((i: Input) => void) | null) {
    this.onStray = cb;
  }

  cue(cue: Cue) {
    this.opts.onCue?.(cue);
  }
  say(speech: Speech) {
    this.opts.onSay?.(speech);
  }

  // Scoring
  record(trial: Omit<TrialResult, 'score' | 'max'> & Partial<Pick<TrialResult, 'score' | 'max'>>) {
    const good = trial.kind === 'correct' || trial.kind === 'rejected';
    this.trials.push({ score: good ? 1 : 0, max: trial.kind === 'falseTap' ? 0 : 1, ...trial });
  }
  countSignal(n = 1) {
    this.signals += n;
  }
  setSource(source: ScoreSource) {
    this.source = source;
  }

  // Life cycle
  async play(play: Play) {
    const { rounds, restSec } = this.settings;
    this.to('setup');
    this.clock.start();
    for (let r = 0; r < rounds; r++) {
      for (let n = 3; n > 0; n--) {
        this.show({ kind: 'countdown', n }, 'countdown');
        this.cue('count');
        await this.wait(1000);
      }
      this.cue('go');
      this.trials = [];
      this.signals = 0;
      this.source = 'measured';
      this.attempt = 0;
      this.beginTimer();
      this.show({ kind: 'blank' }, 'stimulus');
      await play(this);
      this.onStray = null;
      this.rounds.push({ trials: this.trials, signals: this.signals, source: this.source, durationMs: this.now() - this.roundStart });
      if (r < rounds - 1 && restSec > 0) {
        const untilMs = this.now() + restSec * 1000;
        this.say({ t: 'phrase', id: 'rest' });
        this.show({ kind: 'rest', untilMs, round: r + 1, rounds }, 'rest');
        await this.input({ timeoutMs: restSec * 1000, accept: (i) => i.t === 'confirm' });
      } else if (r < rounds - 1) {
        this.show({ kind: 'blank' }, 'rest');
      }
    }
    this.cue('finish');
    this.to('completed');
    this.clock.pause();
  }

  pause() {
    if (!isActive(this.phase)) return;
    this.pauses++;
    this.clock.pause();
    this.to('paused');
  }

  resume() {
    if (!this.machine.resume()) return;
    this.clock.start();
    this.emit();
  }

  /** Stops every timer. A running exercise simply never continues. */
  stop() {
    if (this.stopped) return;
    this.stopped = true;
    this.waiting = null;
    this.onStray = null;
    this.clock.dispose();
    this.listeners.clear();
  }
}
