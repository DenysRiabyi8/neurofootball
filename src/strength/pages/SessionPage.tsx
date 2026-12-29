import { Play } from 'lucide-react';
import { useState } from 'react';
import { useLocation } from 'wouter';
import { daysBetween, shiftDay } from '@/aerobic/core/days';
import { matchDistance } from '@/aerobic/core/plan';
import type { Readiness, Scale5 } from '@/aerobic/core/types';
import { BottomBar, Note, Scale, SymptomPicker, Why, WhyList } from '@/aerobic/ui/parts';
import { useA, useFormat } from '@/aerobic/ui/useAero';
import { db } from '@/database/db';
import { Button, PageHead, Section, Sheet } from '@/design-system/ui';
import { useT } from '@/hooks/useData';
import { NotFound } from '@/pages/NotFound';
import { sound } from '@/services/sound';
import { EXERCISES, optionsFor } from '../core/exercises';
import { liftReadiness, type LiftReadiness } from '../core/health';
import { nearMatch, phaseOf } from '../core/plan';
import { MAIN, rampFor, sessionMinutes } from '../core/program';
import type { Item, Phase, PlannedStrength, Template } from '../core/types';
import { saveDraft, setChoice } from '../service';
import { restLabel, useKg, useSetsLabel } from '../ui/parts';
import { nextStrength, useBuilder, useS, useStrength } from '../ui/useStrength';
import { Hold } from './Dashboard';

type Shape = { template: Template; phase: Phase; light: boolean; noEccentric: boolean };

export function PlannedSessionPage({ id }: { id: string }) {
  const { plan, done } = useStrength();
  const s = plan?.sessions.find((x) => x.id === id && x.kind === 'lift');
  return s ? <SessionView shape={s} planned={s} finished={done.has(s.id)} /> : <NotFound />;
}

export function FreeSession() {
  const s = useS();
  const data = useStrength();
  const { profile, plan, ready, today, calendar } = data;
  const [template, setTemplate] = useState<Template>('F');
  if (!ready) return <NotFound />;
  const phase = nextStrength(data)?.phase ?? phaseOf(plan ? plan.weeks : 1, plan?.weeks ?? 6, profile.goal, profile.experience);
  return (
    <SessionView shape={{ template, phase, light: false, noEccentric: nearMatch(calendar, today) }}>
      <Section title={s.session.which} className="mt-4">
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={s.session.which}>
          {(['F', 'A', 'B', 'C'] as const).map((t) => <button key={t} type="button" role="radio" aria-checked={t === template} onClick={() => setTemplate(t)} className={`min-h-13 rounded-control px-3 leading-tight font-semibold transition-colors ${t === template ? 'bg-violet text-white' : 'bg-surface'}`}>{s.templates[t]}</button>)}
        </div>
      </Section>
    </SessionView>
  );
}

