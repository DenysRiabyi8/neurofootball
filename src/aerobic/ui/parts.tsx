import { Calculator, CalendarDays, ChevronDown, ChevronRight, ExternalLink, Target, type LucideIcon } from 'lucide-react';
import { type ReactNode, useId } from 'react';
import { Link } from 'wouter';
import { cx } from '@/design-system/ui';
import { SOURCES, sourceUrl } from '../core/sources';
import { type Evidence, type Scale5, type Symptom, SYMPTOMS } from '../core/types';
import { useA } from './useAero';

export function Fold({ title, children, open }: { title: string; children: ReactNode; open?: boolean }) {
  return (
    <details className="group border-b border-line" open={open}>
      <summary className="flex min-h-15 cursor-pointer list-none items-center justify-between text-[18px] font-semibold tracking-tight [&::-webkit-details-marker]:hidden">
        {title}<ChevronDown size={22} className="text-muted transition-transform duration-300 group-open:rotate-180" aria-hidden />
      </summary>
      <div className="pt-1 pb-6">{children}</div>
    </details>
  );
}

const WHY = { gives: Target, day: CalendarDays, numbers: Calculator };
/** Three short answers about one session, the same in every section. */
export const WhyList = ({ children }: { children: ReactNode }) => <dl className="space-y-4">{children}</dl>;
export function Why({ kind = 'gives', icon, title, children }: { kind?: keyof typeof WHY; icon?: LucideIcon; title: string; children: ReactNode }) {
  const Icon = icon ?? WHY[kind];
  return (
    <div className="flex gap-4">
      <Icon size={24} className="mt-0.5 shrink-0 text-violet-ink" aria-hidden />
      <div><dt className="font-semibold">{title}</dt><dd className="mt-0.5 leading-relaxed text-muted">{children}</dd></div>
    </div>
  );
}

export function RowLink({ href, icon, title, note }: { href: string; icon: ReactNode; title: string; note?: ReactNode }) {
  return (
    <Link href={href} className="flex min-h-16 items-center gap-4 border-b border-line py-3 last:border-0">
      <span className="shrink-0 text-violet-ink" aria-hidden>{icon}</span>
      <span className="min-w-0 flex-1 leading-snug"><span className="block font-semibold">{title}</span>{note && <span className="block text-[14px] text-muted">{note}</span>}</span>
      <ChevronRight size={20} className="shrink-0 text-muted" aria-hidden />
    </Link>
  );
}

export const Note = ({ tone = 'plain', children, role }: { tone?: 'plain' | 'warn' | 'bad' | 'good'; children: ReactNode; role?: 'alert' | 'status' }) => (
  <div role={role} className={cx('rounded-control px-4 py-3 text-[15px] leading-relaxed', { plain: 'bg-surface text-muted', warn: 'bg-amber/15 text-amber-ink', bad: 'bg-red/12 text-red-ink', good: 'bg-mint/15 text-mint-ink' }[tone])}>{children}</div>
);

export function Facts({ rows }: { rows: [label: string, value: ReactNode, note?: ReactNode][] }) {
  return (
    <dl>
      {rows.map(([label, value, note]) => (
        <div key={label} className="flex items-baseline justify-between gap-5 border-b border-line py-3 last:border-0">
          <dt className="text-muted">{label}</dt>
          <dd className="text-right font-semibold tabular-nums">{value}{note && <span className="block text-[14px] font-normal text-muted">{note}</span>}</dd>
        </div>
      ))}
    </dl>
  );
}

