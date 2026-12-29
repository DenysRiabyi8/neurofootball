import type { ReactNode } from 'react';
import type { ScenarioId } from '../core/types';

const ink = { fill: 'none', stroke: 'currentColor', strokeWidth: 3, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
/** Each sign draws the situation of its scenario in the same line as the game screen. */
const SIGNS: Record<ScenarioId, ReactNode> = {
  'pressure-escape': <><path d="M6 14L14 24L6 34M15 14L23 24L15 34" /><path d="M29 24H43M35 16L43 24L35 32" strokeWidth="4" /></>,
  'tempo-control': <><path d="M5 12H11L20 24L11 36H5L14 24Z" fill="currentColor" /><path d="M19 12H25L34 24L25 36H19L28 24Z" fill="currentColor" /><path d="M33 12H36L45 24L36 36H33L42 24Z" /></>,
  'protect-progress': <><path d="M18 8L31 13V24Q31 34 18 41Q5 34 5 24V13Z" fill="currentColor" /><path d="M40 39V10M34 16L40 9L46 16" /></>,
  'opportunity-window': <><rect x="6" y="6" width="36" height="36" rx="6" /><path d="M24 30V14M17 21L24 13L31 21" /><path d="M13 36H28" strokeWidth="4" /></>,
  'risk-reward': <><path d="M24 43V29L9 13M9 23V12H20M24 29L39 13" /><path d="M39 23V12H28" fill="currentColor" /></>,
  'transition-play': <><circle cx="24" cy="24" r="6" fill="currentColor" /><path d="M8 24A16 16 0 0 1 36 13M37 5V14H28M40 24A16 16 0 0 1 12 35M11 43V34H20" /></>,
  'game-flow': <><path d="M5 34C13 34 12 14 20 14S27 34 34 34S39 24 43 18" /><path d="M34 18H43V27" /><circle cx="20" cy="14" r="3.5" fill="currentColor" /></>,
};
export const ScenarioSign = ({ id }: { id: ScenarioId }) => <svg viewBox="0 0 48 48" className="size-11 shrink-0 text-violet-ink" aria-hidden {...ink}>{SIGNS[id]}</svg>;
