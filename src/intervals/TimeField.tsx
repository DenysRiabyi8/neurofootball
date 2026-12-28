import { Minus, Plus } from 'lucide-react';
import { type PointerEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { cx } from '@/design-system/ui';
import { clamp, clock, inRange, parseTime } from './core';
import { useI } from './text';

/** 47 goes to 50, not to 52. */
export const nudge = (v: number, step: number, dir: 1 | -1) => (dir > 0 ? Math.floor(v / step) + 1 : Math.ceil(v / step) - 1) * step;

type Range = readonly [number, number];
interface Props { label: string; value: number; range: Range; step?: number; time?: boolean; onChange: (v: number) => void }

/** The text being typed. A valid number counts at once, a wrong one is dropped when the field loses focus. */
export function useNumberInput({ value, range, onChange }: Pick<Props, 'value' | 'range' | 'onChange'>) {
  const [text, setText] = useState<string | null>(null);
  const bad = text !== null && !inRange(parseTime(text), range);
  return {
    bad,
    drop: () => setText(null),
    input: {
      value: text ?? String(value), inputMode: 'numeric' as const, enterKeyHint: 'done' as const, autoComplete: 'off', maxLength: 5, 'aria-invalid': bad,
      onFocus: (e: { currentTarget: HTMLInputElement }) => e.currentTarget.select(),
      onBlur: () => setText(null),
      onKeyDown: (e: { key: string; currentTarget: HTMLInputElement }) => e.key === 'Enter' && e.currentTarget.blur(),
      onChange: (e: { target: HTMLInputElement }) => {
        const next = e.target.value.replace(/[^\d:]/g, '');
        setText(next);
        const v = parseTime(next);
        if (inRange(v, range)) onChange(v);
      },
    },
  };
}

/** One tap changes the value by a step, holding the button keeps changing it faster and faster. */
export function HoldButton({ label, disabled, onStep, className, children }: { label: string; disabled: boolean; onStep: () => void; className?: string; children: ReactNode }) {
  const step = useRef(onStep);
  step.current = onStep;
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const held = useRef(false);
  const stop = () => clearTimeout(timer.current);
  useEffect(() => stop, []);
  useEffect(() => { if (disabled) stop(); }, [disabled]);
  const down = (e: PointerEvent) => {
    if (e.button !== 0) return;
    held.current = false;
    let wait = 220;
    const again = () => {
      held.current = true;
      step.current();
      wait = Math.max(50, wait * 0.85);
      timer.current = setTimeout(again, wait);
    };
    stop();
    timer.current = setTimeout(again, 450);
  };
  return (
    <button
      type="button" aria-label={label} disabled={disabled} onPointerDown={down} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onContextMenu={(e) => e.preventDefault()}
      onClick={() => { if (!held.current) step.current(); held.current = false; }}
      className={cx('grid size-12 shrink-0 touch-manipulation place-items-center rounded-control select-none disabled:opacity-30', className)}
    >
      {children}
    </button>
  );
}

const PX = 10;
/** A ruler to drag, one mark is one second. The buttons and the field do the same for a keyboard and a screen reader. */
export function Dial({ value, range, onChange }: Pick<Props, 'value' | 'range' | 'onChange'>) {
  const from = useRef<{ x: number; value: number } | null>(null);
  return (
    <div
      aria-hidden data-testid="dial" className="relative h-12 cursor-ew-resize touch-pan-y overflow-hidden select-none"
      onPointerDown={(e) => { from.current = { x: e.clientX, value }; e.currentTarget.setPointerCapture(e.pointerId); }}
      onPointerMove={(e) => {
        if (!from.current) return;
        const v = clamp(from.current.value + Math.round((from.current.x - e.clientX) / PX), range);
        if (v !== value) onChange(v);
      }}
      onPointerUp={() => { from.current = null; }} onPointerCancel={() => { from.current = null; }}
    >
      <div className="dial-marks" style={{ transform: `translateX(${-((value * PX) % (PX * 5))}px)` }} />
      <div className="absolute inset-y-1.5 left-1/2 w-[3px] -translate-x-1/2 rounded-full bg-violet" />
    </div>
  );
}

/** Big number: type it, drag the ruler or use the buttons. */
export function BigField({ label, value, range, step = 1, time, onChange }: Props) {
  const t = useI();
  const id = useId();
  const field = useNumberInput({ value, range, onChange });
  const add = (dir: 1 | -1) => { field.drop(); onChange(clamp(nudge(value, step, dir), range)); };
  const hint = field.bad ? t.range(...(range as [number, number])) : time && value >= 60 ? t.isTime(clock(value)) : '';
  return (
    <div className="rounded-[22px] bg-surface p-2 pt-3">
      <label htmlFor={id} className="block px-2 text-[15px] font-semibold">{label}{time && <span className="font-normal text-muted">, {t.seconds}</span>}</label>
      <div className="mt-1 flex items-center gap-2">
        <HoldButton label={`${label}: ${t.less}`} disabled={value <= range[0]} onStep={() => add(-1)} className="size-14 bg-bg"><Minus size={22} /></HoldButton>
        <input id={id} {...field.input} aria-describedby={`${id}-hint`} className="min-h-14 min-w-0 flex-1 rounded-control bg-transparent text-center text-[36px] font-bold tracking-tight tabular-nums" />
        <HoldButton label={`${label}: ${t.more}`} disabled={value >= range[1]} onStep={() => add(1)} className="size-14 bg-bg"><Plus size={22} /></HoldButton>
      </div>
      {time && <Dial value={value} range={range} onChange={(v) => { field.drop(); onChange(v); }} />}
      <p id={`${id}-hint`} aria-live="polite" className={cx('text-center text-[14px]', (time || hint) && 'min-h-5', field.bad ? 'text-red-ink' : 'text-muted')}>{hint}</p>
    </div>
  );
}
