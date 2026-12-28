import type { ReactNode } from 'react';
import type { ReactiveExerciseId } from '../core/types';

const ink = { fill: 'none', stroke: 'currentColor', strokeWidth: 3, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const X = ({ x, y, r = 4 }: { x: number; y: number; r?: number }) => <path d={`M${x - r} ${y - r}l${2 * r} ${2 * r}m0-${2 * r}l-${2 * r} ${2 * r}`} />;
/** Each sign draws the rule of its exercise in the same line as the signals. */
const SIGNS: Record<ReactiveExerciseId, ReactNode> = {
  'dynamic-space': <><rect x="5" y="5" width="16" height="38" rx="4" /><rect x="27" y="5" width="16" height="16" rx="4" fill="currentColor" /><rect x="27" y="27" width="16" height="16" rx="4" /><X x={13} y={24} /><X x={35} y={35} r={3} /></>,
  'decision-override': <><path d="M8 42V28Q8 18 18 18" strokeDasharray="1 7" /><path d="M8 42V34Q8 26 18 26H38M30 17L40 26L30 35" /></>,
  'priority-reaction': <><path d="M4 17H16V8L31 24L16 40V31H4Z" fill="currentColor" /><circle cx="39" cy="12" r="5" /><path d="M34 32H44V42H34Z" /></>,
  'late-decision': <><path d="M24 45V31" /><path d="M6 31H42" strokeWidth="4" /><path d="M20 24L8 10M8 19V10H17M28 24L40 10M40 19V10H31" /></>,
  'rule-shift': <><path d="M8 17H36M29 9L37 17L29 25" /><path d="M40 33H12M19 25L11 33L19 41" /></>,
  'fake-signal': <><path d="M13 40V22H6L15 8L24 22H17V40Z" fill="currentColor" /><path d="M33 40V22H27L35 8L43 22H37V40Z" strokeDasharray="3 5" /></>,
  'chaos-football': <><circle cx="14" cy="14" r="8" /><rect x="28" y="7" width="14" height="14" rx="2" fill="currentColor" /><X x={14} y={35} r={6} /><path d="M28 35H42M36 28L43 35L36 42" /></>,
};
export const ExerciseSign = ({ id }: { id: ReactiveExerciseId }) => <svg viewBox="0 0 48 48" className="size-11 shrink-0 text-violet-ink" aria-hidden {...ink}>{SIGNS[id]}</svg>;
