import { ArrowDown, ArrowUp, ChevronDown, Copy, Minus, Play, Plus, Trash2 } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { useLocation } from 'wouter';
import { BottomBar, Fold, Note } from '@/aerobic/ui/parts';
import { db } from '@/database/db';
import { Button, Confirm, cx, IconButton, PageHead, Segmented, Sheet, Stepper } from '@/design-system/ui';
import { useData } from '@/hooks/useData';
import { NotFound } from '@/pages/NotFound';
import { uid } from '@/utils/date';
import { clamp, type IntervalPlan, LIMITS, MAX_PARTS, type Part, READY } from '../core';
import { findPlan, isSample, newPlan, part, usePlanLabel } from '../plans';
import { COLOR, Strip } from '../Strip';
import { BigField, Dial, HoldButton, nudge, useNumberInput } from '../TimeField';
import { useI } from '../text';
import { arm } from './TimerPage';

export function EditPage({ id }: { id?: string }) {
  const [plan, setPlan] = useState<IntervalPlan | null | undefined>(() => (id ? undefined : newPlan()));
  useEffect(() => {
    if (id) void findPlan(id).then(setPlan);
  }, [id]);
  if (plan === undefined) return null;
  return plan ? <Editor saved={plan} fresh={!id} /> : <NotFound />;
}

const SETS = Array.from({ length: LIMITS.sets[1] }, (_, i) => i + 1);

