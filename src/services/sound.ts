import type { Cue } from '@/engine/views';

interface Note { f: number; at: number; len: number; type?: OscillatorType; gain?: number; to?: number }

const CUES: Record<Cue, Note[]> = {
  scan: [{ f: 880, at: 0, len: 0.14, type: 'triangle' }],
  count: [{ f: 520, at: 0, len: 0.09 }],
  go: [{ f: 784, at: 0, len: 0.26, type: 'triangle' }],
  ok: [{ f: 660, at: 0, len: 0.08, gain: 0.5 }, { f: 990, at: 0.08, len: 0.12, gain: 0.5 }],
  bad: [{ f: 220, at: 0, len: 0.18, gain: 0.5 }],
  rule: [{ f: 587, at: 0, len: 0.12, type: 'triangle' }, { f: 784, at: 0.15, len: 0.12, type: 'triangle' }, { f: 587, at: 0.3, len: 0.18, type: 'triangle' }],
  approach: [{ f: 700, at: 0, len: 0.12, type: 'triangle' }, { f: 700, at: 0.2, len: 0.2, type: 'triangle' }],
  finish: [{ f: 523, at: 0, len: 0.12, gain: 0.6 }, { f: 659, at: 0.12, len: 0.12, gain: 0.6 }, { f: 784, at: 0.24, len: 0.28, gain: 0.6 }],
  low: [{ f: 260, at: 0, len: 0.4, type: 'triangle' }],
  high: [{ f: 1150, at: 0, len: 0.4, type: 'triangle' }],
  double: [{ f: 620, at: 0, len: 0.13, type: 'square', gain: 0.45 }, { f: 620, at: 0.22, len: 0.13, type: 'square', gain: 0.45 }],
  rise: [{ f: 400, to: 900, at: 0, len: 0.4, type: 'triangle' }],
};

class Sound {
  private ctx: AudioContext | null = null;
  enabled = true;
  volume = 0.8;

  /** Browsers allow audio only after a tap, so every start button calls this. */
  unlock() {
    try {
      this.ctx ??= new AudioContext({ latencyHint: 'interactive' });
      if (this.ctx.state !== 'running') void this.ctx.resume();
    } catch {
      this.ctx = null;
    }
  }

  /** `delay` in seconds lets a timer place a signal exactly, ahead of its own tick. */
  play(cue: Cue, delay = 0) {
    const { ctx } = this;
    if (!ctx || !this.enabled || this.volume <= 0) return;
    if (ctx.state !== 'running') void ctx.resume();
    for (const n of CUES[cue]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = ctx.currentTime + delay + n.at;
      const peak = this.volume * (n.gain ?? 0.9);
      osc.type = n.type ?? 'sine';
      osc.frequency.setValueAtTime(n.f, t);
      if (n.to) osc.frequency.linearRampToValueAtTime(n.to, t + n.len);
      // Short ramps instead of clicks
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(peak, t + 0.012);
      gain.gain.setValueAtTime(peak, t + n.len - 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + n.len);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + n.len + 0.02);
    }
  }
}

export const sound = new Sound();
