import { ChevronDown, ChevronUp, Copy, Pencil, Play, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useLocation } from 'wouter';
import { BottomBar, Note } from '@/aerobic/ui/parts';
import { db } from '@/database/db';
import { Button, Confirm, cx, IconButton, PageHead, Section, Segmented, Sheet, Stepper, Toggle } from '@/design-system/ui';
import { NotFound } from '@/pages/NotFound';
import { uid } from '@/utils/date';
import { defaultReactiveSettings } from '../core/levels';
import { emptyProgram, planSeconds, PROGRAM_LIMITS, READY, READY_IDS, readyForChaos, REST_BETWEEN } from '../core/programs';
import { GOALS, type ProgramItem, REACTIVE_IDS, type ReactiveExerciseId, type ReactiveGoal, type ReactiveMode, type ReactiveTrainingProgram, type SessionMinutes } from '../core/types';
import { deleteReactiveProgram, duplicateReactiveProgram, saveReactiveProgram } from '../service';
import { ExerciseSign } from '../ui/ExerciseSign';
import { LevelPicker, REST, SettingsForm } from '../ui/ItemForm';
import { goalItems, MINUTES, readyItems } from '../ui/launch';
import { useR, useReactive } from '../ui/useReactive';
import { useMode } from './Dashboard';

const minutesOf = (items: ProgramItem[], between: number) => Math.max(1, Math.round(planSeconds(items, between) / 60));

export function Programs() {
  const r = useR();
  const p = r.programs;
  const data = useReactive();
  const { profile, programs, load } = data;
  const [, go] = useLocation();
  const [mode, setMode] = useMode();
  const [goal, setGoal] = useState<ReactiveGoal>('reaction');
  const [minutes, setMinutes] = useState<SessionMinutes>(10);
  const [light, setLight] = useState(load.level !== 'free');
  const [open, setOpen] = useState<ReactiveTrainingProgram | null>(null);
  const items = goalItems(data, goal, minutes, mode, light);
  const why = load.reasons.filter((x) => x !== 'team' && x !== 'inSeason' && x !== 'offSeason').map((x) => r.loadReasons[x]).join(', ');
  return (
    <main className="screen screen-plain">
      <PageHead title={p.title} onBack={() => go('/reactive')} />
      <Section title={p.personal} className="mt-5">
        <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label={p.goal}>
          {GOALS.map((g) => (
            <button key={g} type="button" role="radio" aria-checked={g === goal} onClick={() => setGoal(g)} className={cx('min-h-16 rounded-[18px] border-[1.5px] px-4 py-2.5 text-left leading-snug transition-colors', g === goal ? 'border-violet bg-surface' : 'border-line')}>
              <span className="block font-semibold">{r.goals[g][0]}</span><span className="text-[14px] text-muted">{r.goals[g][1]}</span>
            </button>
          ))}
        </div>
        <div className="mt-5 space-y-4">
          <div><p className="mb-2 font-semibold">{p.minutes}</p><Segmented label={p.minutes} value={minutes} options={MINUTES.map((v) => ({ value: v, label: r.minutes(v) }))} onChange={setMinutes} /></div>
          <div><p className="mb-2 font-semibold">{p.mode}</p><Segmented label={p.mode} value={mode} options={(['screen', 'ball'] as const).map((v) => ({ value: v, label: r.modes[v] }))} onChange={setMode} /></div>
          <Toggle label={p.light} note={p.lightNote} checked={light} onChange={setLight} />
          {why && load.level !== 'free' && !light && <Note tone="warn">{p.heavy(why)}</Note>}
          {goal === 'complex' && !readyForChaos(profile.levels[mode]) && <Note>{p.chaosLater}</Note>}
        </div>
        <div className="mt-5 rounded-[22px] bg-surface p-5">
          <h3 className="mb-2 text-[17px]">{p.plan}, {p.about(minutesOf(items, REST_BETWEEN[mode]))}</h3>
          <ItemList items={items} />
          <Button className="mt-4 w-full" onClick={() => go(`/reactive-run/goal/${goal}?min=${minutes}&mode=${mode}${light ? '&light=1' : ''}`)}><Play size={20} />{r.start}</Button>
        </div>
      </Section>

      <Section title={p.ready}>
        <ul>
          {READY_IDS.map((id) => {
            const x = READY[id];
            return (
              <li key={id} className="flex items-center gap-4 border-b border-line py-4 last:border-0">
                <span className="min-w-0 flex-1 leading-snug"><span className="block font-semibold">{r.ready[id][0]}</span><span className="block text-[15px] text-muted">{r.ready[id][1]}</span><span className="text-[14px] text-muted">{r.modes[x.mode]}, {p.about(minutesOf(readyItems(profile, id), REST_BETWEEN[x.mode]))}</span></span>
                <IconButton label={`${r.start}: ${r.ready[id][0]}`} onClick={() => go(`/reactive-run/ready/${id}`)} className="bg-surface text-violet-ink"><Play size={22} /></IconButton>
              </li>
            );
          })}
        </ul>
      </Section>

      <Section title={p.own}>
        {programs.length ? <ul>{programs.map((x) => (
          <li key={x.id} className="flex items-center gap-3 border-b border-line last:border-0">
            <button type="button" className="min-h-18 min-w-0 flex-1 py-3 text-left leading-snug" onClick={() => setOpen(x)}><span className="block font-semibold">{x.name || r.builder.unnamed}</span><span className="text-[14px] text-muted">{r.modes[x.items[0]!.settings.mode]}, {p.about(minutesOf(x.items, x.restBetweenSec))}</span></button>
            <IconButton label={`${r.start}: ${x.name}`} onClick={() => go(`/reactive-run/custom/${x.id}`)} className="bg-surface text-violet-ink"><Play size={22} /></IconButton>
          </li>
        ))}</ul> : <p className="leading-relaxed text-muted">{p.ownNone}</p>}
        <Button variant="outline" className="mt-4 w-full" onClick={() => go('/reactive/builder')}><Plus size={20} />{p.create}</Button>
      </Section>
      <ProgramSheet program={open} onClose={() => setOpen(null)} />
    </main>
  );
}

