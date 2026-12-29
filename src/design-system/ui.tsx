import { ChevronLeft, Minus, Plus, Trash2, X } from 'lucide-react';
import { type ButtonHTMLAttributes, type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { useT } from '@/hooks/useData';

export const cx = (...xs: (string | false | null | undefined)[]) => xs.filter(Boolean).join(' ');

type Variant = 'primary' | 'outline' | 'soft' | 'quiet' | 'danger';
const VARIANTS: Record<Variant, string> = {
  primary: 'bg-linear-[100deg,#7149ff,#3f62f5] text-white disabled:bg-none disabled:bg-track disabled:text-muted',
  outline: 'border-[1.5px] border-line text-ink disabled:text-muted',
  soft: 'bg-surface text-ink disabled:text-muted',
  quiet: 'text-violet-ink disabled:text-muted',
  danger: 'bg-[#c62828] text-white',
};

export function Button({ variant = 'primary', className, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      className={cx(
        'inline-flex min-h-13 items-center justify-center gap-2 rounded-control px-5 text-[17px] font-semibold',
        'transition-transform duration-300 ease-out-soft active:scale-[.98] disabled:active:scale-100', VARIANTS[variant], className,
      )}
      {...p}
    >
      {children}
    </button>
  );
}

export function IconButton({ label, className, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button type="button" aria-label={label} title={label} className={cx('grid size-12 shrink-0 place-items-center rounded-control transition-transform duration-300 active:scale-95 disabled:opacity-30', className)} {...p}>
      {children}
    </button>
  );
}

export function PageHead({ title, onBack, action }: { title?: string; onBack: () => void; action?: ReactNode }) {
  const t = useT();
  return (
    <header className="mb-1">
      <div className="-mx-3 flex min-h-12 items-center justify-between">
        <IconButton label={t.common.back} onClick={onBack}><ChevronLeft size={26} /></IconButton>
        {action}
      </div>
      {title && <h1 className="mt-1 text-[32px] leading-tight">{title}</h1>}
    </header>
  );
}

export function Segmented<T extends string | number>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-control bg-surface p-1">
      {options.map((o) => (
        <button
          key={o.value} type="button" role="radio" aria-checked={o.value === value} onClick={() => onChange(o.value)}
          className={cx('min-h-12 flex-1 rounded-xl px-1.5 text-[15px] transition-colors', o.value === value ? 'bg-raised font-semibold text-ink shadow-[0_1px_3px_rgba(21,22,34,.14)]' : 'text-muted')}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ checked, onChange, label, note, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; note?: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)} className="flex min-h-14 w-full items-center justify-between gap-4 py-2 text-left disabled:opacity-60">
      <span>
        <span className="block text-[16px]">{label}</span>
        {note && <span className="mt-0.5 block text-[14px] leading-snug text-muted">{note}</span>}
      </span>
      <span className={cx('relative h-8 w-13 shrink-0 rounded-full transition-colors duration-300', checked ? 'bg-violet' : 'bg-[#8b8ea0]')}>
        <span className={cx('absolute top-1 left-1 size-6 rounded-full bg-white shadow transition-transform duration-300 ease-out-soft', checked && 'translate-x-5')} />
      </span>
    </button>
  );
}

/** Steps through a fixed list of values. */
export function Stepper({ label, value, options, format, onChange }: { label: string; value: number; options: number[]; format: (v: number) => string; onChange: (v: number) => void }) {
  const i = options.findIndex((o) => o >= value);
  const at = i === -1 ? options.length - 1 : i;
  return (
    <div role="group" aria-label={label} className="flex min-h-14 items-center justify-between gap-3">
      <span className="text-[16px]">{label}</span>
      <span className="flex items-center gap-1">
        <IconButton label={`${label}: −`} disabled={at === 0} onClick={() => onChange(options[at - 1]!)} className="bg-surface"><Minus size={20} /></IconButton>
        <output className="min-w-20 text-center text-[16px] font-semibold tabular-nums">{format(value)}</output>
        <IconButton label={`${label}: +`} disabled={at === options.length - 1} onClick={() => onChange(options[at + 1]!)} className="bg-surface"><Plus size={20} /></IconButton>
      </span>
    </div>
  );
}

/** Native dialog: focus trap, Escape and screen reader support come for free. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const t = useT();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className="sheet" aria-labelledby={id} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      {open && (
        <>
          <div className="mb-4 flex items-start justify-between gap-3">
            <h2 id={id} className="pt-2 text-[24px] leading-tight">{title}</h2>
            <IconButton label={t.common.close} onClick={onClose} className="-mt-1 -mr-2"><X size={24} /></IconButton>
          </div>
          {children}
        </>
      )}
    </dialog>
  );
}

/** Deleting always looks the same: a red button and a question before anything is lost. */
export function Remove({ label, title, text, onConfirm }: { label: string; title: string; text: string; onConfirm: () => void }) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <Button variant="quiet" className="text-red-ink!" onClick={() => setAsking(true)}><Trash2 size={20} aria-hidden />{label}</Button>
      <Confirm open={asking} onClose={() => setAsking(false)} title={title} text={text} confirm={label} danger onConfirm={() => { setAsking(false); onConfirm(); }} />
    </>
  );
}

export function Confirm({ open, title, text, confirm, cancel, danger, onConfirm, onClose }: { open: boolean; title: string; text: string; confirm: string; cancel?: string; danger?: boolean; onConfirm: () => void; onClose: () => void }) {
  const t = useT();
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <p className="mb-6 text-[16px] leading-relaxed text-muted">{text}</p>
      <div className="flex flex-col gap-3 sm:flex-row-reverse">
        <Button variant={danger ? 'danger' : 'primary'} className="flex-1" onClick={onConfirm}>{confirm}</Button>
        <Button variant="outline" className="flex-1" onClick={onClose}>{cancel ?? t.common.cancel}</Button>
      </div>
    </Sheet>
  );
}

export function Ring({ value, size = 52, stroke = 5, color, children, label }: { value: number; size?: number; stroke?: number; color: string; children?: ReactNode; label?: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }} role="img" aria-label={label ?? `${Math.round(value * 100)}%`}>
      <svg width={size} height={size} className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--track)" strokeWidth={stroke} />
        {value > 0 && (
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${Math.min(1, value) * c} ${c}`} className="transition-[stroke-dasharray] duration-700 ease-out-soft" />
        )}
      </svg>
      <div className="relative" aria-hidden>{children}</div>
    </div>
  );
}

export const Section = ({ title, action, children, className }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={cx('mt-9', className)}>
    <div className="mb-3 flex min-h-8 items-center justify-between gap-3">
      <h2 className="text-[21px]">{title}</h2>
      {action}
    </div>
    {children}
  </section>
);