function Editor({ saved, fresh }: { saved: IntervalPlan; fresh: boolean }) {
  const t = useI();
  const [, go] = useLocation();
  const { prefs } = useData();
  const label = usePlanLabel();
  const [plan, setPlan] = useState(saved);
  const [leaving, setLeaving] = useState(false);
  const [removing, setRemoving] = useState(false);
  const nameId = useId();
  const set = (patch: Partial<IntervalPlan>) => setPlan((p) => ({ ...p, ...patch }));
  const sample = isSample(saved.id);
  const changed = plan !== saved && JSON.stringify(plan) !== JSON.stringify(saved);
  const mine = !fresh && !sample;

  /** A sample stays as it is: its changed version is saved as an own interval. */
  const save = async () => {
    const own = sample ? { ...plan, id: uid(), createdAt: Date.now() } : plan;
    await db.ivPlans.put({ ...own, name: own.name.trim() });
    return own.id;
  };
  const start = async () => {
    arm();
    go(`/intervals-run/${changed || fresh ? await save() : plan.id}`);
  };
  const back = () => (changed ? setLeaving(true) : go('/intervals'));
  const saveAndClose = () => void save().then(() => go('/intervals'));

  const ready = <Stepper label={t.ready} value={plan.ready} options={READY} format={(n) => (n ? `${n} ${t.sec}` : t.off)} onChange={(v) => set({ ready: v })} />;

  return (
    <main className="screen pb-44!">
      <PageHead title={fresh ? t.create : label.name(saved)} onBack={back} />
      <div className="mt-4"><Segmented label={t.mode} value={plan.mode} options={[{ value: 'same', label: t.same }, { value: 'mixed', label: t.mixed }]} onChange={(mode) => set({ mode })} /></div>

      {plan.mode === 'same' ? (
        <div className="mt-4 space-y-3">
          <BigField label={t.work} value={plan.work} range={LIMITS.work} step={5} time onChange={(work) => set({ work })} />
          <BigField label={t.rest} value={plan.rest} range={LIMITS.rest} step={5} time onChange={(rest) => set({ rest })} />
          <BigField label={t.reps} value={plan.reps} range={LIMITS.reps} onChange={(reps) => set({ reps })} />
        </div>
      ) : (
        <>
          <Parts parts={plan.parts} onChange={(change) => setPlan((p) => ({ ...p, parts: change(p.parts) }))} />
          <div className="mt-4"><Stepper label={t.repeatAll} value={plan.sets} options={SETS} format={(n) => `${n} ×`} onChange={(sets) => set({ sets })} /></div>
          {plan.sets > 1 && <div className="mt-2"><BigField label={t.round} value={plan.setRest} range={LIMITS.setRest} step={5} time onChange={(setRest) => set({ setRest })} /></div>}
        </>
      )}

      {plan.mode === 'same' ? (
        <div className="mt-3">
          <Fold title={t.extra}>
            <Stepper label={t.sets} value={plan.sets} options={SETS} format={String} onChange={(sets) => set({ sets })} />
            {plan.sets > 1 && <div className="my-2"><BigField label={t.setRest} value={plan.setRest} range={LIMITS.setRest} step={5} time onChange={(setRest) => set({ setRest })} /></div>}
            {ready}
          </Fold>
        </div>
      ) : <div className="mt-2">{ready}</div>}

      <label htmlFor={nameId} className="mt-5 mb-1.5 block text-[15px] text-muted">{t.name}</label>
      <input id={nameId} value={plan.name} maxLength={40} autoComplete="off" placeholder={t.nameHint} onChange={(e) => set({ name: e.target.value })} className="min-h-13 w-full rounded-control bg-surface px-4 text-[17px]" />

      <div className="mt-5 space-y-3">
        {(!prefs.sounds || prefs.volume === 0) && <Note tone="warn">{t.soundOff}</Note>}
        <Note>{t.keep}</Note>
      </div>
      {mine && (
        <div className="mt-4 grid gap-1 sm:grid-cols-2">
          <Button variant="quiet" onClick={() => void db.ivPlans.put({ ...plan, id: uid(), name: t.copyOf(label.name(plan)).slice(0, 40), createdAt: Date.now() }).then(() => go('/intervals'))}><Copy size={20} />{t.duplicate}</Button>
          <Button variant="quiet" className="text-red-ink!" onClick={() => setRemoving(true)}><Trash2 size={20} />{t.remove}</Button>
        </div>
      )}

      <BottomBar>
        <div className="w-full">
          <div className="mb-3">
            <p className="mb-1.5 flex justify-between text-[15px]"><span className="text-muted">{t.total}</span><span className="font-semibold tabular-nums" data-testid="total">{label.total(plan)}</span></p>
            <Strip plan={plan} />
          </div>
          <div className="flex gap-3">
            {(changed || fresh) && <Button variant="outline" onClick={saveAndClose}>{t.save}</Button>}
            <Button className="flex-1" onClick={() => void start()}><Play size={20} strokeWidth={2.4} />{t.start}</Button>
          </div>
        </div>
      </BottomBar>

      <Sheet open={leaving} onClose={() => setLeaving(false)} title={t.unsaved}>
        <p className="mb-6 text-muted">{t.unsavedText}</p>
        <div className="flex flex-col gap-3">
          <Button onClick={saveAndClose}>{t.save}</Button>
          <Button variant="outline" onClick={() => go('/intervals')}>{t.drop}</Button>
        </div>
      </Sheet>
      <Confirm open={removing} title={t.removeTitle} text={t.removeText} confirm={t.remove} danger onClose={() => setRemoving(false)} onConfirm={() => void db.ivPlans.delete(plan.id).then(() => go('/intervals'))} />
    </main>
  );
}

type Change = (parts: Part[]) => Part[];