function ItemList({ items }: { items: ProgramItem[] }) {
  const r = useR();
  return <ol className="space-y-2">{items.map((i, k) => <li key={k} className="flex items-baseline justify-between gap-4 leading-snug"><span>{r.exercises[i.exercise].name}, {r.level.toLowerCase()} {i.level}</span><span className="shrink-0 text-muted tabular-nums">{i.settings.rounds} × {i.settings.roundSec} {r.sec}</span></li>)}</ol>;
}

function ProgramSheet({ program, onClose }: { program: ReactiveTrainingProgram | null; onClose: () => void }) {
  const r = useR();
  const b = r.builder;
  const [, go] = useLocation();
  const [removing, setRemoving] = useState(false);
  return (
    <>
      <Sheet open={!!program && !removing} onClose={() => !removing && onClose()} title={program?.name || b.unnamed}>
        {program && (
          <>
            <ItemList items={program.items} />
            <div className="mt-6 grid gap-2.5">
              <Button onClick={() => go(`/reactive-run/custom/${program.id}`)}><Play size={20} />{r.start}</Button>
              <Button variant="soft" onClick={() => go(`/reactive/builder/${program.id}`)}><Pencil size={18} />{b.edit}</Button>
              <Button variant="soft" onClick={() => void duplicateReactiveProgram(db, program, b.copy(program.name || b.unnamed).slice(0, 60)).then(onClose)}><Copy size={18} />{b.duplicate}</Button>
              <Button variant="outline" onClick={() => setRemoving(true)}><Trash2 size={18} />{r.delete}</Button>
            </div>
          </>
        )}
      </Sheet>
      <Confirm open={removing} onClose={() => setRemoving(false)} title={b.deleteTitle} text={b.deleteText} confirm={r.delete} danger onConfirm={() => void deleteReactiveProgram(db, program!.id).then(() => { setRemoving(false); onClose(); })} />
    </>
  );
}

export function Builder({ id }: { id?: string }) {
  const { programs } = useReactive();
  const old = programs.find((p) => p.id === id);
  if (id && !old) return <NotFound />;
  return <BuilderForm key={id ?? 'new'} old={old} />;
}