function SessionView({ shape, planned, finished, children }: { shape: Shape; planned?: PlannedStrength; finished?: boolean; children?: React.ReactNode }) {
  const s = useS();
  const x = s.session;
  const w = useT().training;
  const f = useFormat();
  const { profile, calendar, today } = useStrength();
  const { build, broke } = useBuilder();
  const [, go] = useLocation();
  const [checking, setChecking] = useState(false);
  const [swap, setSwap] = useState<Item | null>(null);
  const { items, dropped } = build(shape);
  const light = shape.light || profile.easyNext;
  if (checking) return <ReadyCheck shape={shape} planned={planned} onBack={() => setChecking(false)} />;
  return (
    <main className="screen pb-36!">
      <PageHead title={planned ? s.templates[shape.template] : x.free} onBack={() => go(planned ? '/strength/plan' : '/strength')} />
      <p className="mt-1 text-muted">{planned && `${planned.day === today ? s.dashboard.today : f.day(planned.day)}. `}{s.phases[shape.phase]}{light && `, ${s.plan.light}`}. {x.about(sessionMinutes(items))}</p>
      {children}
      {calendar.hold && <Hold />}
      <div className="mt-4 space-y-2 empty:hidden">
        {profile.easyNext && <Note tone="warn">{x.easyNext}</Note>}
        {broke && <Note tone="warn">{x.broke}</Note>}
        {shape.noEccentric && items.some((i) => i.slot === 'ham') && <Note>{x.noEccentric}</Note>}
      </div>
      <Section title={x.items} className="mt-6">
        <ItemList items={items} onSwap={setSwap} />
        <div className="mt-3 space-y-2 empty:hidden">
          {items.some((i) => i.load === null && EXERCISES[i.exerciseId].load !== 'none' && !EXERCISES[i.exerciseId].jump) && <Note>{x.feel}</Note>}
          {dropped.length > 0 && <Note>{x.dropped(dropped.map((d) => s.slots[d].toLowerCase()).join(', '))}</Note>}
        </div>
      </Section>
      {planned && (
        <Section title={w.whyTitle}>
          <WhyList>
            <Why kind="gives" title={w.gives}>{x.gives[shape.phase]}</Why>
            <Why kind="day" title={planned.day === today ? w.whyToday : w.whyDay}>{planned.notes.length ? planned.notes.map((n) => `${s.plan.notes[n]}.`).join(' ') : x.plainDay}</Why>
            <Why kind="numbers" title={w.whyNumbers}>{items.some((i) => i.main && i.load !== null) ? x.fromMax(Math.round(MAIN[shape.phase].pct * 100)) : x.fromFeel}</Why>
          </WhyList>
        </Section>
      )}
      <SwapSheet item={swap} onClose={() => setSwap(null)} />
      <BottomBar><Button className="w-full" disabled={finished || calendar.hold} onClick={() => { scrollTo(0, 0); setChecking(true); }}>{finished ? x.done : x.see}</Button></BottomBar>
    </main>
  );
}

export function ItemList({ items, onSwap }: { items: Item[]; onSwap?: (i: Item) => void }) {
  const s = useS();
  const kg = useKg();
  const sets = useSetsLabel();
  return (
    <ol>
      {items.map((i) => {
        const e = EXERCISES[i.exerciseId];
        const meta = [e.sided && s.perSide, i.load && e.load === 'hand' && s.perHand, i.rir && s.session.reserve(...i.rir), `${s.session.rest} ${restLabel(i.rest)}`].filter(Boolean).join(', ');
        return (
          <li key={i.slot} className="flex items-start gap-3 border-b border-line py-3.5 last:border-0">
            <div className="min-w-0 flex-1">
              <h3 className="text-[17px] leading-snug">{s.exercises[i.exerciseId].name}</h3>
              <p className="mt-0.5 font-semibold tabular-nums">{sets(i)}{(e.load !== 'none') && `, ${kg(i.exerciseId, i.load)}`}</p>
              <p className="text-[14px] leading-snug text-muted">{meta}</p>
            </div>
            {onSwap && <button type="button" aria-label={`${s.session.change}: ${s.exercises[i.exerciseId].name}`} onClick={() => onSwap(i)} className="-mr-2 min-h-12 shrink-0 px-2 text-[15px] font-medium text-violet-ink">{s.session.change}</button>}
          </li>
        );
      })}
    </ol>
  );
}

function SwapSheet({ item, onClose }: { item: Item | null; onClose: () => void }) {
  const s = useS();
  const { profile } = useStrength();
  const options = item ? optionsFor(item.slot, profile).filter((id) => id !== item.exerciseId) : [];
  return (
    <Sheet open={!!item} onClose={onClose} title={s.session.changeTitle}>
      {options.length ? (
        <>
          <p className="mb-4 text-muted">{s.session.changeNote}</p>
          <div className="flex flex-col gap-2">{options.map((id) => <Button key={id} variant="soft" onClick={() => { void setChoice(db, item!.slot, id); onClose(); }}>{s.exercises[id].name}</Button>)}</div>
        </>
      ) : <p className="leading-relaxed text-muted">{s.session.noChange}</p>}
    </Sheet>
  );
}

