import { GROWTH } from './levels';
import type { AdaptRules, Level, LevelState, Param, Problem, ProgressionDecision, ScenarioId, SimulationFeedback, SimulationRound } from './types';

/** What each named problem makes easier. */
export const RELIEVES: Record<Problem, Param[]> = {
  late: ['window'], wrong: ['options'], lost: ['ballTempo'], unclear: ['simultaneous'], technique: ['technique'], fast: ['changeRate'], tired: ['duration', 'pressure'], visibility: ['scanning'],
};
/** Reasons in words follow from these limits. They are a product decision and can be changed in the settings. */
export const LIMITS = { goodDecisions: 3, goodControl: 4, lowDecisions: 1, lowControl: 2, tired: 5, mind: 5 } as const;

export interface SelfSummary { decisions: number | null; control: number | null; technique: number | null; adaptability: number | null; confidence: number | null; realism: number | null; cognitive: number | null; physical: number | null; problem: Problem | null; rated: number }
const mean = (xs: (number | null | undefined)[]) => {
  const own = xs.filter((x): x is number => typeof x === 'number');
  return own.length ? own.reduce((a, b) => a + b, 0) / own.length : null;
};
/** Means of the player's own ratings. Rounds without a rating are left out, not filled in. */
export function summarise(rounds: Pick<SimulationRound, 'self'>[]): SelfSummary {
  const self = rounds.flatMap((r) => (r.self ? [r.self] : []));
  const of = (k: 'decisions' | 'control' | 'technique' | 'adaptability' | 'confidence' | 'realism' | 'cognitive' | 'physical') => mean(self.map((s) => s[k]));
  const problems = self.flatMap((s) => (s.problem ? [s.problem] : []));
  const often = [...new Set(problems)].sort((a, b) => problems.filter((x) => x === b).length - problems.filter((x) => x === a).length)[0] ?? null;
  return { decisions: of('decisions'), control: of('control'), technique: of('technique'), adaptability: of('adaptability'), confidence: of('confidence'), realism: of('realism'), cognitive: of('cognitive'), physical: of('physical'), problem: often, rated: self.length };
}
export type Rate = 'good' | 'mixed' | 'low' | 'none';
export function rateOf(s: SelfSummary): Rate {
  if (s.decisions === null && s.control === null) return 'none';
  if ((s.decisions ?? 9) <= LIMITS.lowDecisions || (s.control ?? 9) <= LIMITS.lowControl) return 'low';
  return (s.decisions ?? 0) >= LIMITS.goodDecisions && (s.control ?? 0) >= LIMITS.goodControl ? 'good' : 'mixed';
}

export function stepUp(scenario: ScenarioId, s: LevelState): { to: LevelState; params: Param[] } {
  // A relief goes away first, so a player returns to the usual rules before new demands
  if (s.ease.length) return { to: { ...s, ease: s.ease.slice(0, -1) }, params: [s.ease.at(-1)!] };
  if (s.step < 2) return { to: { ...s, step: (s.step + 1) as 1 | 2 }, params: [GROWTH[scenario][s.step as 0 | 1]] };
  if (s.level < 5) return { to: { level: (s.level + 1) as Level, step: 0, ease: [] }, params: [] };
  return { to: s, params: [] };
}
export function stepDown(scenario: ScenarioId, s: LevelState): { to: LevelState; params: Param[] } {
  if (s.step > 0) return { to: { ...s, step: (s.step - 1) as 0 | 1 }, params: [GROWTH[scenario][(s.step - 1) as 0 | 1]] };
  if (s.level > 1) return { to: { level: (s.level - 1) as Level, step: 1, ease: [] }, params: [] };
  return { to: s, params: [] };
}
const relieve = (s: LevelState, params: Param[]): LevelState => ({ ...s, ease: [...new Set([...s.ease, ...params])].slice(-3) });

export interface DecideInput {
  scenario: ScenarioId;
  from: LevelState;
  auto: boolean;
  rules: AdaptRules;
  rounds: SimulationRound[];
  /** Earlier trainings with the same state, newest first. */
  before: Pick<SimulationRound, 'self'>[][];
}
/** Progress, Maintain, Repeat, Regress or Reduce Physical Load, always with the reason. */
export function decide({ scenario, from, auto, rules, rounds, before }: DecideInput): ProgressionDecision {
  const stay = (action: ProgressionDecision['action'], reasons: ProgressionDecision['reasons']): ProgressionDecision => ({ action, reasons, params: [], from, to: from, changed: false });
  if (!auto) return stay('maintain', ['manual']);
  const now = summarise(rounds);
  const rate = rateOf(now);
  const go = (action: ProgressionDecision['action'], reasons: ProgressionDecision['reasons'], { to, params }: { to: LevelState; params: Param[] }): ProgressionDecision => {
    const changed = JSON.stringify(to) !== JSON.stringify(from);
    return rules.auto || !changed ? { action, reasons, params, from, to, changed } : { action, reasons: [...reasons, 'off'], params: [], from, to: from, changed: false };
  };
  if ((now.physical ?? 0) >= LIMITS.tired || now.problem === 'tired') return go('reduce', ['tired'], { to: relieve(from, RELIEVES.tired), params: RELIEVES.tired });
  if (rate === 'none') return stay('maintain', ['noRating']);
  if (rate === 'low') {
    if (now.problem && !RELIEVES[now.problem].every((p) => from.ease.includes(p))) return go('regress', ['low', 'problem'], { to: relieve(from, RELIEVES[now.problem]), params: RELIEVES[now.problem] });
    const down = stepDown(scenario, from);
    return go('regress', [(now.control ?? 9) <= LIMITS.lowControl ? 'control' : 'low', ...(down.to === from ? (['bottom'] as const) : [])], down);
  }
  if ((now.cognitive ?? 0) >= LIMITS.mind) return stay('repeat', ['mind']);
  if (rate === 'mixed') return now.problem ? stay('repeat', ['mixed', 'problem']) : stay('maintain', ['mixed']);
  const row = 1 + before.findIndex((x) => rateOf(summarise(x)) !== 'good');
  const good = row === 0 ? before.length + 1 : row;
  if (good < rules.good) return stay('maintain', ['goodOnce']);
  const up = stepUp(scenario, from);
  return go('progress', up.to === from ? ['good', 'top'] : from.ease.length ? ['good', 'easeOff'] : ['good'], up);
}
/** The next round of the same training answers the problem at once. */
export const easeInside = (self: SimulationFeedback | null, had: Param[]): Param[] => (self?.problem ? [...new Set([...had, ...RELIEVES[self.problem]])].slice(-3) : had);
