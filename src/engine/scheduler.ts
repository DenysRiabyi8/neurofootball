export interface FrameSource {
  request(cb: (ts: number) => void): number;
  cancel(id: number): void;
}

export const browserFrames: FrameSource = {
  request: (cb) => requestAnimationFrame(cb),
  cancel: (id) => cancelAnimationFrame(id),
};

interface Task { at: number; run: () => void }

/** Longest step the physics may take after a dropped frame. */
const MAX_STEP = 50;

/**
 * One requestAnimationFrame loop with a pausable clock.
 * Deadlines are absolute, so late frames never add up to drift.
 */
export class Scheduler {
  private active = 0;
  private last: number | null = null;
  private handle: number | null = null;
  private tasks = new Set<Task>();
  private frameCbs = new Set<(dt: number) => void>();
  private disposed = false;

  constructor(private frames: FrameSource = browserFrames) {}

  /** Training time at the current frame, pauses excluded. */
  now() {
    return this.active;
  }

  /** Converts a performance.now() style timestamp into training time. */
  toActive(ts: number) {
    return this.last === null ? this.active : this.active + (ts - this.last);
  }

  get running() {
    return this.handle !== null;
  }

  start() {
    if (this.disposed || this.handle !== null) return;
    this.last = null;
    this.handle = this.frames.request(this.tick);
  }

  pause() {
    if (this.handle !== null) this.frames.cancel(this.handle);
    this.handle = null;
    this.last = null;
  }

  dispose() {
    this.pause();
    this.disposed = true;
    this.tasks.clear();
    this.frameCbs.clear();
  }

  at(time: number, run: () => void) {
    const task = { at: time, run };
    this.tasks.add(task);
    return () => void this.tasks.delete(task);
  }

  after(ms: number, run: () => void) {
    return this.at(this.active + ms, run);
  }

  onFrame(cb: (dt: number) => void) {
    this.frameCbs.add(cb);
    return () => void this.frameCbs.delete(cb);
  }

  private tick = (ts: number) => {
    const dt = this.last === null ? 0 : Math.max(0, ts - this.last);
    this.last = ts;
    this.active += dt;
    this.handle = this.frames.request(this.tick);
    for (const cb of [...this.frameCbs]) cb(Math.min(dt, MAX_STEP));
    const due = [...this.tasks].filter((t) => t.at <= this.active + 1).sort((a, b) => a.at - b.at);
    for (const t of due) if (this.tasks.delete(t)) t.run();
  };
}
