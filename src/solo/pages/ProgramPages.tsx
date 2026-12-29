import { ChevronDown, ChevronUp, Copy, Pencil, Play, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useLocation } from 'wouter';
import { BottomBar, Note } from '@/aerobic/ui/parts';
import { db } from '@/database/db';
import { Button, Confirm, cx, IconButton, PageHead, Section, Segmented, Sheet, Stepper, Toggle } from '@/design-system/ui';
import { NotFound } from '@/pages/NotFound';
import { LevelPicker, REST } from '@/reactive/ui/ItemForm';
import { useR } from '@/reactive/ui/useReactive';
import { uid } from '@/utils/date';
import { defaultSettings } from '../core/defaults';
import { BETWEEN_SEC, buildItems, emptyProgram, MINUTES, modeItems, planSeconds, PROGRAM_LIMITS, READY_IDS, readyItems } from '../core/programs';
import { weakScenarios } from '../core/stats';
import { type Minutes, MODES, type ModeId, SCENARIO_IDS, type ScenarioId, type SimulationItem, type SoloFootballProgram } from '../core/types';
import { deleteSoloProgram, duplicateSoloProgram, saveSoloProgram } from '../service';
import { PositionSelect, SettingsForm, TechniqueSelect } from '../ui/ItemForm';
import { ScenarioSign } from '../ui/ScenarioSign';
import { useS, useSolo, useWhy } from '../ui/useSolo';

const minutesOf = (items: SimulationItem[], between: number = BETWEEN_SEC) => Math.max(1, Math.round(planSeconds(items, between) / 60));

function ItemList({ items }: { items: SimulationItem[] }) {
  const s = useS();
  const r = useR();
  return <ol className="space-y-2">{items.map((i, k) => <li key={k} className="flex items-baseline justify-between gap-4 leading-snug"><span>{s.scenarios[i.scenario].name}, {r.level.toLowerCase()} {i.level}</span><span className="shrink-0 text-muted tabular-nums">{i.settings.rounds} × {i.settings.roundSec} {r.sec}</span></li>)}</ol>;
}

export function Programs() {
  const s = useS();
  const p = s.programs;
  const r = useR();
  const { profile, programs, load, rows } = useSolo();
  const why = useWhy();
  const [, go] = useLocation();
  const [minutes, setMinutes] = useState<Minutes>(15);
  const [chosen, setChosen] = useState<ScenarioId[]>([]);
  const [light, setLight] = useState(load.level !== 'free');
  const [open, setOpen] = useState<SoloFootballProgram | null>(null);
  const items = buildItems({ scenarios: chosen.length ? chosen : weakScenarios(profile, rows), minutes, levels: profile.levels, position: profile.position, light });
  return (
    <main className="screen screen-plain">
      <PageHead title={p.title} onBack={() => go('/solo')} />
      <Section title={p.personal} className="mt-5">
        <Segmented label={p.minutes} value={minutes} options={MINUTES.map((v) => ({ value: v, label: r.minutes(v) }))} onChange={setMinutes} />
        <p className="mt-5 mb-2 font-semibold">{p.scenarios}</p>
        <div className="flex flex-wrap gap-2">
          {SCENARIO_IDS.map((id) => {
            const on = chosen.includes(id);
            return <button key={id} type="button" aria-pressed={on} onClick={() => setChosen(on ? chosen.filter((x) => x !== id) : [...chosen, id])} className={cx('min-h-12 rounded-control px-4 font-semibold transition-colors', on ? 'bg-violet text-white' : 'bg-surface')}>{s.scenarios[id].name}</button>;
          })}
        </div>
        {!chosen.length && <p className="mt-2 leading-relaxed text-muted">{p.auto}</p>}
        <div className="mt-3 space-y-3"><Toggle label={p.light} note={p.lightNote} checked={light} onChange={setLight} />{why && load.level !== 'free' && !light && <Note tone="warn">{r.programs.heavy(why)}</Note>}</div>
        <div className="mt-5 rounded-[22px] bg-surface p-5">
          <h3 className="mb-2 text-[17px]">{p.plan}, {r.programs.about(minutesOf(items))}</h3>
          <ItemList items={items} />
          <Button className="mt-4 w-full" onClick={() => go(`/solo-run/personal/now?min=${minutes}&list=${[...new Set(items.map((i) => i.scenario))].join(',')}${light ? '&light=1' : ''}`)}><Play size={20} />{r.start}</Button>
        </div>
      </Section>

      <Section title={p.ready}>
        <ul>
          {READY_IDS.map((id) => (
            <li key={id} className="flex items-center gap-4 border-b border-line py-4 last:border-0">
              <span className="min-w-0 flex-1 leading-snug"><span className="block font-semibold">{s.ready[id][0]}</span><span className="block text-[15px] text-muted">{s.ready[id][1]}</span><span className="text-[14px] text-muted">{r.programs.about(minutesOf(readyItems(id, profile)))}</span></span>
              <IconButton label={`${r.start}: ${s.ready[id][0]}`} onClick={() => go(`/solo-run/ready/${id}`)} className="bg-surface text-violet-ink"><Play size={22} /></IconButton>
            </li>
          ))}
        </ul>
      </Section>

      <Section title={p.own}>
        {programs.length ? <ul>{programs.map((x) => (
          <li key={x.id} className="flex items-center gap-3 border-b border-line last:border-0">
            <button type="button" className="min-h-18 min-w-0 flex-1 py-3 text-left leading-snug" onClick={() => setOpen(x)}><span className="block font-semibold">{x.name || s.builder.unnamed}</span><span className="text-[14px] text-muted">{r.programs.about(minutesOf(x.items, x.betweenSec))}</span></button>
            <IconButton label={`${r.start}: ${x.name}`} onClick={() => go(`/solo-run/custom/${x.id}`)} className="bg-surface text-violet-ink"><Play size={22} /></IconButton>
          </li>
        ))}</ul> : <p className="leading-relaxed text-muted">{p.ownNone}</p>}
        <Button variant="outline" className="mt-4 w-full" onClick={() => go('/solo/builder')}><Plus size={20} />{p.create}</Button>
      </Section>
      <ProgramSheet program={open} onClose={() => setOpen(null)} />
    </main>
  );
}