type SourceTable = Record<string, readonly [string, string, string | null]>;
export function SourceList({ ids, evidence, table = SOURCES }: { ids: string[]; evidence?: Evidence; table?: SourceTable }) {
  const a = useA();
  return (
    <div>
      {evidence && <p className="mb-2 font-semibold">{a.evidence[evidence]}</p>}
      <ul className="space-y-1">
        {ids.map((id) => {
          const [title, link, pmid] = table[id]!;
          return (
            <li key={id}>
              <a href={sourceUrl(link)} target="_blank" rel="noreferrer" className="flex min-h-12 items-start gap-2.5 py-1.5 text-[15px] leading-snug text-muted">
                <ExternalLink size={16} className="mt-1 shrink-0 text-violet-ink" aria-hidden />
                <span lang="en">{title}{pmid && ` PMID ${pmid}`}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Five steps from bad to good. */
export function Scale({ text: [label, low, high], value, onChange }: { text: string[]; value: Scale5 | undefined; onChange: (v: Scale5) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 font-semibold">{label}</legend>
      <div className="grid grid-cols-5 gap-2" role="radiogroup" aria-label={label}>
        {([1, 2, 3, 4, 5] as const).map((v) => <Choice key={v} on={v === value} onClick={() => onChange(v)} label={v === 1 ? `1, ${low}` : v === 5 ? `5, ${high}` : String(v)}>{v}</Choice>)}
      </div>
      <div className="mt-1.5 flex justify-between text-[14px] text-muted" aria-hidden><span>{low}</span><span>{high}</span></div>
    </fieldset>
  );
}

export const Choice = ({ on, onClick, label, children, className }: { on: boolean; onClick: () => void; label?: string; children: ReactNode; className?: string }) => (
  <button type="button" role="radio" aria-checked={on} aria-label={label} onClick={onClick} className={cx('min-h-13 rounded-control px-2 text-[17px] font-semibold tabular-nums transition-colors', on ? 'bg-violet text-white' : 'bg-surface text-ink', className)}>{children}</button>
);

export function Effort({ label, note, value, onChange }: { label: string; note?: string; value: number | undefined; onChange: (v: number) => void }) {
  const words = useA().report.rpeWords;
  return (
    <fieldset>
      <legend className="font-semibold">{label}</legend>
      {note && <p className="mt-1 text-[14px] leading-snug text-muted">{note}</p>}
      <div className="mt-2.5 grid grid-cols-6 gap-2 sm:grid-cols-11 sm:gap-1.5" role="radiogroup" aria-label={label}>
        {words.map((w, v) => <Choice key={v} on={v === value} onClick={() => onChange(v)} label={`${v}, ${w}`}>{v}</Choice>)}
      </div>
      <p className="mt-1.5 min-h-5 text-[14px] text-muted" aria-hidden>{value !== undefined && `${value}: ${words[value]}`}</p>
    </fieldset>
  );
}

export function SymptomPicker({ label, pain, value, onChange }: { label: string; pain?: string; value: Symptom[]; onChange: (v: Symptom[]) => void }) {
  const a = useA();
  return (
    <fieldset>
      <legend className="mb-1 font-semibold">{label}</legend>
      {SYMPTOMS.map((s) => (
        <label key={s} className="flex min-h-12 cursor-pointer items-center gap-3 border-b border-line last:border-0">
          <input type="checkbox" className="size-6 shrink-0 accent-violet" checked={value.includes(s)} onChange={(e) => onChange(e.target.checked ? [...value, s] : value.filter((x) => x !== s))} />{(s === 'pain' && pain) || a.symptoms[s]}
        </label>
      ))}
    </fieldset>
  );
}

export function NumberField({ label, value, onChange, max = 4, className }: { label: string; value: string; onChange: (v: string) => void; max?: number; className?: string }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-[15px] text-muted">{label}</label>
      <input id={id} value={value} inputMode="numeric" maxLength={max} autoComplete="off" onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))} className="min-h-13 w-full rounded-control bg-surface px-4 text-[18px] font-semibold tabular-nums" />
    </div>
  );
}
/** Heart rate outside the human range is a typing mistake. */
export const pulse = (s: string) => {
  const n = Number(s);
  return n >= 60 && n <= 230 ? n : null;
};

export function YesNo({ question, value, onChange }: { question: string; value: boolean | undefined; onChange: (v: boolean) => void }) {
  const s = useA().setup;
  return (
    <fieldset className="border-b border-line py-4 last:border-0">
      <legend className="float-left mb-3 w-full leading-snug">{question}</legend>
      <div className="clear-both grid grid-cols-2 gap-2" role="radiogroup" aria-label={question}>
        <Choice on={value === false} onClick={() => onChange(false)}>{s.no}</Choice>
        <Choice on={value === true} onClick={() => onChange(true)}>{s.yes}</Choice>
      </div>
    </fieldset>
  );
}

export const BottomBar = ({ children }: { children: ReactNode }) => (
  <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-bg lg:left-[232px]">
    <div className="mx-auto flex max-w-[640px] gap-3 px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+12px)] lg:max-w-[760px]">{children}</div>
  </div>
);
