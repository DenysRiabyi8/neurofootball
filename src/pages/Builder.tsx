import { ArrowDown, ArrowUp, Play, Plus, SlidersHorizontal, X } from 'lucide-react';
import { Reorder } from 'motion/react';
import { useState } from 'react';
import { useLocation, useSearch } from 'wouter';
import { suggestedLevel } from '@/analytics/stats';
import { ModuleIcon } from '@/components/ModuleIcon';
import { LevelPicker, SettingsForm } from '@/components/SettingsForm';
import { defaultSettings, EXERCISES, exercisesOf, MODULES } from '@/config/exercises';
import { programSeconds, PROGRAMS } from '@/config/programs';
import { db } from '@/database/db';
import { Button, Confirm, IconButton, PageHead, Sheet, Stepper } from '@/design-system/ui';
import { useData, useT } from '@/hooks/useData';
import { sound } from '@/services/sound';
import type { ExerciseId, ProgramItem } from '@/types';
import { uid } from '@/utils/date';
import { NotFound } from './NotFound';
import { useAmountText } from './ProgramPages';

type Item = ProgramItem & { key: string };
const withKey = (i: ProgramItem): Item => ({ exerciseId: i.exerciseId, settings: { ...i.settings }, key: uid() });

export function Builder({ id }: { id?: string }) {
  const { programs } = useData();
  const t = useT();
  const from = new URLSearchParams(useSearch()).get('from');
  const source = id ? programs.find((p) => p.id === id) : PROGRAMS.find((p) => p.id === from);
  if (id && !source) return <NotFound text={t.program.gone} />;
  return <Editor key={id ?? from ?? 'new'} id={id} initial={source} />;
}

