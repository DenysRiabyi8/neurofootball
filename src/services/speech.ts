import voiceUrl from '@/assets/audio/voice-uk.bin?url';
import voice from '@/assets/audio/voice-uk.json';
import type { Lang } from '@/types';
import { Pack } from './pack';
import { sound } from './sound';

/** "8,5" is read as "eight and five", "9,0" as "nine". Other fractions were not recorded. */
const words = (text: string) => text.toLowerCase().replaceAll("'", '’')
  .replace(/(\d),0(?!\d)/g, '$1').replace(/(\d),5(?!\d)/g, '$1 і п’ять').replace(/(\d),(\d)/g, '$1#$2')
  .split(/[\s.,:!?…]+/).filter(Boolean);
const PHRASES = new Map(Object.keys(voice).map((k) => [words(k).join(' '), k]));
const LONGEST = Math.max(...[...PHRASES.keys()].map((k) => k.split(' ').length));

/** Recordings that together say the text, longest first. Null when a part of it was never recorded. */
export function recorded(text: string): string[] | null {
  const list = words(text);
  const out: string[] = [];
  for (let i = 0; i < list.length; ) {
    let n = Math.min(LONGEST, list.length - i);
    while (n && !PHRASES.has(list.slice(i, i + n).join(' '))) n--;
    if (!n) return null;
    out.push(PHRASES.get(list.slice(i, i + n).join(' '))!);
    i += n;
  }
  return out.length ? out : null;
}

const supported = () => typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined';

function voiceFor(lang: Lang) {
  if (!supported()) return undefined;
  const voices = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith(lang));
  return voices.find((v) => v.localService) ?? voices[0];
}

/** Commands later than this only confuse. */
const LATE = 1500;
let turn = 0;
let silence = () => {};

/**
 * Says short commands. Ukrainian ones are recorded and work on every phone.
 * Own names and English use the voice of the device. Without one they stay silent: a foreign accent only confuses.
 */
export const speech = {
  enabled: true,
  lang: 'uk' as Lang,
  volume: 0.8,
  pack: new Pack(voiceUrl, voice),
  hasVoice: (lang: Lang) => lang === 'uk' || voiceFor(lang) !== undefined,
  onVoices(cb: () => void) {
    if (!supported()) return () => {};
    speechSynthesis.addEventListener?.('voiceschanged', cb);
    return () => speechSynthesis.removeEventListener?.('voiceschanged', cb);
  },
  say(text: string) {
    if (!this.enabled || this.volume <= 0) return;
    this.stop();
    const names = this.lang === 'uk' ? recorded(text) : null;
    if (!names || !sound.ready) return this.read(text);
    const mine = turn;
    const asked = Date.now();
    void Promise.all(names.map((n) => this.pack.get(n))).then((buffers) => {
      if (mine !== turn || Date.now() - asked > LATE) return;
      if (buffers.every((b) => b !== null)) silence = sound.sequence(buffers);
      else this.read(text);
    });
  },
  read(text: string) {
    const v = voiceFor(this.lang);
    if (!v) return;
    const u = new SpeechSynthesisUtterance(text);
    u.voice = v;
    u.lang = v.lang;
    u.rate = 1.1;
    u.volume = this.volume;
    speechSynthesis.speak(u);
  },
  stop() {
    turn++;
    silence();
    silence = () => {};
    if (supported()) speechSynthesis.cancel();
  },
};
