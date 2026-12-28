import type { Build, Gen } from '../core/generator';
import { act } from '../core/actions';
import type { Answer, ReactiveRule, RuleId } from '../core/types';
import { sorted } from './shared';

const SIGNALS = ['green', 'red', 'blue', 'yellow'] as const;
const RULES = ['A', 'B', 'C'] as const;

/** Every rule shifts the meanings by one place, so no signal ever keeps its answer. */
export function rulesFor(g: Gen): ReactiveRule[] {
  const saved = g.memory.get('rules') as ReactiveRule[] | undefined;
  if (saved) return saved;
  const { level } = g;
  const acts = level >= 4 ? g.actions({ count: 2, combo: false }).slice(0, 2).map(act) : [];
  const answers: Answer[] = level <= 2 ? ['foot:left', 'foot:right'] : level === 3 ? ['foot:left', 'foot:right', 'stop'] : ['left', 'right', ...acts];
  // An own action keeps the signal the player gave it, at least under the first rule
  for (const own of g.input.own ?? []) {
    const from = answers.indexOf(act(own.id));
    const to = SIGNALS.findIndex((s) => s === own.signal);
    if (from >= 0 && to >= 0) [answers[from], answers[to]] = [answers[to]!, answers[from]!];
  }
  // Two signals have only two different sets
  const sets = Math.min(g.profile.ruleSets, answers.length);
  const rules = RULES.slice(0, sets).map((id, k) => ({ id, rows: answers.map((_, i) => ({ signal: SIGNALS[i]!, answer: answers[(i + k) % answers.length]! })) }));
  g.memory.set('rules', rules);
  return rules;
}

const ANNOUNCE = { 1: 2200, 2: 2000, 3: 2000, 4: 1500, 5: 0 } as const;

export const ruleShift: Build = (g) => {
  const rules = rulesFor(g);
  const { id, switched } = g.rule(rules.length as 2 | 3);
  const rule = rules.find((x) => x.id === (id as RuleId))!;
  const valid = g.draw('answer', rules[0]!.rows.map((x) => x.answer));
  const { signal } = rule.rows.find((x) => x.answer === valid)!;
  const ms = ANNOUNCE[g.level];
  return {
    states: [{ scene: { signal, rule: id }, valid: [valid] }], options: sorted(rule.rows.map((x) => x.answer)), kind: 'go', switched,
    announce: ms && (switched || g.n === 0) ? { rule, ms } : undefined,
  };
};