function ProgramSheet({ program, onClose }: { program: SoloFootballProgram | null; onClose: () => void }) {
  const s = useS();
  const r = useR();
  const b = r.builder;
  const [, go] = useLocation();
  const [removing, setRemoving] = useState(false);
  const name = program?.name || s.builder.unnamed;
  return (
    <>
      <Sheet open={!!program && !removing} onClose={() => !removing && onClose()} title={name}>
        {program && (
          <>
            <ItemList items={program.items} />
            <div className="mt-6 grid gap-2.5">
              <Button onClick={() => go(`/solo-run/custom/${program.id}`)}><Play size={20} />{r.start}</Button>
              <Button variant="soft" onClick={() => go(`/solo/builder/${program.id}`)}><Pencil size={18} />{b.edit}</Button>
              <Button variant="soft" onClick={() => void duplicateSoloProgram(db, program, b.copy(name).slice(0, 60)).then(onClose)}><Copy size={18} />{b.duplicate}</Button>
              <Button variant="outline" onClick={() => setRemoving(true)}><Trash2 size={18} />{r.delete}</Button>
            </div>
          </>
        )}
      </Sheet>
      <Confirm open={removing} onClose={() => setRemoving(false)} title={s.builder.deleteTitle} text={b.deleteText} confirm={r.delete} danger onConfirm={() => void deleteSoloProgram(db, program!.id).then(() => { setRemoving(false); onClose(); })} />
    </>
  );
}

export function ModePage({ id }: { id: string }) {
  return (MODES as readonly string[]).includes(id) && id !== 'scenario' && id !== 'custom' ? <Mode id={id as Exclude<ModeId, 'scenario' | 'custom'>} /> : <NotFound />;
}
function Mode({ id }: { id: Exclude<ModeId, 'scenario' | 'custom'> }) {
  const s = useS();
  const r = useR();
  const { profile } = useSolo();
  const [, go] = useLocation();
  const [minutes, setMinutes] = useState<Minutes>(id === 'activation' ? 5 : 10);
  const [position, setPosition] = useState(profile.position);
  const [technique, setTechnique] = useState<string | null>(id === 'technical' ? 'weak-foot' : null);
  const items = modeItems(id, profile, { minutes, position, technique });
  const q = new URLSearchParams({ min: String(minutes), pos: position, ...(technique && { tech: technique }) });
  return (
    <main className="screen pb-36!">
      <PageHead title={s.modes[id][0]} onBack={() => go('/solo')} />
      <p className="mt-2 text-[18px] leading-relaxed">{s.modes[id][1]}</p>
      {id !== 'activation' && <Section title={s.mode.minutes}><Segmented label={s.mode.minutes} value={minutes} options={MINUTES.map((v) => ({ value: v, label: r.minutes(v) }))} onChange={setMinutes} /></Section>}
      <Section title={s.settings.position}><PositionSelect label={s.settings.position} value={position} onChange={setPosition} /><p className="mt-2 leading-relaxed text-muted">{s.positions[position][1]}</p></Section>
      {id === 'technical' && <Section title={s.mode.technique}><TechniqueSelect label={s.mode.technique} value={technique} onChange={setTechnique} free={false} /></Section>}
      <Section title={`${s.programs.plan}, ${r.programs.about(minutesOf(items))}`}><ItemList items={items} /></Section>
      <BottomBar><Button className="w-full" onClick={() => go(`/solo-run/mode/${id}?${q}`)}><Play size={20} />{r.start}</Button></BottomBar>
    </main>
  );
}

export function Builder({ id }: { id?: string }) {
  const { programs } = useSolo();
  const old = programs.find((p) => p.id === id);
  if (id && !old) return <NotFound />;
  return <BuilderForm key={id ?? 'new'} old={old} />;
}