function BuilderForm({ old }: { old: ReactiveTrainingProgram | undefined }) {
  const r = useR();
  const b = r.builder;
  const { profile } = useReactive();
  const [, go] = useLocation();
  const [p, setP] = useState<ReactiveTrainingProgram>(() => old ?? emptyProgram(uid(), Date.now()));
  const [mode, setMode] = useState<ReactiveMode>(old?.items[0]?.settings.mode ?? 'screen');
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const setItems = (items: ProgramItem[]) => setP((x) => ({ ...x, items }));
  const patch = (i: number, x: Partial<ProgramItem>) => setItems(p.items.map((y, k) => (k === i ? { ...y, ...x } : y)));
  const move = (i: number, d: -1 | 1) => {
    const items = [...p.items];
    [items[i], items[i + d]] = [items[i + d]!, items[i]!];
    setItems(items);
    setOpen(null);
  };
  const add = (exercise: ReactiveExerciseId) => {
    setItems([...p.items, { exercise, level: profile.levels[mode][exercise].level, auto: true, settings: defaultReactiveSettings(mode) }]);
    setOpen(p.items.length);
    setAdding(false);
  };
  const changeMode = (m: ReactiveMode) => {
    setMode(m);
    const { roundSec, rounds, restSec } = defaultReactiveSettings(m);
    setItems(p.items.map((i) => ({ ...i, settings: { ...i.settings, mode: m, roundSec, rounds, restSec } })));
  };
  const save = async (run: boolean) => {
    try {
      await saveReactiveProgram(db, { ...p, name: p.name.trim() || b.unnamed });
      go(run ? `/reactive-run/custom/${p.id}` : '/reactive/programs', { replace: !run });
    } catch {
      setFailed(true);
    }
  };
  return (
    <main className="screen pb-40!">
      <PageHead title={old ? b.edit : b.title} onBack={() => go('/reactive/programs')} />
      <label htmlFor="program-name" className="mt-5 mb-1.5 block text-[15px] text-muted">{b.name}</label>
      <input id="program-name" value={p.name} maxLength={60} autoComplete="off" placeholder={b.unnamed} onChange={(e) => setP({ ...p, name: e.target.value })} className="min-h-13 w-full rounded-control bg-surface px-4 text-[18px] font-semibold placeholder:font-normal placeholder:text-muted" />
      <div className="mt-5"><p className="mb-2 font-semibold">{b.mode}</p><Segmented label={b.mode} value={mode} options={(['screen', 'ball'] as const).map((v) => ({ value: v, label: r.modes[v] }))} onChange={changeMode} /></div>

      {p.items.length === 0 && <p className="mt-7 leading-relaxed text-muted">{b.empty}</p>}
      <ol className="mt-6 space-y-3">
        {p.items.map((item, i) => {
          const name = r.exercises[item.exercise].name;
          return (
            <li key={i} className="rounded-[22px] border-[1.5px] border-line" data-testid="builder-item">
              <button type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)} className="flex min-h-18 w-full items-center gap-4 p-4 text-left">
                <ExerciseSign id={item.exercise} />
                <span className="min-w-0 flex-1 leading-snug"><span className="block font-semibold">{name}</span><span className="text-[14px] text-muted">{r.level} {item.level}, {item.settings.rounds} × {item.settings.roundSec} {r.sec}</span></span>
                <ChevronDown size={22} className={cx('shrink-0 text-muted transition-transform duration-300', open === i && 'rotate-180')} aria-hidden />
              </button>
              {open === i && (
                <div className="border-t border-line px-4 pb-4">
                  <div className="py-3"><p className="mb-2">{r.exercise.choose}</p><LevelPicker label={`${r.exercise.choose}: ${name}`} value={item.level} onChange={(level) => patch(i, { level })} /><p className="mt-2 text-[14px] leading-snug text-muted">{r.exercises[item.exercise].levels[item.level - 1]}</p></div>
                  <SettingsForm exercise={item.exercise} level={item.level} value={item.settings} onChange={(s) => patch(i, { settings: { ...item.settings, ...s } })} />
                  <Toggle label={r.exercise.progression} note={r.exercise.progressionNote} checked={item.auto} onChange={(auto) => patch(i, { auto })} />
                  <div className="mt-2 flex gap-2">
                    <IconButton label={`${b.up}: ${name}`} disabled={i === 0} onClick={() => move(i, -1)} className="bg-surface"><ChevronUp size={22} /></IconButton>
                    <IconButton label={`${b.down}: ${name}`} disabled={i === p.items.length - 1} onClick={() => move(i, 1)} className="bg-surface"><ChevronDown size={22} /></IconButton>
                    <Button variant="soft" className="flex-1" onClick={() => { setItems(p.items.filter((_, k) => k !== i)); setOpen(null); }}><Trash2 size={18} />{b.remove}</Button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {p.items.length < PROGRAM_LIMITS.items ? <Button variant="outline" className="mt-4 w-full" onClick={() => setAdding(true)}><Plus size={20} />{b.add}</Button> : <p className="mt-4 text-muted">{b.max}</p>}
      {p.items.length > 1 && <div className="mt-4"><Stepper label={b.between} value={p.restBetweenSec} options={REST} format={(v) => `${v} ${r.sec}`} onChange={(restBetweenSec) => setP({ ...p, restBetweenSec })} /></div>}
      {p.items.length > 0 && <p className="mt-4 font-semibold" role="status">{b.total}: {r.programs.about(minutesOf(p.items, p.restBetweenSec))}</p>}
      {failed && <div className="mt-4"><Note tone="bad" role="alert">{r.error}</Note></div>}
      <Sheet open={adding} onClose={() => setAdding(false)} title={b.add}>
        <ul>{REACTIVE_IDS.map((id) => <li key={id}><button type="button" onClick={() => add(id)} className="flex min-h-16 w-full items-center gap-4 border-b border-line py-3 text-left"><ExerciseSign id={id} /><span className="leading-snug"><span className="block font-semibold">{r.exercises[id].name}</span><span className="text-[14px] text-muted">{r.exercises[id].short}</span></span></button></li>)}</ul>
      </Sheet>
      <BottomBar><Button variant="outline" className="flex-1 px-3!" disabled={!p.items.length} onClick={() => void save(false)}>{r.save}</Button><Button className="flex-[1.6] px-3!" disabled={!p.items.length} onClick={() => void save(true)}>{b.saveRun}</Button></BottomBar>
    </main>
  );
}