function Editor({ id, initial }: { id?: string; initial?: { name: string; items: ProgramItem[]; restBetweenSec: number; createdAt: number } }) {
  const t = useT();
  const { results } = useData();
  const amount = useAmountText();
  const [, go] = useLocation();
  const [name, setName] = useState(initial?.name ?? '');
  const [items, setItems] = useState<Item[]>(() => initial?.items.map(withKey) ?? []);
  const [rest, setRest] = useState(initial?.restBetweenSec ?? 30);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const back = id ? `/program/${id}` : '/training';
  const change = (next: Item[]) => {
    setItems(next);
    setDirty(true);
  };
  const move = (i: number, by: number) => {
    const next = [...items];
    [next[i], next[i + by]] = [next[i + by]!, next[i]!];
    change(next);
  };
  const add = (exerciseId: ExerciseId) => {
    change([...items, withKey({ exerciseId, settings: defaultSettings(exerciseId, suggestedLevel(results, exerciseId)) })]);
    setAdding(false);
  };
  const save = async () => {
    const programId = id ?? uid();
    await db.programs.put({
      id: programId, name: name.trim() || t.builder.title, builtIn: false, restBetweenSec: rest, createdAt: id ? initial!.createdAt : Date.now(),
      items: items.map(({ exerciseId, settings }) => ({ exerciseId, settings })),
    });
    return programId;
  };
  const current = items.find((i) => i.key === editing);

  return (
    <main className="screen screen-plain">
      <PageHead onBack={() => (dirty ? setLeaving(true) : go(back))} action={<Button variant="quiet" className="px-3" disabled={!items.length} onClick={() => void save().then((p) => go(`/program/${p}`, { replace: true }))}>{t.common.save}</Button>} />
      <h1 className="sr-only">{t.builder.title}</h1>
      <input value={name} onChange={(e) => { setName(e.target.value); setDirty(true); }} maxLength={32} aria-label={t.builder.name} placeholder={t.builder.title} className="w-full rounded-lg bg-transparent py-1 text-[32px] font-bold tracking-tight placeholder:text-muted" />
      <p className="mt-1 mb-5 text-[17px] text-muted">{items.length ? t.builder.about(t.common.exercises(items.length), Math.max(1, Math.round(programSeconds({ items, restBetweenSec: rest }) / 60))) : t.builder.empty}</p>

      <Reorder.Group axis="y" values={items} onReorder={change} className="space-y-2.5">
        {items.map((i, k) => (
          <Reorder.Item key={i.key} value={i} dragListener={false} className="flex items-center gap-3 rounded-[22px] bg-surface py-2 pr-1 pl-3">
            <ModuleIcon id={EXERCISES[i.exerciseId].module} size={44} />
            <button type="button" onClick={() => setEditing(i.key)} aria-label={`${t.builder.settingsOf}: ${t.exercises[i.exerciseId].name}`} className="min-h-14 min-w-0 flex-1 text-left">
              <span className="block leading-tight font-semibold">{t.exercises[i.exerciseId].name}</span>
              <span className="mt-0.5 flex items-center gap-1.5 text-[14px] text-muted"><SlidersHorizontal size={14} className="shrink-0" aria-hidden />{amount(i)}</span>
            </button>
            <span className="flex shrink-0">
              <span className="flex flex-col">
                <IconButton label={t.builder.up} disabled={k === 0} onClick={() => move(k, -1)}><ArrowUp size={20} /></IconButton>
                <IconButton label={t.builder.down} disabled={k === items.length - 1} onClick={() => move(k, 1)}><ArrowDown size={20} /></IconButton>
              </span>
              <IconButton label={t.builder.remove} onClick={() => change(items.filter((x) => x.key !== i.key))} className="self-center"><X size={20} /></IconButton>
            </span>
          </Reorder.Item>
        ))}
      </Reorder.Group>
      <Button variant="outline" className="mt-3 w-full" onClick={() => setAdding(true)}><Plus size={20} />{t.builder.add}</Button>
      {items.length > 1 && <div className="mt-4"><Stepper label={t.builder.restBetween} value={rest} options={[0, 10, 15, 20, 30, 45, 60, 90]} format={t.common.seconds} onChange={(v) => { setRest(v); setDirty(true); }} /></div>}
      {items.length > 0 && <Button className="mt-6 w-full" onClick={() => { sound.unlock(); void save().then((p) => go(`/program-run/${p}`, { replace: true })); }}><Play size={20} strokeWidth={2.4} />{t.builder.saveStart}</Button>}

      <Sheet open={adding} onClose={() => setAdding(false)} title={t.builder.choose}>
        {MODULES.map((m) => (
          <section key={m.id} className="mb-5 last:mb-0">
            <h3 className="mb-1 text-[16px] text-muted">{t.modules[m.id].name}</h3>
            {exercisesOf(m.id).map((e) => (
              <button key={e.id} type="button" onClick={() => add(e.id)} className="flex min-h-14 w-full items-center gap-3.5 text-left">
                <ModuleIcon id={m.id} size={40} /><span className="flex-1 text-[17px] font-medium">{t.exercises[e.id].name}</span><Plus size={20} className="text-muted" />
              </button>
            ))}
          </section>
        ))}
      </Sheet>
      <Sheet open={!!current} onClose={() => setEditing(null)} title={current ? t.exercises[current.exerciseId].name : ''}>
        {current && (
          <>
            <LevelPicker id={current.exerciseId} value={current.settings} onChange={(settings) => change(items.map((x) => (x.key === current.key ? { ...x, settings } : x)))} />
            <div className="mt-4"><SettingsForm id={current.exerciseId} value={current.settings} onChange={(settings) => change(items.map((x) => (x.key === current.key ? { ...x, settings } : x)))} /></div>
            <Button className="mt-5 w-full" onClick={() => setEditing(null)}>{t.common.done}</Button>
          </>
        )}
      </Sheet>
      <Confirm open={leaving} title={t.builder.leaveTitle} text={t.builder.leaveText} confirm={t.builder.leave} onClose={() => setLeaving(false)} onConfirm={() => go(back)} />
    </main>
  );
}
