import { COLOR_SHAPE } from '@/config/actions';
import { levelConfig } from '@/config/levels';
import type { Play } from '@/engine/run';
import type { RuleBlock, Visual } from '@/engine/views';
import type { Shape, SignalColor } from '@/types';
import { pickVaried, type Rng } from '@/utils/rng';
import { announceRule, ballStream, introduceRules, switchTimer } from '../shared/stream';

export interface GoRule { go: Visual[]; noGo: Visual[] }
const s = (color: SignalColor, shape: Shape = COLOR_SHAPE[color]): Visual => ({ t: 'shape', color, shape });

export const GO_RULES: Record<'single' | 'multi' | 'combo' | 'dynamic', GoRule[]> = {
  single: [{ go: [s('green')], noGo: [s('red')] }],
  multi: [{ go: [s('green'), s('blue')], noGo: [s('red'), s('yellow')] }],
  // Neither color nor shape alone gives the answer
  combo: [{ go: [s('green', 'circle'), s('blue', 'triangle')], noGo: [s('green', 'triangle'), s('blue', 'circle')] }],
  dynamic: [
    { go: [s('green', 'circle'), s('blue', 'triangle')], noGo: [s('green', 'triangle'), s('blue', 'circle')] },
    { go: [s('green', 'triangle'), s('blue', 'circle')], noGo: [s('green', 'circle'), s('blue', 'triangle')] },
    { go: [s('green', 'circle'), s('green', 'triangle')], noGo: [s('blue', 'circle'), s('blue', 'triangle')] },
    { go: [s('blue', 'circle'), s('green', 'circle')], noGo: [s('blue', 'triangle'), s('green', 'triangle')] },
  ],
};

const goBlock = (rule: GoRule, title: RuleBlock['title']): RuleBlock => ({
  title,
  rows: [
    { signal: { t: 'pair', items: rule.go }, actions: ['GO'] },
    { signal: { t: 'pair', items: rule.noGo }, actions: ['NOGO'] },
  ],
});

export interface GoSignal { go: boolean; visual: Visual }
export function goSignal(r: Rng, rule: GoRule, noGoShare: number, history: GoSignal[]): GoSignal {
  // Never three forbidden signals in a row
  const lastTwoNoGo = history.length > 1 && history.slice(-2).every((h) => !h.go);
  const go = lastTwoNoGo || r() >= noGoShare;
  return { go, visual: pickVaried(r, go ? rule.go : rule.noGo, []) };
}

const LATE_MS = 350;

export const play: Play = async (run) => {
  const c = levelConfig('go-no-go', run.settings.level);
  const rules = GO_RULES[c.rule];
  let k = 0;
  await introduceRules(run, [goBlock(rules[0]!, 'goRule')]);
  const due = c.rule === 'dynamic' ? switchTimer(run, run.demo ? [6000, 7000] : [14000, 22000]) : () => false;
  const maybeSwitch = async () => {
    if (!due()) return false;
    k = (k + 1 + Math.floor(run.rng() * (rules.length - 1))) % rules.length;
    await announceRule(run, goBlock(rules[k]!, 'newRule'));
    return true;
  };

  if (run.settings.mode === 'ball') {
    await ballStream<GoSignal>(run, {
      every: c.ballEvery, showMs: c.ballShowMs, between: maybeSwitch,
      next: (h) => goSignal(run.rng, rules[k]!, c.noGoShare, h),
      view: (x) => ({ kind: 'signal', visual: x.visual }),
      review: (x) => ({ visual: x.visual, answer: { t: 'actions', ids: [x.go ? 'GO' : 'NOGO'] } }),
    });
    return;
  }

  const history: GoSignal[] = [];
  // A tap just after the time ran out is a late answer, already counted.
  let quietUntil = 0;
  run.watchStray((i) => {
    if (i.t === 'tap' && run.view.kind === 'go' && run.phase === 'stimulus' && run.now() >= quietUntil) run.record({ kind: 'falseTap' });
  });
  while (!history.length || run.now() + 1500 < run.roundEndsAt) {
    await maybeSwitch();
    run.show({ kind: 'go', visual: null }, 'stimulus');
    await run.wait(run.tempo(run.random(c.delay)));
    const signal = goSignal(run.rng, rules[k]!, c.noGoShare, history);
    history.push(signal);
    run.countSignal();
    run.show({ kind: 'go', visual: signal.visual }, 'stimulus');
    const onset = run.now();
    const pauses = run.pauses;
    const a = await run.input({ timeoutMs: run.tempo(c.windowMs), accept: (i) => i.t === 'tap', instant: true });
    if (signal.go) run.record(a ? { kind: 'correct', rt: run.pauses === pauses ? a.at - onset : undefined } : { kind: 'omission' });
    else run.record({ kind: a ? 'commission' : 'rejected' });
    quietUntil = run.now() + LATE_MS;
    if (a) {
      if (!signal.go) run.cue('bad');
      run.show({ kind: 'go', visual: null, flash: signal.go ? 'ok' : 'bad' }, 'feedback');
      await run.wait(250);
    }
  }
  run.watchStray(null);
};
