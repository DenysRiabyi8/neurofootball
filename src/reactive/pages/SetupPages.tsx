import { Check, CircleCheck, Plus, Timer } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { BottomBar, Facts, Note, RowLink } from '@/aerobic/ui/parts';
import { Choice } from '@/aerobic/ui/parts';
import { COLOR_SHAPE } from '@/config/actions';
import { Swatch } from '@/components/Visual';
import { db } from '@/database/db';
import { Button, cx, PageHead, Section, Segmented, Sheet, Stepper, Toggle } from '@/design-system/ui';
import { useT } from '@/hooks/useData';
import { useFormat } from '@/aerobic/ui/useAero';
import { NotFound } from '@/pages/NotFound';
import type { SignalColor } from '@/types';
import { uid } from '@/utils/date';
import { ACTION_IDS, ACTIONS, isActionId } from '../core/actions';
import { TUNABLE } from '../core/levels';
import { type Calibration, type OwnAction, type Pace, REACTIVE_IDS, type Season } from '../core/types';
import { saveReactiveProfile } from '../service';
import { ActionScheme } from '../ui/ActionScheme';
import { range } from '../ui/ItemForm';
import { useR, useReactive } from '../ui/useReactive';
import { VisibleTest } from '../ui/VisibleTest';

const seconds = (f: ReturnType<typeof useFormat>, ms: number, unit: string) => `${f.num(Math.round(ms / 100) / 10)} ${unit}`;

export function CalibrationPage() {
  const r = useR();
  const s = r.setup;
  const f = useFormat();
  const { profile } = useReactive();
  const [, go] = useLocation();
  const [c, setC] = useState<Calibration>(profile.calibration);
  const [season, setSeason] = useState<Season>(profile.season);
  const [looking, setLooking] = useState(false);
  const [failed, setFailed] = useState(false);
  const [from, setFrom] = useState<number | null>(null);
  const set = (patch: Partial<Calibration>) => setC((x) => ({ ...x, ...patch }));
  const save = async () => {
    try {
      await saveReactiveProfile(db, { calibration: c, season });
      history.length > 1 ? history.back() : go('/reactive');
    } catch {
      setFailed(true);
    }
  };
  const measure = () => {
    if (from === null) return setFrom(performance.now());
    const ms = (performance.now() - from) / 5;
    set({ moveMs: Math.round(Math.min(4000, Math.max(1000, ms)) / 100) * 100 });
    setFrom(null);
  };
  return (
    <main className="screen pb-36!">
      <PageHead title={s.title} onBack={() => go('/reactive')} />
      <p className="mt-2 leading-relaxed text-muted">{s.text}</p>
      <Section title={s.distance}><Segmented label={s.distance} value={c.distance} options={([1, 2, 3] as const).map((v) => ({ value: v, label: s.metres(v) }))} onChange={(distance) => set({ distance, visible: false })} /></Section>
      <Section title={s.visible}>
        <p className="leading-relaxed text-muted">{s.visibleText}</p>
        <Button variant="outline" className="mt-3 w-full" onClick={() => setLooking(true)}>{c.visible && <Check size={20} aria-hidden />}{c.visible ? s.visibleOk : s.visibleGo}</Button>
      </Section>
      <Section title={s.space}><Segmented label={s.space} value={c.space} options={([3, 5, 8] as const).map((v) => ({ value: v, label: s.square(v) }))} onChange={(space) => set({ space })} /></Section>
      <Section title={s.read}><Stepper label={r.library.seconds} value={c.readMs} options={range(300, 1500, 100)} format={(v) => seconds(f, v, r.sec)} onChange={(readMs) => set({ readMs })} /><p className="mt-1 leading-relaxed text-muted">{s.readNote}</p></Section>
      <Section title={s.move}>
        <Stepper label={r.library.seconds} value={c.moveMs} options={range(1000, 4000, 100)} format={(v) => seconds(f, v, r.sec)} onChange={(moveMs) => set({ moveMs })} />
        <p className="mt-1 leading-relaxed text-muted">{s.moveNote}</p>
        {from !== null && <p className="mt-3 font-semibold" role="status">{s.measuring}</p>}
        <Button variant={from === null ? 'outline' : 'primary'} className="mt-3 w-full" onClick={measure}><Timer size={20} />{from === null ? s.measure : s.measureStop}</Button>
      </Section>
      <Section title={s.pace}><Segmented label={s.pace} value={c.pace} options={([1, 2, 3] as Pace[]).map((v) => ({ value: v, label: s.paces[v] }))} onChange={(pace) => set({ pace })} /></Section>
      <Section title={s.season}><Segmented label={s.season} value={season} options={(['off', 'pre', 'in'] as const).map((v) => ({ value: v, label: r.seasons[v] }))} onChange={setSeason} /><div className="mt-4"><Note>{s.calendarText}</Note><Link href="/reactive/plan" className="mt-1 inline-flex min-h-12 items-center font-semibold text-violet-ink underline">{r.plan.calendar}</Link></div></Section>
      {failed && <div className="mt-5"><Note tone="bad" role="alert">{r.error}</Note></div>}
      {looking && (
        <div className="stage bg-stage text-white" role="dialog" aria-modal="true" aria-label={r.run.visible}>
          <div className="stage-head px-5 pt-4"><h2 className="text-[24px]">{r.run.visible}</h2><p className="mt-1 leading-snug text-white/80">{r.run.visibleText}</p></div>
          <div className="stage-main min-h-0"><VisibleTest /></div>
          <div className="stage-foot"><VisibleAnswer onYes={() => { set({ visible: true }); setLooking(false); }} onNo={() => { set({ visible: false }); setLooking(false); }} /></div>
        </div>
      )}
      <BottomBar><Button className="w-full" onClick={() => void save()}>{r.save}</Button></BottomBar>
    </main>
  );
}
function VisibleAnswer({ onYes, onNo }: { onYes: () => void; onNo: () => void }) {
  const r = useR();
  const t = useT();
  const [bad, setBad] = useState(false);
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onNo();
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  });
  return (
    <div className="grid gap-2.5 px-5 pt-3 pb-4">
      {bad && <p className="leading-snug text-[#FFD466]" role="status">{r.run.noText}</p>}
      <Button autoFocus onClick={onYes}>{r.setup.visibleOk}</Button>
      <div className="grid grid-cols-2 gap-2.5"><button type="button" className="min-h-13 rounded-control bg-white/15 font-semibold" onClick={() => setBad(true)}>{r.run.no}</button><button type="button" className="min-h-13 rounded-control bg-white/15 font-semibold" onClick={onNo}>{t.common.close}</button></div>
    </div>
  );
}

