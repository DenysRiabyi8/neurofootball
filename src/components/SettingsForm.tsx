import { Plus, X } from 'lucide-react';
import { useState } from 'react';
import { COLOR_SHAPE, COMMAND_ACTIONS, SIGNAL_COLORS } from '@/config/actions';
import { EXERCISES } from '@/config/exercises';
import { Button, cx, IconButton, Segmented, Stepper, Toggle } from '@/design-system/ui';
import { savePrefs, useActionLabel, useData, useT } from '@/hooks/useData';
import { levelText } from '@/locales/levels';
import { type ExerciseId, type ExerciseSettings, LEVELS } from '@/types';
import { uid } from '@/utils/date';
import { Swatch } from './Visual';

type Props = { id: ExerciseId; value: ExerciseSettings; onChange: (s: ExerciseSettings) => void };

export function LevelPicker({ id, value, onChange }: Props) {
  const t = useT();
  const { prefs } = useData();
  return (
    <div>
      <div role="radiogroup" aria-label={t.common.level} className="flex gap-2">
        {LEVELS.map((l) => (
          <button key={l} type="button" role="radio" aria-checked={l === value.level} aria-label={`${t.common.level} ${l}, ${t.levels[l - 1]}`}
            onClick={() => onChange({ ...value, level: l, hint: l <= 2 })}
            className={cx('min-h-13 flex-1 rounded-control text-[19px] font-semibold transition-colors', l === value.level ? 'bg-ink text-bg' : 'bg-surface')}>
            {l}
          </button>
        ))}
      </div>
      <p className="mt-2.5 min-h-11 text-[15px] leading-normal text-muted"><b className="font-semibold text-ink">{t.levels[value.level - 1]}.</b> {levelText(id, value.level, prefs.lang)}</p>
    </div>
  );
}

export function SettingsForm({ id, value, onChange }: Props) {
  const t = useT();
  const e = EXERCISES[id];
  const set = (patch: Partial<ExerciseSettings>) => onChange({ ...value, ...patch });
  return (
    <div className="divide-y divide-line">
      {e.modes.length > 1 && (
        <div className="pb-4"><Segmented label={t.detail.mode} value={value.mode} options={e.modes.map((m) => ({ value: m, label: t.detail.modes[m] }))} onChange={(mode) => set({ mode })} /></div>
      )}
      <Stepper label={e.amountKind === 'time' ? t.detail.duration : t.detail.attempts} value={value.amount} options={e.amounts} format={(v) => (e.amountKind === 'time' ? t.common.duration(v) : String(v))} onChange={(amount) => set({ amount })} />
      <Stepper label={t.detail.rounds} value={value.rounds} options={[1, 2, 3, 4, 5]} format={String} onChange={(rounds) => set({ rounds })} />
      {value.rounds > 1 && <Stepper label={t.detail.rest} value={value.restSec} options={[0, 10, 20, 30, 45, 60, 90]} format={t.common.seconds} onChange={(restSec) => set({ restSec })} />}
      <Stepper label={t.detail.speed} value={value.speed} options={[0.75, 1, 1.25]} format={(v) => t.detail.speeds[v]!} onChange={(speed) => set({ speed })} />
      {e.hasHint && <Toggle label={t.detail.hint} checked={value.hint} onChange={(hint) => set({ hint })} />}
    </div>
  );
}

export function ColorActions() {
  const t = useT();
  const label = useActionLabel();
  const { prefs } = useData();
  const options = [...COMMAND_ACTIONS, ...prefs.customActions.map((a) => a.id)];
  return (
    <ul className="space-y-2">
      {SIGNAL_COLORS.slice(0, 5).map((c) => (
        <li key={c} className="flex items-center gap-4">
          <Swatch shape={COLOR_SHAPE[c]} color={c} size={48} />
          <select aria-label={t.colors[c]} value={prefs.colorActions[c]} onChange={(e) => savePrefs({ colorActions: { ...prefs.colorActions, [c]: e.target.value } })} className="min-h-13 min-w-0 flex-1 rounded-control bg-surface pr-11 pl-4 text-[16px]">
            {options.map((o) => <option key={o} value={o}>{label(o)}</option>)}
          </select>
        </li>
      ))}
    </ul>
  );
}

export function CommandBuilder() {
  const t = useT();
  const label = useActionLabel();
  const { prefs } = useData();
  const [text, setText] = useState('');
  const on = prefs.enabledActions;
  const toggle = (id: string) => {
    const next = on.includes(id) ? on.filter((x) => x !== id) : [...on, id];
    if (next.length >= 2) void savePrefs({ enabledActions: next });
  };
  const add = () => {
    const name = text.trim();
    if (!name) return;
    const id = uid();
    void savePrefs({ customActions: [...prefs.customActions, { id, label: name }], enabledActions: [...on, id] });
    setText('');
  };
  const remove = (id: string) => {
    const enabled = on.filter((x) => x !== id);
    void savePrefs({
      customActions: prefs.customActions.filter((a) => a.id !== id),
      enabledActions: enabled.length >= 2 ? enabled : ['feint', 'turn'],
      // A color must not point to a command that no longer exists
      colorActions: Object.fromEntries(Object.entries(prefs.colorActions).map(([c, a]) => [c, a === id ? 'dribble' : a])) as typeof prefs.colorActions,
    });
  };
  return (
    <div>
      <p className="mb-3 text-[15px] leading-normal text-muted">{t.detail.commandsNote}</p>
      <div className="flex flex-wrap gap-2">
        {[...COMMAND_ACTIONS, ...prefs.customActions.map((a) => a.id)].map((id) => {
          const own = prefs.customActions.some((a) => a.id === id);
          return (
            <span key={id} className={cx('inline-flex items-center rounded-control', on.includes(id) ? 'bg-ink text-bg' : 'bg-surface')}>
              <button type="button" aria-pressed={on.includes(id)} onClick={() => toggle(id)} className="min-h-12 px-4 text-[16px] font-medium">{label(id)}</button>
              {own && <IconButton label={`${t.common.delete}: ${label(id)}`} onClick={() => remove(id)} className="-ml-3"><X size={18} /></IconButton>}
            </span>
          );
        })}
      </div>
      <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={18} aria-label={t.detail.addCommand} placeholder={t.detail.addCommand} className="min-h-13 min-w-0 flex-1 rounded-control bg-surface px-4 text-[16px] placeholder:text-muted" />
        <Button type="submit" variant="outline" disabled={!text.trim()}><Plus size={20} />{t.detail.add}</Button>
      </form>
    </div>
  );
}
