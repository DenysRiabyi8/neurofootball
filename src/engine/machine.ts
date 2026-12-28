export type Phase =
  | 'idle' | 'instructions' | 'setup' | 'countdown' | 'stimulus' | 'response'
  | 'feedback' | 'rest' | 'paused' | 'completed';

const ACTIVE: Phase[] = ['countdown', 'stimulus', 'response', 'feedback', 'rest'];

const ALLOWED: Record<Phase, Phase[]> = {
  idle: ['instructions', 'setup'],
  instructions: ['setup', 'idle'],
  setup: ['countdown', 'idle'],
  countdown: ['stimulus', 'response', 'paused', 'idle'],
  stimulus: ['response', 'feedback', 'rest', 'completed', 'paused', 'idle'],
  response: ['stimulus', 'feedback', 'rest', 'completed', 'paused', 'idle'],
  feedback: ['stimulus', 'response', 'rest', 'completed', 'paused', 'idle'],
  rest: ['countdown', 'paused', 'idle'],
  paused: ['idle'],
  completed: ['idle'],
};

export const isActive = (p: Phase) => ACTIVE.includes(p);

export class PhaseMachine {
  phase: Phase = 'idle';
  private resumeTo: Phase | null = null;

  can(next: Phase) {
    return ALLOWED[this.phase].includes(next);
  }

  to(next: Phase) {
    if (next === this.phase) return;
    if (!this.can(next)) throw new Error(`Illegal transition ${this.phase} -> ${next}`);
    if (next === 'paused') this.resumeTo = this.phase;
    this.phase = next;
  }

  resume() {
    if (this.phase !== 'paused' || !this.resumeTo) return false;
    this.phase = this.resumeTo;
    this.resumeTo = null;
    return true;
  }
}
