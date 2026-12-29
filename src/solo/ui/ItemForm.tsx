import { useState } from 'react';
import { cx, Segmented, Sheet, Stepper } from '@/design-system/ui';
import { range, REST, SECONDS } from '@/reactive/ui/ItemForm';
import { useR } from '@/reactive/ui/useReactive';
import { mmss } from '@/utils/date';
import { POSITIONS, type PositionId, type PressureLevel, SITUATIONS, type SimulationSettings } from '../core/types';
import { TECHNIQUES, useS, useTechnique } from './useSolo';

const RATES = [0, 0.5, 1, 1.5, 2];
const select = 'min-h-13 w-full rounded-control bg-surface pr-10 pl-4 font-semibold';

export function PositionSelect({ value, onChange, label }: { value: PositionId; onChange: (p: PositionId) => void; label: string }) {
  const s = useS();
  return <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value as PositionId)} className={select}>{POSITIONS.map((p) => <option key={p} value={p}>{s.positions[p][0]}</option>)}</select>;
}
export function TechniqueSelect({ value, onChange, label, free = true }: { value: string | null; onChange: (p: string | null) => void; label: string; free?: boolean }) {
  const s = useS();
  const name = useTechnique();
  return <select aria-label={label} value={value ?? ''} onChange={(e) => onChange(e.target.value || null)} className={select}>{free && <option value="">{s.settings.free}</option>}{TECHNIQUES.map((id) => <option key={id} value={id}>{name(id)}</option>)}</select>;
}

/** All of it is optional: the level already sets sensible values. */
export function SettingsForm({ value: v, onChange }: { value: SimulationSettings; onChange: (patch: Partial<SimulationSettings>) => void }) {
  const s = useS();
  const x = s.settings;
  const r = useR();
  const [open, setOpen] = useState(false);
  const row = (label: string, control: React.ReactNode) => <div className="py-2.5"><p className="mb-2">{label}</p>{control}</div>;
  const rate = (label: string, k: 'pressureRate' | 'windowRate' | 'transitionRate') => <Stepper label={label} value={RATES.reduce((a, b) => (Math.abs(b - v[k]) < Math.abs(a - v[k]) ? b : a))} options={RATES} format={(n) => x.rates[n]!} onChange={(n) => onChange({ [k]: n })} />;
  const toggle = (id: (typeof SITUATIONS)[number]) => {
    const list = v.situations ?? [];
    const next = list.includes(id) ? list.filter((y) => y !== id) : [...list, id];
    onChange({ situations: next.length ? next : null });
  };
  return (
    <div className="divide-y divide-line">
      <Stepper label={x.round} value={v.roundSec} options={SECONDS} format={(n) => mmss(n * 1000)} onChange={(roundSec) => onChange({ roundSec })} />
      <Stepper label={x.rounds} value={v.rounds} options={range(1, 10, 1)} format={String} onChange={(rounds) => onChange({ rounds })} />
      <Stepper label={x.rest} value={v.restSec} options={[...new Set([...REST, v.restSec])].sort((a, b) => a - b)} format={(n) => mmss(n * 1000)} onChange={(restSec) => onChange({ restSec })} />
      {row(x.position, <PositionSelect label={x.position} value={v.position} onChange={(position) => onChange({ position })} />)}
      <button type="button" onClick={() => setOpen(true)} className="flex min-h-14 w-full items-center justify-between gap-4 text-left"><span>{x.situations}</span><span className="font-semibold text-violet-ink">{v.situations ? x.chosen(v.situations.length) : x.byLevel}</span></button>
      {rate(x.pressure, 'pressureRate')}
      {row(x.pressureMax, <Segmented label={x.pressureMax} value={v.pressureMax ?? 0} options={[0, 1, 2, 3].map((n) => ({ value: n, label: n ? String(n) : x.byLevel }))} onChange={(n) => onChange({ pressureMax: (n || null) as PressureLevel | null })} />)}
      {rate(x.windows, 'windowRate')}
      {row(x.windowLength, <Segmented label={x.windowLength} value={v.windowLength < 0.95 ? 'short' : v.windowLength > 1.05 ? 'long' : 'normal'} options={(['short', 'normal', 'long'] as const).map((k) => ({ value: k, label: x.lengths[k] }))} onChange={(k) => onChange({ windowLength: { short: 0.8, normal: 1, long: 1.4 }[k] })} />)}
      {rate(x.transitions, 'transitionRate')}
      {row(x.dirs, <Segmented label={x.dirs} value={v.dirs ?? 0} options={[0, 2, 4].map((n) => ({ value: n, label: n ? String(n) : x.byLevel }))} onChange={(n) => onChange({ dirs: (n || null) as 2 | 4 | null })} />)}
      {row(x.emphasis, <select aria-label={x.emphasis} value={v.emphasis} onChange={(e) => onChange({ emphasis: e.target.value as SimulationSettings['emphasis'] })} className={select}>{(['mixed', 'keep', 'progress', 'escape'] as const).map((k) => <option key={k} value={k}>{x.emphases[k]}</option>)}</select>)}
      {row(x.technique, <TechniqueSelect label={x.technique} value={v.technique} onChange={(technique) => onChange({ technique })} />)}
      {row(x.tempo, <Segmented label={x.tempo} value={v.tempo < 0.95 ? 'slow' : v.tempo > 1.05 ? 'fast' : 'normal'} options={(['slow', 'normal', 'fast'] as const).map((k) => ({ value: k, label: x.tempos[k] }))} onChange={(k) => onChange({ tempo: { slow: 0.85, normal: 1, fast: 1.15 }[k] })} />)}
      {row(x.random, <select aria-label={x.random} value={v.unpredictability ?? ''} onChange={(e) => onChange({ unpredictability: e.target.value === '' ? null : Number(e.target.value) })} className={select}><option value="">{x.byLevel}</option>{([[0.2, 'low'], [0.5, 'mid'], [0.9, 'high']] as const).map(([n, k]) => <option key={k} value={n}>{x.randoms[k]}</option>)}</select>)}
      <p className="pt-3 text-[14px] leading-relaxed text-muted">{x.safe}</p>
      <Sheet open={open} onClose={() => setOpen(false)} title={x.situations}>
        <p className="mb-3 leading-relaxed text-muted">{x.situationsNote}</p>
        <div className="flex flex-wrap gap-2">{SITUATIONS.map((id) => {
          const on = !!v.situations?.includes(id);
          return <button key={id} type="button" aria-pressed={on} onClick={() => toggle(id)} className={cx('min-h-12 rounded-control px-4 font-semibold', on ? 'bg-violet text-white' : 'bg-surface')}>{s.situations[id]}</button>;
        })}</div>
        <button type="button" onClick={() => { onChange({ situations: null }); setOpen(false); }} className="mt-4 min-h-12 font-semibold text-violet-ink">{r.exercise.reset}</button>
      </Sheet>
    </div>
  );
}
