import { levelConfig } from '@/config/levels';
import type { Play } from '@/engine/run';
import type { RuleBlock, Visual } from '@/engine/views';
import type { SignalColor } from '@/types';
import { pickVaried } from '@/utils/rng';
import { COLOR_SHAPE } from '@/config/actions';
import { announceRule, ballStream, introduceRules, switchTimer } from '../shared/stream';

export const RULE_COLORS: SignalColor[] = ['green', 'red', 'blue', 'yellow'];
const RULE_ACTIONS = ['leftFoot', 'rightFoot', 'soleRoll', 'turn'];

/** Rule k shifts every meaning by k, so each switch changes all signals. */
export const ruleAction = (signal: number, rule: number, signals: number) => RULE_ACTIONS[(signal + rule) % signals]!;

const visual = (i: number, framed = false): Visual => ({ t: 'shape', color: RULE_COLORS[i]!, shape: COLOR_SHAPE[RULE_COLORS[i]!], framed });

export const ruleBlock = (rule: number, signals: number, title: RuleBlock['title'], framed = false): RuleBlock => ({
  title,
  rows: Array.from({ length: signals }, (_, i) => ({ signal: visual(i, framed), actions: [ruleAction(i, rule, signals)] })),
});

export const play: Play = async (run) => {
  const c = levelConfig('rule-switching', run.settings.level);
  const ids = Array.from({ length: c.signals }, (_, i) => i);
  let rule = 0;
  await introduceRules(
    run,
    c.cued
      ? [ruleBlock(0, c.signals, 'ruleA'), ruleBlock(1, c.signals, 'ruleB', true)]
      : [ruleBlock(0, c.signals, 'rules')],
  );
  const due = c.switchEveryMs ? switchTimer(run, run.demo ? [6000, 7000] : c.switchEveryMs) : () => false;

  await ballStream<{ i: number; rule: number }>(run, {
    every: c.every, showMs: c.showMs,
    between: async () => {
      if (!due()) return false;
      const step = c.ruleSets === 2 ? 1 : 1 + Math.floor(run.rng() * (c.ruleSets - 1));
      rule = (rule + step) % c.ruleSets;
      await announceRule(run, ruleBlock(rule, c.signals, 'newRule'));
      return true;
    },
    next: (h) => ({
      i: pickVaried(run.rng, ids, h.map((s) => s.i)),
      rule: c.cued ? (run.rng() < 0.5 ? 1 : 0) : rule,
    }),
    view: (s) => ({ kind: 'signal', visual: visual(s.i, c.cued && s.rule === 1) }),
    review: (s) => ({ visual: visual(s.i, c.cued && s.rule === 1), answer: { t: 'actions', ids: [ruleAction(s.i, s.rule, c.signals)] } }),
  });
};
