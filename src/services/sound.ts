import signalsUrl from '@/assets/audio/signals.bin?url';
import signals from '@/assets/audio/signals.json';
import type { Cue } from '@/engine/views';
import { Pack } from './pack';

/** Seconds after a signal starts before a voice may join in. */
const LEAD: Partial<Record<Cue, number>> = { go: 0.55, rest: 0.6, finish: 1, rule: 0.6, approach: 0.4 };

/** MP3 adds a few hundredths of a second of silence in front. A timer signal has to start on time, so it is skipped. */
const onsets = new WeakMap<AudioBuffer, number>();
function onset(b: AudioBuffer) {
  let sec = onsets.get(b);
  if (sec === undefined) {
    const first = b.getChannelData(0).findIndex((x) => Math.abs(x) > 0.004);
    sec = Math.max(0, first) / b.sampleRate;
    onsets.set(b, sec);
  }
  return sec;
}

class Sound {
  private ctx: AudioContext | null = null;
  readonly pack = new Pack(signalsUrl, signals);
  enabled = true;
  volume = 0.8;
  /** On an iPhone the signals are heard even with the ringer switch on silent. */
  overMute = true;
  private voiceFrom = 0;

  /** Browsers allow audio only after a tap, so every start button calls this. */
  unlock() {
    try {
      const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
      if (session) session.type = this.overMute ? 'playback' : 'ambient';
      if (!this.ctx) {
        this.ctx = new AudioContext({ latencyHint: 'interactive' });
        // A call or another app stops the audio. It comes back with the app or with the next tap
        const resume = () => document.visibilityState === 'visible' && this.wake();
        document.addEventListener('visibilitychange', resume);
        document.addEventListener('pointerup', resume);
      }
      this.wake();
    } catch {
      this.ctx = null;
    }
    this.pack.preload();
  }

  private wake() {
    if (this.ctx && this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
  }

  /** `delay` in seconds lets a timer place a signal exactly, ahead of its own tick. */
  play(cue: Cue, delay = 0) {
    const { ctx } = this;
    if (!ctx || !this.enabled || this.volume <= 0) return;
    this.wake();
    const at = ctx.currentTime + delay;
    this.voiceFrom = at + (LEAD[cue] ?? 0.2);
    const buffer = this.pack.buffers.get(cue);
    if (buffer) this.start(buffer, at);
    else this.beep(at, cue === 'go' || cue === 'finish' || cue === 'high' ? 1100 : 660);
  }

  /** Plays recordings one after another, after the signal that is sounding now. Returns a way to stop them. */
  sequence(buffers: AudioBuffer[]) {
    const { ctx } = this;
    if (!ctx || this.volume <= 0) return () => {};
    this.wake();
    let at = Math.max(ctx.currentTime, this.voiceFrom);
    const nodes = buffers.map((b) => {
      const node = this.start(b, at);
      at += b.duration - onset(b) + 0.03;
      return node;
    });
    return () => nodes.forEach((n) => n.stop());
  }
  get ready() {
    return this.ctx !== null;
  }

  private start(buffer: AudioBuffer, at: number) {
    const node = this.ctx!.createBufferSource();
    const gain = this.ctx!.createGain();
    node.buffer = buffer;
    gain.gain.value = this.volume;
    node.connect(gain).connect(this.ctx!.destination);
    node.start(at, onset(buffer));
    return node;
  }

  /** Stands in while the recordings are not loaded, so a timer is never silent. */
  private beep(at: number, f: number) {
    const osc = this.ctx!.createOscillator();
    const gain = this.ctx!.createGain();
    osc.type = 'triangle';
    osc.frequency.value = f;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(this.volume, at + 0.012);
    gain.gain.setValueAtTime(this.volume, at + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.18);
    osc.connect(gain).connect(this.ctx!.destination);
    osc.start(at);
    osc.stop(at + 0.2);
  }
}

export const sound = new Sound();
