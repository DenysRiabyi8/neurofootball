import type { ReactNode } from 'react';
import { useLocation } from 'wouter';
import { YesNo } from '@/aerobic/ui/parts';
import { useA } from '@/aerobic/ui/useAero';
import { Button, Section } from '@/design-system/ui';
import type { Action, Decision, Track } from '../core/types';
import { useShow } from './show';
import { useP } from './useProgression';

export function Hold() {
  const { hold } = useP();
  const [, go] = useLocation();
  return (
    <section className="mt-5 rounded-[26px] bg-red/12 p-5 text-red-ink">
      <h2 className="text-[21px]">{hold.title}</h2>
      <p className="mt-1.5 mb-4 leading-relaxed">{hold.text}</p>
      <Button variant="outline" className="w-full" onClick={() => go('/aerobic/setup')}>{hold.action}</Button>
    </section>
  );
}

const HEALTH = ['disease', 'warning', 'doctor'] as const;
export type Health = Partial<Record<(typeof HEALTH)[number], boolean>>;
export const answered = (h: Health) => HEALTH.every((q) => h[q] !== undefined);
export const risky = (h: Health) => HEALTH.some((q) => h[q]);
/** The same three questions as in the running and strength sections. */
export function HealthQuestions({ value, onChange }: { value: Health; onChange: (h: Health) => void }) {
  const a = useA();
  return <Section title={useP().health}>{HEALTH.map((q) => <YesNo key={q} question={a.screen.questions[q]} value={value[q]} onChange={(v) => onChange({ ...value, [q]: v })} />)}</Section>;
}

export function Select({ label, value, onChange, children }: { label: string; value: string; onChange: (v: string) => void; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[15px] text-muted">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="min-h-13 w-full rounded-control bg-surface px-4 text-[17px] font-semibold">{children}</select>
    </label>
  );
}
export function TextField({ label, value, onChange, hint, max = 40, numeric }: { label: string; value: string; onChange: (v: string) => void; hint?: string; max?: number; numeric?: boolean }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[15px] text-muted">{label}{hint && `, ${hint}`}</span>
      <input value={value} maxLength={max} autoComplete="off" inputMode={numeric ? 'text' : undefined} onChange={(e) => onChange(e.target.value)} className="min-h-13 w-full rounded-control bg-surface px-4 text-[18px] font-semibold tabular-nums" />
    </label>
  );
}

const TONE: Record<Action, string> = { up: 'text-mint-ink', moreVolume: 'text-mint-ink', keep: 'text-ink', down: 'text-amber-ink', deload: 'text-amber-ink', retest: 'text-amber-ink', pause: 'text-red-ink' };
/** What was decided and why. */
export function DecisionLine({ d, track, name }: { d: Decision; track: Track | undefined; name?: string }) {
  const p = useP();
  const show = useShow();
  const changed = show.changed(d, track);
  return (
    <div>
      {name && <p className="font-semibold">{name}</p>}
      <p className={`font-semibold ${TONE[d.action]}`}>{p.actions[d.action]}{changed && <span className="font-normal text-ink">. {changed}</span>}</p>
      <p className="mt-0.5 text-[15px] leading-relaxed text-muted">{d.reasons.map((r) => p.reasons[r]).join(' ')}</p>
    </div>
  );
}
