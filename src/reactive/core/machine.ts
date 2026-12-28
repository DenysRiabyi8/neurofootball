export const SESSION_PHASES = [
  'idle', 'instructions', 'calibration', 'practice', 'setup', 'countdown', 'initial', 'active', 'change', 'response', 'feedback', 'rest', 'self', 'paused', 'completed',
] as const;
export type SessionPhase = (typeof SESSION_PHASES)[number];

/** Phases with a running clock. Only these can be paused. */
const TIMED: SessionPhase[] = ['countdown', 'initial', 'active', 'change', 'response', 'feedback', 'rest'];
const ROUND_END: SessionPhase[] = ['self', 'rest', 'setup', 'practice', 'completed', 'paused', 'idle'];

const ALLOWED: Record<SessionPhase, SessionPhase[]> = {
  idle: ['instructions', 'setup'],
  instructions: ['calibration', 'practice', 'setup', 'idle'],
  calibration: ['practice', 'setup', 'idle'],
  practice: ['setup', 'idle'],
  setup: ['countdown', 'idle'],
  countdown: ['active', ...ROUND_END],
  active: ['initial', ...ROUND_END],
  initial: ['active', 'change', 'response', 'feedback', ...ROUND_END],
  change: ['active', 'response', 'feedback', ...ROUND_END],
  response: ['active', 'change', 'feedback', ...ROUND_END],
  feedback: ['active', ...ROUND_END],
  rest: ['setup', 'countdown', 'practice', 'paused', 'idle'],
  self: ['rest', 'setup', 'practice', 'completed', 'idle'],
  paused: ['idle'],
  completed: ['idle'],
};
export const isTimed = (p: SessionPhase) => TIMED.includes(p);

export class SessionMachine {
  phase: SessionPhase = 'idle';
  private back: SessionPhase | null = null;
  can(next: SessionPhase) {
    return ALLOWED[this.phase].includes(next);
  }
  to(next: SessionPhase) {
    if (next === this.phase) return;
    if (!this.can(next)) throw new Error(`Illegal transition ${this.phase} -> ${next}`);
    if (next === 'paused') this.back = this.phase;
    this.phase = next;
  }
  resume() {
    if (this.phase !== 'paused' || !this.back) return false;
    this.phase = this.back;
    this.back = null;
    return true;
  }
}
