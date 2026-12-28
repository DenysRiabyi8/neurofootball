import { Minus, Plus } from 'lucide-react';
import { useId } from 'react';
import { useFormat } from '@/aerobic/ui/useAero';
import { cx, IconButton } from '@/design-system/ui';
import { mmss } from '@/utils/date';
import { EXERCISES, type ExerciseId } from '../core/exercises';
import type { Item, StrengthTest } from '../core/types';
import { useS } from './useStrength';

/** Accepts a comma and a dot. Empty or broken text gives NaN. */
export const toNumber = (s: string) => (s.trim() ? Number(s.replace(',', '.')) : NaN);
const clean = (s: string) => s.replace(/[^\d.,]/g, '');

export function DecimalField({ label, value, onChange, max = 6, hideLabel }: { label: string; value: string; onChange: (v: string) => void; max?: number; hideLabel?: boolean }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className={cx('mb-1.5 block text-[15px] text-muted', hideLabel && 'sr-only')}>{label}</label>
      <input id={id} value={value} inputMode="decimal" maxLength={max} autoComplete="off" onChange={(e) => onChange(clean(e.target.value))} className="min-h-13 w-full rounded-control bg-surface px-4 text-[18px] font-semibold tabular-nums" />
    </div>
  );
}

/** Big number that changes by a step or by typing. */
export function WeightField({ label, value, step, onChange }: { label: string; value: string; step: number; onChange: (v: string) => void }) {
  const id = useId();
  const f = useFormat();
  const now = toNumber(value) || 0;
  const add = (d: number) => onChange(f.num(Math.max(0, now + d)).replace(/\s/g, ''));
  return (
    <div>
      <label htmlFor={id} className="mb-2 block font-semibold">{label}</label>
      <div className="flex items-center gap-2 rounded-[20px] bg-surface p-2">
        <IconButton label={`${label}: −${f.num(step)}`} disabled={now <= 0} onClick={() => add(-step)} className="size-14 bg-bg"><Minus size={22} /></IconButton>
        <input id={id} value={value} placeholder="0" inputMode="decimal" maxLength={6} autoComplete="off" onChange={(e) => onChange(clean(e.target.value))} className="min-h-14 min-w-0 flex-1 bg-transparent text-center text-[32px] font-bold tracking-tight tabular-nums" />
        <IconButton label={`${label}: +${f.num(step)}`} onClick={() => add(step)} className="size-14 bg-bg"><Plus size={22} /></IconButton>
      </div>
    </div>
  );
}

export function useKg() {
  const s = useS();
  const f = useFormat();
  return (id: ExerciseId, kg: number | null) => {
    const { load } = EXERCISES[id];
    if (kg === null) return load === 'none' ? s.bodyOnly : s.byFeel;
    if (load === 'belt') return kg === 0 ? s.bodyOnly : `+${f.num(kg)} ${s.units.kg}`;
    return `${f.num(kg)} ${s.units.kg}`;
  };
}

/** "3 × 5" with seconds where the work is a hold. */
export function useSetsLabel() {
  const s = useS();
  return (i: Pick<Item, 'sets' | 'reps' | 'unit'>) => `${i.sets} × ${i.reps}${i.unit === 'sec' ? ` ${s.run.sec}` : ''}`;
}

export const restLabel = (sec: number) => mmss(sec * 1000);

export function useStrengthValue() {
  const s = useS();
  const f = useFormat();
  return (t: Pick<StrengthTest, 'value' | 'unit'>) => (t.unit === 'deg' ? `${f.num(t.value)}°` : t.unit === 'rsi' ? f.num(t.value) : `${f.num(t.value)} ${s.units[t.unit]}`);
}

export const Days = <T extends number>({ label, value, names, full, order, onChange }: { label: string; value: T[]; names: string[]; full: string[]; order: T[]; onChange: (v: T[]) => void }) => (
  <div role="group" aria-label={label} className="grid grid-cols-7 gap-1.5">
    {order.map((d) => <button key={d} type="button" aria-pressed={value.includes(d)} aria-label={full[d]} onClick={() => onChange(value.includes(d) ? value.filter((x) => x !== d) : [...value, d])} className={cx('min-h-13 rounded-xl text-[15px] font-semibold transition-colors', value.includes(d) ? 'bg-violet text-white' : 'bg-surface')}>{names[d]}</button>)}
  </div>
);