export function ActionsPage() {
  const r = useR();
  const l = r.library;
  const { profile } = useReactive();
  const [, go] = useLocation();
  const [editing, setEditing] = useState<OwnAction | null>(null);
  return (
    <main className="screen screen-plain">
      <PageHead title={l.title} onBack={() => go('/reactive')} />
      <Section title={l.own} className="mt-5">
        {profile.ownActions.length ? <ul>{profile.ownActions.map((a) => <li key={a.id}><button type="button" onClick={() => setEditing(a)} className="flex min-h-14 w-full items-center justify-between gap-4 border-b border-line text-left"><span className="font-semibold">{a.name}</span><span className="text-[14px] text-muted">{l.levels[a.level]}</span></button></li>)}</ul> : <p className="leading-relaxed text-muted">{l.ownNone}</p>}
        <Button variant="outline" className="mt-4 w-full" onClick={() => setEditing({ id: `own-${uid()}`, name: '', level: 1, ms: 1500, combo: true, note: '', signal: null })}><Plus size={20} />{l.add}</Button>
      </Section>
      {([1, 2, 3] as const).map((level) => (
        <Section key={level} title={`${l.level}: ${l.levels[level]}`}>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {ACTIONS.filter((a) => a.level === level).map((a) => isActionId(a.id) && (
              <li key={a.id}><Link href={`/reactive/action/${a.id}`} className="flex h-full flex-col items-center rounded-[20px] border-[1.5px] border-line p-3 text-center"><ActionScheme id={a.id} className="w-full max-w-28" /><span className="mt-1 leading-tight font-semibold">{r.actions[a.id].name}</span></Link></li>
            ))}
          </ul>
        </Section>
      ))}
      <OwnActionSheet key={editing?.id ?? 'none'} action={editing} onClose={() => setEditing(null)} />
    </main>
  );
}