function Parts({ parts, onChange }: { parts: Part[]; onChange: (c: Change) => void }) {
  const t = useI();
  const [active, setActive] = useState<string | null>(null);
  const full = parts.length >= MAX_PARTS;
  const add = (kind: Part['kind']) => {
    // The new part repeats the last one of its kind, which is the usual next step
    const last = parts.findLast((p) => p.kind === kind);
    onChange((all) => [...all, part(kind, last?.sec)]);
  };
  const edit = (id: string, patch: Partial<Part>) => onChange((all) => all.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  const move = (i: number, by: number) => onChange((all) => {
    const next = [...all];
    [next[i], next[i + by]] = [next[i + by]!, next[i]!];
    return next;
  });
  return (
    <>
      <ol className="mt-4 space-y-2">
        {parts.map((p, i) => (
          <PartRow key={p.id} p={p} open={active === p.id} onOpen={(on) => setActive(on ? p.id : null)} onEdit={(patch) => edit(p.id, patch)}>
            <IconButton label={t.up} disabled={i === 0} onClick={() => move(i, -1)} className="bg-bg"><ArrowUp size={20} /></IconButton>
            <IconButton label={t.down} disabled={i === parts.length - 1} onClick={() => move(i, 1)} className="bg-bg"><ArrowDown size={20} /></IconButton>
            <IconButton label={t.copy} disabled={full} onClick={() => onChange((all) => all.toSpliced(i + 1, 0, { ...p, id: uid() }))} className="bg-bg"><Copy size={20} /></IconButton>
            <IconButton label={t.remove} disabled={parts.length === 1} onClick={() => onChange((all) => all.filter((x) => x.id !== p.id))} className="bg-bg text-red-ink"><Trash2 size={20} /></IconButton>
          </PartRow>
        ))}
      </ol>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button variant="outline" className="px-2! text-[16px]!" disabled={full} onClick={() => add('work')}><Plus size={20} />{t.addWork}</Button>
        <Button variant="outline" className="px-2! text-[16px]!" disabled={full} onClick={() => add('rest')}><Plus size={20} />{t.addRest}</Button>
        <Button variant="outline" className="col-span-2 px-2! text-[16px]!" disabled={full} onClick={() => add('open')}><Plus size={20} />{t.addOpen}</Button>
      </div>
    </>
  );
}

function PartRow({ p, open, onOpen, onEdit, children }: { p: Part; open: boolean; onOpen: (on: boolean) => void; onEdit: (patch: Partial<Part>) => void; children: React.ReactNode }) {
  const t = useI();
  const id = useId();
  const name = p.label.trim() || t.kinds[p.kind];
  const change = (sec: number) => onEdit({ sec });
  const field = useNumberInput({ value: p.sec, range: LIMITS.work, onChange: change });
  const add = (dir: 1 | -1) => { field.drop(); change(clamp(nudge(p.sec, 5, dir), LIMITS.work)); };
  return (
    <li className="rounded-[18px] bg-surface p-1.5" data-testid="part">
      <div className="flex items-center gap-0.5">
        <button type="button" aria-expanded={open} aria-label={t.openPart(name)} onClick={() => onOpen(!open)} className="flex min-h-12 min-w-0 flex-1 items-center gap-2 rounded-xl pl-1.5 text-left max-[359px]:gap-1.5">
          <span className={cx('size-3 shrink-0 rounded-[4px]', COLOR[p.kind])} aria-hidden />
          <span className="min-w-0 flex-1 text-[15px] leading-tight font-medium wrap-anywhere">{name}</span>
          <ChevronDown size={18} className={cx('shrink-0 text-muted transition-transform duration-300 max-[359px]:hidden', open && 'rotate-180')} aria-hidden />
        </button>
        {p.kind !== 'open' && (
          <>
            <HoldButton label={`${name}: ${t.less}`} disabled={p.sec <= LIMITS.work[0]} onStep={() => add(-1)}><Minus size={20} /></HoldButton>
            <input {...field.input} aria-label={`${name}, ${t.seconds}`} aria-describedby={`${id}-hint`} onFocus={(e) => { e.currentTarget.select(); onOpen(true); }} className="min-h-12 w-14 rounded-xl bg-bg text-center text-[18px] font-bold tabular-nums" />
            <HoldButton label={`${name}: ${t.more}`} disabled={p.sec >= LIMITS.work[1]} onStep={() => add(1)}><Plus size={20} /></HoldButton>
          </>
        )}
      </div>
      <p id={`${id}-hint`} aria-live="polite" className={cx('px-2 text-[14px] text-red-ink', field.bad && 'py-1')}>{field.bad && t.range(...LIMITS.work)}</p>
      {open && (
        <div className="p-1.5">
          {p.kind !== 'open' && <Dial value={p.sec} range={LIMITS.work} onChange={(v) => { field.drop(); change(v); }} />}
          <label htmlFor={id} className="mt-1 mb-1 block text-[14px] text-muted">{t.label}</label>
          <input id={id} value={p.label} maxLength={30} autoComplete="off" placeholder={t.labelHint} onChange={(e) => onEdit({ label: e.target.value })} className="min-h-12 w-full rounded-control bg-bg px-3 text-[16px]" />
          <div className="mt-2 flex justify-between gap-2">{children}</div>
        </div>
      )}
    </li>
  );
}
