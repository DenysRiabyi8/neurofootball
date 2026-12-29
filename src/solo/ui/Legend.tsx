import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { cx } from '@/design-system/ui';
import { Arrow } from '@/reactive/ui/signs';
import type { SimulationRules } from '../core/levels';
import { PressureSign } from './Scene';
import { Ball, MatchSign, TempoSign } from './signs';
import { useS } from './useSolo';

const Tile = ({ className, children }: { className?: string; children: ReactNode }) => <span className={cx('relative grid size-13 shrink-0 place-items-center overflow-hidden rounded-[12px] text-white', className)} aria-hidden>{children}</span>;

/** Only the signs that can appear on this level. */
export function SignLegend({ rules }: { rules: SimulationRules }) {
  const { legend: l } = useS();
  const has = (...ids: (keyof SimulationRules['weights'])[]) => ids.some((id) => (rules.weights[id] ?? 0) > 0);
  const rows: [boolean, ReactNode, string][] = [
    [true, <Tile key="o" className="bg-[#0B7A4B]"><Arrow dir="forward" size={26} /></Tile>, l.open],
    [true, <Tile key="c" className="bg-[#1c1e29] text-[#8b8ea0]"><X size={24} strokeWidth={3} /></Tile>, l.closed],
    [rules.pressure > 0, <Tile key="p" className="bg-[#AD2424]"><PressureSign dir="forward" level={2} size="22px" /></Tile>, l.pressure],
    [has('escape', 'progression', 'attack'), <Tile key="w" className="border-3 border-white bg-[#0B7A4B] outline-2 -outline-offset-1 outline-[#0f1019]"><Arrow dir="forward" size={22} /><span className="absolute bottom-0 left-0 h-1.5 w-3/5 bg-white" /></Tile>, l.window],
    [has('closing'), <Tile key="s" className="border-2 border-dashed border-[#FFC928] bg-[#1c1e29] text-[#FFC928]"><Arrow dir="forward" style="outline" size={24} /></Tile>, l.closing],
    [has('risk'), <Tile key="b" className="bg-[#6340F2]"><Arrow dir="forward" size={18} /><span className="absolute inset-y-0 left-0 w-[27%] bg-[#1c1e29]" /><span className="absolute inset-y-0 right-0 w-[27%] bg-[#1c1e29]" /></Tile>, l.bold],
    [rules.showTempo && rules.tempos.length > 1, <Tile key="t" className="bg-white text-[#151622]! outline-[1.5px] outline-line"><TempoSign tempo={2} size={16} /></Tile>, l.tempo],
    [rules.match !== 'none', <Tile key="m" className="bg-white text-[#151622]! outline-[1.5px] outline-line"><MatchSign match={{ score: 'lead', late: false }} size="17px" /></Tile>, l.score],
    [has('turnover'), <Tile key="l" className="bg-[#FFC928] text-[#151622]!"><Ball size={30} /></Tile>, l.lost],
  ];
  return <ul className="grid gap-3 sm:grid-cols-2">{rows.filter(([on]) => on).map(([, sign, text]) => <li key={text} className="flex items-center gap-4 leading-snug">{sign}<span>{text}</span></li>)}</ul>;
}