const SIGNALS: SignalColor[] = ['green', 'red', 'blue', 'yellow'];
const NAME_MAX = 20;
function OwnActionSheet({ action, onClose }: { action: OwnAction | null; onClose: () => void }) {
  const r = useR();
  const l = r.library;
  const t = useT();
  const f = useFormat();
  const { profile } = useReactive();
  const [x, setX] = useState(action);
  const [error, setError] = useState('');
  const known = !!action && profile.ownActions.some((a) => a.id === action.id);
  const others = profile.ownActions.filter((a) => a.id !== action?.id);
  const store = async (own: OwnAction[]) => {
    try {
      await saveReactiveProfile(db, { ownActions: own }, profile.updatedAt);
      onClose();
    } catch {
      setError(r.error);
    }
  };
  return (
    <Sheet open={!!action} onClose={onClose} title={known ? l.edit : l.add}>
      {x && (
        <form onSubmit={(e) => { e.preventDefault(); const name = x.name.trim(); if (!name) return setError(l.needName); void store([...others.map((a) => (x.signal && a.signal === x.signal ? { ...a, signal: null } : a)), { ...x, name, note: x.note.trim() }]); }}>
          <label htmlFor="own-name" className="mb-1.5 block text-[15px] text-muted">{l.name}</label>
          <input id="own-name" value={x.name} maxLength={NAME_MAX} autoComplete="off" aria-describedby="own-max" aria-invalid={!!error} onChange={(e) => { setX({ ...x, name: e.target.value }); setError(''); }} className="min-h-13 w-full rounded-control bg-surface px-4 text-[18px] font-semibold" />
          <p id="own-max" className="mt-1.5 text-[14px] text-muted">{l.max}</p>
          <label htmlFor="own-note" className="mt-4 mb-1.5 block text-[15px] text-muted">{l.note}</label>
          <textarea id="own-note" value={x.note} maxLength={300} rows={2} onChange={(e) => setX({ ...x, note: e.target.value })} className="w-full rounded-control bg-surface px-4 py-3 text-[16px] leading-relaxed" />
          <p className="mt-4 mb-2">{l.level}</p>
          <Segmented label={l.level} value={x.level} options={([1, 2, 3] as const).map((v) => ({ value: v, label: l.levels[v] }))} onChange={(level) => setX({ ...x, level })} />
          <div className="mt-2"><Stepper label={l.seconds} value={x.ms} options={range(800, 4000, 100)} format={(v) => seconds(f, v, r.sec)} onChange={(ms) => setX({ ...x, ms })} /></div>
          <Toggle label={l.asCombo} checked={x.combo} onChange={(combo) => setX({ ...x, combo })} />
          <p className="mt-2 mb-2">{l.signal}</p>
          <div className="grid grid-cols-5 gap-2" role="radiogroup" aria-label={l.signal}>
            <Choice on={x.signal === null} onClick={() => setX({ ...x, signal: null })} className="col-span-1 text-[13px]! leading-tight">{l.noSignal}</Choice>
            {SIGNALS.map((c) => <button key={c} type="button" role="radio" aria-checked={x.signal === c} aria-label={t.colors[c]} onClick={() => setX({ ...x, signal: c })} className={cx('grid min-h-13 place-items-center rounded-control bg-surface', x.signal === c && 'ring-3 ring-violet')}><Swatch color={c} shape={COLOR_SHAPE[c]} size={34} /></button>)}
          </div>
          {error && <p className="mt-4 text-red-ink" role="alert">{error}</p>}
          <div className="mt-6 grid gap-2.5"><Button type="submit">{r.save}</Button>{known && <Button variant="outline" onClick={() => void store(others)}>{r.delete}</Button>}</div>
        </form>
      )}
    </Sheet>
  );
}

export function ActionPage({ id }: { id: string }) {
  const r = useR();
  const l = r.library;
  const f = useFormat();
  const [, go] = useLocation();
  if (!isActionId(id)) return <NotFound />;
  const a = ACTIONS.find((x) => x.id === id)!;
  const x = r.actions[id];
  const used = REACTIVE_IDS.filter((e) => TUNABLE[e].actions.length && (a.combo || !['decision-override', 'late-decision', 'chaos-football'].includes(e)));
  const at = ACTION_IDS.indexOf(id);
  return (
    <main className="screen screen-plain">
      <PageHead title={x.name} onBack={() => go('/reactive/actions')} />
      {x.other && <p className="text-muted" lang="en">{x.other}</p>}
      <div className="mt-4 grid place-items-center rounded-card bg-surface p-4"><ActionScheme id={id} className="w-full max-w-72" /></div>
      <p className="mt-2 text-center text-[14px] text-muted">{l.scheme}</p>
      <Section title={l.steps}><p className="leading-relaxed">{x.steps}</p></Section>
      <Section title={l.mistake}><p className="leading-relaxed">{x.mistake}</p></Section>
      <div className="mt-6"><Facts rows={[[l.level, l.levels[a.level]], [l.space, r.setup.square(a.space as 3)], [l.time, seconds(f, a.ms, r.sec)]]} /></div>
      <p className="mt-2 text-[14px] leading-relaxed text-muted">{l.times}</p>
      <Section title={l.used}><p className="mb-1 text-muted">{a.combo ? l.combo : l.single}.</p>{used.map((e) => <RowLink key={e} href={`/reactive/exercise/${e}`} icon={<CircleCheck size={22} />} title={r.exercises[e].name} />)}</Section>
      <div className="mt-6 flex justify-between gap-3">{[at - 1, at + 1].map((i, k) => (ACTION_IDS[i] ? <Link key={k} href={`/reactive/action/${ACTION_IDS[i]}`} className="flex min-h-12 items-center font-semibold text-violet-ink">{r.actions[ACTION_IDS[i]!].name}</Link> : <span key={k} />))}</div>
    </main>
  );
}
