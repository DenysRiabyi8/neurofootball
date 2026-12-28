import { useState } from 'react';
import { cx, Segmented, Sheet, Stepper } from '@/design-system/ui';
import { mmss } from '@/utils/date';
import { ACTION_IDS } from '../core/actions';
import { TUNABLE } from '../core/levels';
import { LEVELS, type Level, type ReactiveExerciseId, type ReactiveExerciseSettings } from '../core/types';
import { useActionName, useR, useReactive } from './useReactive';

export const range = (a: number, b: number, step: number) => Array.from({ length: Math.floor((b - a) / step) + 1 }, (_, i) => a + i * step);
export const SECONDS = [20, 30, 40, 45, 50, 60, 75, 90, 105, 120, 150, 180];
export const REST = [0, 10, 15, 20, 30, 45, 60, 75, 90, 120, 150, 180];
const SHARES = [-1, 0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7];
const FAKES = [-1, 0.1, 0.2, 0.3, 0.4, 0.5];

export const LevelPicker = ({ value, onChange, label }: { value: Level; onChange: (v: Level) => void; label: string }) => (
  <Segmented label={label} value={value} options={LEVELS.map((v) => ({ value: v, label: String(v) }))} onChange={onChange} />
);

/** Only the settings that change something on this level are shown. */
export function SettingsForm({ exercise, level, value: s, onChange }: { exercise: ReactiveExerciseId; level: Level; value: ReactiveExerciseSettings; onChange: (patch: Partial<ReactiveExerciseSettings>) => void }) {
  const r = useR();
  const x = r.exercise;
  const can = (k: keyof (typeof TUNABLE)[ReactiveExerciseId]) => TUNABLE[exercise][k].includes(level);
  const share = (v: number) => (v < 0 ? x.auto : `${Math.round(v * 100)}%`);
  const [open, setOpen] = useState(false);
  const pick = (label: string, k: 'directions' | 'ruleSets', options: (2 | 3 | 4)[]) => (
    <div className="py-2"><p className="mb-2">{label}</p><Segmented label={label} value={s[k] ?? 0} options={[{ value: 0, label: x.auto }, ...options.map((v) => ({ value: v as number, label: String(v) }))]} onChange={(v) => onChange({ [k]: v || null })} /></div>
  );
  return (
    <div className="divide-y divide-line">
      <Stepper label={x.round} value={s.roundSec} options={SECONDS} format={(v) => mmss(v * 1000)} onChange={(roundSec) => onChange({ roundSec })} />
      <Stepper label={x.roundCount} value={s.rounds} options={range(1, 10, 1)} format={String} onChange={(rounds) => onChange({ rounds })} />
      <Stepper label={x.rest} value={s.restSec} options={REST} format={(v) => mmss(v * 1000)} onChange={(restSec) => onChange({ restSec })} />
      <div className="py-2"><p className="mb-2">{x.tempo}</p><Segmented label={x.tempo} value={s.tempo < 0.95 ? 'slow' : s.tempo > 1.05 ? 'fast' : 'normal'} options={(['slow', 'normal', 'fast'] as const).map((v) => ({ value: v, label: x.tempos[v] }))} onChange={(v) => onChange({ tempo: { slow: 0.85, normal: 1, fast: 1.15 }[v] })} /></div>
      {can('directions') && pick(x.directions, 'directions', [2, 4])}
      {can('change') && <Stepper label={x.change} value={s.change ?? -1} options={SHARES} format={share} onChange={(v) => onChange({ change: v < 0 ? null : v })} />}
      {can('fake') && <Stepper label={x.fake} value={s.fake ?? -1} options={FAKES} format={share} onChange={(v) => onChange({ fake: v < 0 ? null : v })} />}
      {can('ruleSets') && pick(x.rules, 'ruleSets', [2, 3])}
      {can('foot') && <div className="py-2"><p className="mb-2">{x.foot}</p><Segmented label={x.foot} value={s.foot} options={(['both', 'left', 'right'] as const).map((v) => ({ value: v, label: r.foot[v] }))} onChange={(foot) => onChange({ foot })} /></div>}
      {can('actions') && <button type="button" onClick={() => setOpen(true)} className="flex min-h-14 w-full items-center justify-between gap-4 text-left"><span>{x.actions}</span><span className="font-semibold text-violet-ink">{s.actions.length ? x.chosen(s.actions.length) : x.auto}</span></button>}
      <Sheet open={open} onClose={() => setOpen(false)} title={x.actions}><ActionPicker combo={exercise === 'decision-override' || exercise === 'late-decision' || exercise === 'chaos-football'} value={s.actions} onChange={(actions) => onChange({ actions })} /></Sheet>
    </div>
  );
}

function ActionPicker({ value, onChange, combo }: { value: string[]; onChange: (v: string[]) => void; combo: boolean }) {
  const r = useR();
  const name = useActionName();
  const { profile, book } = useReactive();
  const ids = [...profile.ownActions.map((a) => a.id), ...ACTION_IDS].filter((id) => !combo || book.get(id)?.combo);
  return (
    <>
      <p className="mb-3 leading-relaxed text-muted">{r.exercise.actionsNote}</p>
      <div className="flex flex-wrap gap-2">
        {ids.map((id) => {
          const on = value.includes(id);
          return <button key={id} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter((v) => v !== id) : [...value, id])} className={cx('min-h-12 rounded-control px-4 font-semibold', on ? 'bg-violet text-white' : 'bg-surface')}>{name(id)}</button>;
        })}
      </div>
    </>
  );
}
