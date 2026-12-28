import type { Build } from '../core/generator';
import type { ReactiveExerciseId } from '../core/types';
import { chaosFootball } from './chaos-football';
import { decisionOverride } from './decision-override';
import { dynamicSpace } from './dynamic-space';
import { fakeSignal } from './fake-signal';
import { lateDecision } from './late-decision';
import { priorityReaction } from './priority-reaction';
import { ruleShift } from './rule-shift';

export const BUILDERS: Record<ReactiveExerciseId, Build> = {
  'dynamic-space': dynamicSpace, 'decision-override': decisionOverride, 'priority-reaction': priorityReaction, 'late-decision': lateDecision,
  'rule-shift': ruleShift, 'fake-signal': fakeSignal, 'chaos-football': chaosFootball,
};
