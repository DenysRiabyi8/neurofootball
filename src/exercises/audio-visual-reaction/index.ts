import { levelConfig } from '@/config/levels';
import type { Play } from '@/engine/run';
import type { RuleBlock, RuleTitle, Tone, Visual } from '@/engine/views';
import type { SignalColor } from '@/types';
import { pick, pickVaried } from '@/utils/rng';
import { colorVisual } from '../scan-colors';
import { type ChoiceTrial, choiceTrial } from '../shared/choice';
import { ballStream, introduceRules } from '../shared/stream';

const TONES: Tone[] = ['low', 'high', 'double'];
const COLORS: SignalColor[] = ['blue', 'yellow'];
const TONE_ACTIONS = ['stop', 'accelerate', 'turn'];
const SCREEN_ACTIONS = ['pass', 'feint'];

const sound = (tone: Tone): Visual => ({ t: 'sound', tone });
/** Shown instead of the tone, so the screen never gives the sound away. */
const LISTEN: Visual = { t: 'text', v: '♪' };

export const play: Play = async (run) => {
  const c = levelConfig('audio-visual-reaction', run.settings.level);
  const tones = TONES.slice(0, c.tones);
  const colors = COLORS.slice(0, c.visuals);
  // With priorities both channels answer with the same two actions, otherwise every signal has its own
  const screenActions = c.priority ? TONE_ACTIONS : SCREEN_ACTIONS;
  const options = [...new Set([...tones.map((_, i) => TONE_ACTIONS[i]!), ...colors.map((_, i) => screenActions[i]!)])];

  const toneRows = tones.map((t, i) => ({ signal: sound(t), actions: [TONE_ACTIONS[i]!] }));
  const screenRows = colors.map((k, i) => ({ signal: colorVisual(k), actions: [screenActions[i]!] }));
  const blocks: RuleBlock[] = c.priority
    ? [{ title: 'prioritySound', rows: toneRows }, { title: 'priorityScreen', rows: screenRows }]
    : [{ title: 'rules', rows: [...toneRows, ...screenRows] }];
  await introduceRules(run, blocks);

  const history: number[] = [];
  let count = 0;
  let priority: RuleTitle = 'prioritySound';
  let left = 0;

  const next = (): ChoiceTrial & { reviewSignal: Visual } => {
    if (c.simultaneous) {
      const t = pick(run.rng, tones.map((_, i) => i));
      // Conflicting pairs only when there is a priority to resolve them
      const v = c.priority ? 1 - t : pick(run.rng, colors.map((_, i) => i));
      const pair: Visual = { t: 'pair', items: [sound(tones[t]!), colorVisual(colors[v]!)] };
      if (c.priority) {
        if (left-- <= 0) {
          priority = priority === 'prioritySound' ? 'priorityScreen' : 'prioritySound';
          left = 1 + Math.floor(run.rng() * 4);
        }
        return {
          signal: colorVisual(colors[v]!), reviewSignal: pair, cue: tones[t], priority,
          answers: [priority === 'prioritySound' ? TONE_ACTIONS[t]! : TONE_ACTIONS[v]!],
        };
      }
      return { signal: colorVisual(colors[v]!), reviewSignal: pair, cue: tones[t], answers: [TONE_ACTIONS[t]!, SCREEN_ACTIONS[v]!] };
    }
    const all = tones.length + colors.length;
    let pool = Array.from({ length: all }, (_, i) => i);
    if (c.order === 'alternate') pool = pool.filter((i) => (count % 2 === 0) === i < tones.length);
    count++;
    const i = pickVaried(run.rng, pool, history);
    history.push(i);
    if (i < tones.length) return { signal: LISTEN, reviewSignal: sound(tones[i]!), cue: tones[i], answers: [TONE_ACTIONS[i]!] };
    const v = i - tones.length;
    return { signal: colorVisual(colors[v]!), reviewSignal: colorVisual(colors[v]!), answers: [SCREEN_ACTIONS[v]!] };
  };

  if (run.settings.mode === 'ball') {
    await ballStream(run, {
      every: c.ballEvery, showMs: c.ballShowMs, next,
      cue: (s) => s.cue ?? null,
      view: (s) => ({ kind: 'choice', signal: s.signal, options: [], need: 1, chosen: [], priority: s.priority }),
      review: (s) => ({ visual: s.reviewSignal, answer: { t: 'actions', ids: s.answers } }),
    });
    return;
  }
  let first = true;
  while (first || run.now() + 2500 < run.roundEndsAt) {
    first = false;
    await choiceTrial(run, next(), options, c);
  }
};
