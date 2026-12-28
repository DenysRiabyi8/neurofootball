import type { SourceId } from './sources';
import type { EvidenceLabel, ReactiveExerciseId } from './types';

export const ANSWERS: { label: EvidenceLabel; sources: SourceId[] }[] = [
  { label: 'evidence', sources: ['sheppard2006', 'young2015', 'coh2018', 'nimphius2018', 'mann2007', 'ward2003', 'roca2013', 'vestberg2012', 'beavan2022'] },
  { label: 'evidence', sources: ['paul2016', 'young2014', 'chaalali2016', 'friebe2024', 'moreira2025'] },
  { label: 'theory', sources: ['paul2016', 'travassos2013', 'pinder2011', 'hadlow2018'] },
  { label: 'theory', sources: ['pashler1994', 'beilock2002', 'renshaw2010', 'araujo2006', 'wolpert2011'] },
  { label: 'design', sources: ['young2014', 'friebe2024', 'smith2016d', 'smith2016p', 'cutsem2017', 'impellizzeri2004'] },
  { label: 'theory', sources: ['czyz2024r', 'czyz2024t', 'broadbent2015ci', 'heitz2014'] },
  { label: 'evidence', sources: ['reimers2015', 'heitz2014', 'verbruggen2019'] },
  { label: 'evidence', sources: ['simons2016', 'sala2019', 'harris2018', 'harris2023', 'renshaw2019', 'broadbent2015'] },
];
/** No exercise of this module was tested in a trial, so none of them carries the strongest label. */
export const EXERCISE_LABEL: Record<ReactiveExerciseId, EvidenceLabel> = {
  'dynamic-space': 'theory', 'decision-override': 'theory', 'priority-reaction': 'theory', 'late-decision': 'theory', 'rule-shift': 'theory', 'fake-signal': 'theory', 'chaos-football': 'design',
};
