import { Clock3, RotateCcw, Shield } from 'lucide-react';
import type { ReactNode } from 'react';
import { Arrow } from '@/reactive/ui/signs';
import type { RiskContext, TacticalObjective, Tempo } from '../core/types';

type Size = number | string;
const box = (size: Size) => ({ width: size, height: size });
export const Ball = ({ size, children }: { size: Size; children?: ReactNode }) => (
  <svg viewBox="0 0 48 48" style={box(size)} className="shrink-0" fill="none" stroke="currentColor" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" aria-hidden>{children ?? <><circle cx="24" cy="24" r="19" /><path d="M24 15L32 21L29 30H19L16 21Z" fill="currentColor" /></>}</svg>
);

/** One sign per goal. The shapes differ, so colour is not needed to tell them apart. */
export function GoalSign({ goal, size }: { goal: TacticalObjective; size: Size }) {
  if (goal === 'keep') return <Shield style={box(size)} strokeWidth={2.6} fill="currentColor" className="shrink-0" aria-hidden />;
  if (goal === 'progress') return <Arrow dir="forward" size={size} />;
  if (goal === 'choose') return <Ball size={size}><path d="M24 44V30L8 11M24 30L40 11M7 23V10H20M28 10H41V23" strokeWidth="5" /></Ball>;
  if (goal === 'recover') return <RotateCcw style={box(size)} strokeWidth={2.8} className="shrink-0" aria-hidden />;
  // An open ring with an arrow that leaves it
  if (goal === 'escape') return <Ball size={size}><path d="M22 7A18 18 0 1 0 41 26" /><path d="M22 26L42 6M28 6H42V20" strokeWidth="5" /></Ball>;
  return <Ball size={size}><path d="M8 24H40M18 13L7 24L18 35M30 13L41 24L30 35" strokeWidth="5" /></Ball>;
}

/** Three chevrons: the filled ones are the tempo. */
export const TempoSign = ({ tempo, size }: { tempo: Tempo; size: Size }) => (
  <svg viewBox="0 0 66 26" style={{ height: size, aspectRatio: '66 / 26' }} className="shrink-0" fill="none" strokeLinejoin="round" aria-hidden>
    {[1, 2, 3].map((n) => <path key={n} transform={`translate(${(n - 1) * 21} 0)`} d="M3 3H11L20 13L11 23H3L12 13Z" stroke="currentColor" strokeWidth="2.4" fill={n <= tempo ? 'currentColor' : 'none'} />)}
  </svg>
);
export const MatchSign = ({ match, size }: { match: RiskContext; size: string }) => (
  <span className="flex items-center justify-center font-extrabold tracking-tight tabular-nums" style={{ gap: '1.5cqmin', fontSize: size, lineHeight: 1 }}>
    {{ lead: '1:0', level: '0:0', trail: '0:1' }[match.score]}{match.late && <Clock3 style={box(size)} strokeWidth={3} aria-hidden />}
  </span>
);