function BuilderForm({ old }: { old: SoloFootballProgram | undefined }) {
  const s = useS();
  const x = s.builder;
  const r = useR();
  const b = r.builder;
  const { profile } = useSolo();
  const [, go] = useLocation();
  const [p, setP] = useState<SoloFootballProgram>(() => old ?? emptyProgram(uid(), Date.now()));
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const setItems = (items: SimulationItem[]) => setP((y) => ({ ...y, items }));
  const patch = (i: number, y: Partial<SimulationItem>) => setItems(p.items.map((z, k) => (k === i ? { ...z, ...y } : z)));
  const move = (i: number, d: -1 | 1) => {
    const items = [...p.items];
    [items[i], items[i + d]] = [items[i + d]!, items[i]!];
    setItems(items);
    setOpen(null);
  };
  const add = (scenario: ScenarioId) => {
    setItems([...p.items, { scenario, level: profile.levels[scenario].level, auto: true, settings: defaultSettings(profile.position) }]);
    setOpen(p.items.length);
    setAdding(false);
  };
  const save = async (run: boolean) => {
    try {
      await saveSoloProgram(db, { ...p, name: p.name.trim() || x.unnamed });
      go(run ? `/solo-run/custom/${p.id}` : '/solo/programs', { replace: !run });
    } catch {
      setFailed(true);
    }
  };
  return (
    <main className="screen pb-40!">
      <PageHead title={old ? b.edit : x.title} onBack={() => go('/solo/programs')} />
      <label htmlFor="program-name" className="mt-5 mb-1.5 block text-[15px] text-muted">{b.name}</label>
      <input id="program-name" value={p.name} maxLength={60} autoComplete="off" placeholder={x.unnamed} onChange={(e) => setP({ ...p, name: e.target.value })} className="min-h-13 w-full rounded-control bg-surface px-4 text-[18px] font-semibold placeholder:font-normal placeholder:text-muted" />
      {p.items.length === 0 && <p className="mt-7 leading-relaxed text-muted">{x.empty}</p>}
      <ol className="mt-6 space-y-3">
        {p.items.map((item, i) => {
          const { name, levels } = s.scenarios[item.scenario];
          return (
            <li key={i} className="rounded-[22px] border-[1.5px] border-line" data-testid="builder-item">
              <button type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)} className="flex min-h-18 w-full items-center gap-4 p-4 text-left">
                <ScenarioSign id={item.scenario} />
                <span className="min-w-0 flex-1 leading-snug"><span className="block font-semibold">{name}</span><span className="text-[14px] text-muted">{r.level} {item.level}, {item.settings.rounds} × {item.settings.roundSec} {r.sec}</span></span>
                <ChevronDown size={22} className={cx('shrink-0 text-muted transition-transform duration-300', open === i && 'rotate-180')} aria-hidden />
              </button>
              {open === i && (
                <div className="border-t border-line px-4 pb-4">
                  <div className="py-3"><p className="mb-2">{r.level}</p><LevelPicker label={`${r.level}: ${name}`} value={item.level} onChange={(level) => patch(i, { level })} /><p className="mt-2 text-[14px] leading-snug text-muted">{levels[item.level - 1]}</p></div>
                  <SettingsForm value={item.settings} onChange={(y) => patch(i, { settings: { ...item.settings, ...y } })} />
                  <Toggle label={s.settings.auto} note={s.settings.autoNote} checked={item.auto} onChange={(auto) => patch(i, { auto })} />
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
      {p.items.length < PROGRAM_LIMITS.items ? <Button variant="outline" className="mt-4 w-full" onClick={() => setAdding(true)}><Plus size={20} />{x.add}</Button> : <p className="mt-4 text-muted">{x.max}</p>}
      {p.items.length > 1 && <div className="mt-4"><Stepper label={x.between} value={p.betweenSec} options={REST} format={(v) => `${v} ${r.sec}`} onChange={(betweenSec) => setP({ ...p, betweenSec })} /></div>}
      {p.items.length > 0 && <p className="mt-4 font-semibold" role="status">{b.total}: {r.programs.about(minutesOf(p.items, p.betweenSec))}</p>}
      {failed && <div className="mt-4"><Note tone="bad" role="alert">{r.error}</Note></div>}
      <Sheet open={adding} onClose={() => setAdding(false)} title={x.add}>
        <ul>{SCENARIO_IDS.map((id) => <li key={id}><button type="button" onClick={() => add(id)} className="flex min-h-16 w-full items-center gap-4 border-b border-line py-3 text-left"><ScenarioSign id={id} /><span className="leading-snug"><span className="block font-semibold">{s.scenarios[id].name}</span><span className="text-[14px] text-muted">{s.scenarios[id].short}</span></span></button></li>)}</ul>
      </Sheet>
      <BottomBar><Button variant="outline" className="flex-1 px-3!" disabled={!p.items.length} onClick={() => void save(false)}>{r.save}</Button><Button className="flex-[1.6] px-3!" disabled={!p.items.length} onClick={() => void save(true)}>{b.saveRun}</Button></BottomBar>
    </main>
  );
}