function ReadyCheck({ shape, planned, onBack }: { shape: Shape; planned?: PlannedStrength; onBack: () => void }) {
  const s = useS();
  const x = s.session;
  const r = useA().ready;
  const f = useFormat();
  const { profile, calendar, logs, otherLogs, plan, today } = useStrength();
  const { build } = useBuilder();
  const [, go] = useLocation();
  const [marks, setMarks] = useState<Partial<Record<'sleep' | 'fatigue' | 'legs' | 'mood', Scale5>>>({});
  const [symptoms, setSymptoms] = useState<Readiness['symptoms']>([]);
  const [result, setResult] = useState<LiftReadiness | null>(null);
  const complete = marks.sleep && marks.fatigue && marks.legs && marks.mood;

  const check = () => {
    const match = matchDistance(calendar, today);
    const played = otherLogs.filter((l) => l.kind === 'match' && l.day <= today).map((l) => daysBetween(l.day, today));
    const since = Math.min(...played, match.since ?? Infinity);
    const yesterday = shiftDay(today, -1);
    setResult(liftReadiness({ ...marks, symptoms } as Readiness, {
      sinceMatch: Number.isFinite(since) ? since : null, toMatch: match.to, sinceLift: logs[0] ? daysBetween(logs[0].day, today) : null,
      yesterdayRpe: Math.max(0, ...[...otherLogs, ...logs].filter((l) => l.day === yesterday).map((l) => l.rpe)),
    }));
    scrollTo(0, 0);
  };

  if (result) {
    const can = result.level === 'go' || result.level === 'light';
    const { items } = build(shape, { light: result.level === 'light', cut: result.cut });
    const light = shape.light || profile.easyNext || result.level === 'light';
    const ramps = items.filter((i) => i.main && i.load !== null && EXERCISES[i.exerciseId].load === 'bar').map((i) => ({ i, sets: rampFor(i.load!, profile.step) })).filter((y) => y.sets.length);
    const start = async () => {
      sound.unlock();
      await saveDraft(db, { id: 'me', startedAt: Date.now(), items, done: items.map(() => []), pain: items.map(() => false), index: 0, meta: { template: shape.template, phase: shape.phase, light, ...(planned && plan && { planId: plan.id, plannedId: planned.id }) } });
      go('/strength-run');
    };
    return (
      <main className="screen pb-36!">
        <PageHead title={s.ready.levels[result.level]} onBack={() => setResult(null)} />
        <div className="mt-4"><Note tone={result.level === 'stop' ? 'bad' : result.level === 'go' ? 'good' : 'warn'} role="status"><ul className="space-y-1">{result.reasons.map((k) => <li key={k}>{s.ready.reasons[k]}</li>)}</ul></Note></div>
        {can && (
          <>
            <Section title={x.warmup} className="mt-6"><ol className="list-decimal space-y-1.5 pl-6 leading-snug marker:font-bold marker:text-violet-ink">{x.warmupSteps.map((w) => <li key={w}>{w}</li>)}</ol></Section>
            {ramps.map(({ i, sets }) => <Section key={i.slot} title={x.ramp} className="mt-6"><p className="mb-1 text-muted">{s.exercises[i.exerciseId].name}</p><ul className="flex flex-wrap gap-x-6 gap-y-1 text-[17px] font-semibold tabular-nums">{sets.map(([kg, n]) => <li key={kg}>{f.num(kg)} {s.units.kg} × {n}</li>)}</ul></Section>)}
            <Section title={x.items} className="mt-6"><ItemList items={items} /></Section>
          </>
        )}
        <BottomBar>{can ? <Button className="w-full" onClick={() => void start()}><Play size={20} strokeWidth={2.4} />{x.start}</Button> : <Button className="w-full" onClick={() => go('/strength')}>{s.ready.home}</Button>}</BottomBar>
      </main>
    );
  }
  return (
    <main className="screen pb-36!">
      <PageHead title={x.check} onBack={onBack} />
      <p className="mt-2 mb-6 leading-relaxed text-muted">{x.checkText}</p>
      <div className="space-y-6">
        {(['sleep', 'fatigue', 'legs', 'mood'] as const).map((k) => <Scale key={k} text={r[k]} value={marks[k]} onChange={(v) => setMarks({ ...marks, [k]: v })} />)}
        <SymptomPicker label={r.symptoms} pain={s.report.pain} value={symptoms} onChange={setSymptoms} />
      </div>
      <BottomBar><Button className="w-full" disabled={!complete} onClick={check}>{r.check}</Button></BottomBar>
    </main>
  );
}
