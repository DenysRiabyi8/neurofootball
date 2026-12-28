import type { Lang } from '@/types';

const supported = () => typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined';

function voiceFor(lang: Lang) {
  if (!supported()) return undefined;
  const voices = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith(lang));
  return voices.find((v) => v.localService) ?? voices[0];
}

/** Reads short commands aloud. Without a voice for the language it stays silent: a foreign accent only confuses. */
export const speech = {
  enabled: true,
  lang: 'uk' as Lang,
  volume: 0.8,
  hasVoice: (lang: Lang) => voiceFor(lang) !== undefined,
  onVoices(cb: () => void) {
    if (!supported()) return () => {};
    speechSynthesis.addEventListener?.('voiceschanged', cb);
    return () => speechSynthesis.removeEventListener?.('voiceschanged', cb);
  },
  say(text: string) {
    const voice = this.enabled && this.volume > 0 ? voiceFor(this.lang) : undefined;
    if (!voice) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice;
    u.lang = voice.lang;
    u.rate = 1.1;
    u.volume = this.volume;
    speechSynthesis.speak(u);
  },
  stop() {
    if (supported()) speechSynthesis.cancel();
  },
};
