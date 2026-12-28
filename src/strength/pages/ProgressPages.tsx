import { Trash2 } from 'lucide-react';
import { lazy, Suspense, useMemo, useState } from 'react';
import { useLocation } from 'wouter';
import { weeklyLoad } from '@/aerobic/core/stats';
import { Note, SourceList } from '@/aerobic/ui/parts';
import { useFormat } from '@/aerobic/ui/useAero';
import { db } from '@/database/db';
import { Button, Confirm, IconButton, PageHead, Ring, Section } from '@/design-system/ui';
import { EXERCISE_IDS, EXERCISES, type ExerciseId } from '../core/exercises';
import { SOURCES } from '../core/sources';
import { liftTrend, strengthAdherence, strengthWeeks } from '../core/stats';
import { STRENGTH_TEST_IDS, type StrengthLog, type StrengthTest } from '../core/types';
import { deleteStrengthLog, deleteStrengthTest } from '../service';
import { useStrengthValue } from '../ui/parts';
import { useS, useStrength } from '../ui/useStrength';

const TrendChart = lazy(() => import('./StrengthCharts').then((m) => ({ default: m.TrendChart })));
const WeekChart = lazy(() => import('./StrengthCharts').then((m) => ({ default: m.WeekChart })));
const PAGE = 10;
const isTest = (x: StrengthLog | StrengthTest): x is StrengthTest => 'testId' in x;

export function StrengthProgress() {
  const s = useS();
  const p = s.progress;
  const f = useFormat();
  const { logs, tests, plan, done, today, profile, otherLogs } = useStrength();
  const [, go] = useLocation();
  const [shown, setShown] = useState(PAGE);
  const [picked, setPicked] = useState<ExerciseId | null>(null);
  const [removing, setRemoving] = useState<StrengthLog | StrengthTest | null>(null);
  const history = useMemo(() => [...logs, ...tests].sort((a, b) => b.at - a.at), [logs, tests]);
  const trends = useMemo(() => EXERCISE_IDS.filter((id) => EXERCISES[id].load !== 'none' && !EXERCISES[id].jump).map((id) => ({ id, points: liftTrend(logs, id, profile.bodyMass) })).filter((x) => x.points.length), [logs, profile.bodyMass]);
  const weeks = useMemo(() => strengthWeeks(logs, weeklyLoad(otherLogs, 8, today)), [logs, otherLogs, today]);
  const kept = plan ? strengthAdherence(plan, done, today) : null;
  if (!history.length) {
    return (
      <main className="screen screen-plain">
        <PageHead title={p.title} onBack={() => go('/strength')} />
        <h2 className="mt-8 text-[22px]">{p.empty}</h2>
        <p className="mt-2 leading-relaxed text-muted">{p.emptyText}</p>
      </main>
    );
  }
  const trend = trends.find((t) => t.id === picked) ?? trends[0];
  const tonnes = logs.reduce((n, l) => n + l.tonnage, 0) / 1000;
  const minutes = logs.reduce((n, l) => n + l.minutes, 0);
  return (
    <main className="screen screen-plain">
      <PageHead title={p.title} onBack={() => go('/strength')} />
      {logs.length > 0 && <p className="mt-3 text-[17px] leading-relaxed tabular-nums"><b>{logs.length}</b> {p.sessions(logs.length)}, <b>{f.num(minutes)}</b> {s.common.min}{tonnes > 0 && <>, <b>{f.speed(tonnes)}</b> {p.tonnes} {p.lifted}</>}</p>}
      {kept && kept.percent !== null && (
        <div className="mt-5 flex items-center gap-4 rounded-[26px] bg-surface p-5">
          <Ring value={kept.percent / 100} size={72} color="var(--violet)" label={`${p.adherence}: ${kept.percent}%`}><span className="text-[16px] font-bold tabular-nums">{kept.percent}%</span></Ring>
          <div><h2 className="text-[19px]">{p.adherence}</h2><p className="text-muted">{p.adherenceText(kept.done, kept.due)}</p></div>
        </div>
      )}
      {trend && (
        <Section title={p.max}>
          {trends.length > 1 && <select aria-label={p.which} className="mb-3 min-h-13 w-full rounded-control bg-surface px-4 pr-11 font-semibold" value={trend.id} onChange={(e) => setPicked(e.target.value as ExerciseId)}>{trends.map((t) => <option key={t.id} value={t.id}>{s.exercises[t.id].name}</option>)}</select>}
          <p className="flex items-baseline justify-between gap-4"><span className="leading-snug">{s.exercises[trend.id].name}</span><span className="shrink-0 text-right font-semibold tabular-nums">{f.num(Math.round(trend.points.at(-1)!.value))} {s.units.kg}<span className="block text-[14px] font-normal text-muted">{f.num(Number((trend.points.at(-1)!.value / profile.bodyMass).toFixed(2)))} {p.kgKg}</span></span></p>
          {trend.points.length > 1 && <div className="mt-2"><Suspense fallback={<div className="h-48" />}><TrendChart points={trend.points} name={s.exercises[trend.id].name} unit={s.units.kg} /></Suspense></div>}
          <p className="mt-3 text-[14px] leading-relaxed text-muted">{p.maxNote}</p>
        </Section>
      )}
      {logs.length > 0 && <Section title={p.volume}><Suspense fallback={<div className="h-60" />}><WeekChart points={weeks} /></Suspense><p className="mt-3 text-[14px] leading-relaxed text-muted">{p.volumeNote}</p></Section>}
      {tests.length > 0 && (
        <Section title={p.tests}>
          <div className="space-y-7">
            {STRENGTH_TEST_IDS.flatMap((id) => [...new Set(tests.filter((t) => t.testId === id).map((t) => t.unit))].map((unit) => ({ id, unit, list: tests.filter((t) => t.testId === id && t.unit === unit).reverse() }))).map(({ id, unit, list }) => <TestTrend key={`${id}-${unit}`} list={list} />)}
          </div>
        </Section>
      )}
      <Section title={p.history}>
        <ul>{history.slice(0, shown).map((x) => <HistoryRow key={x.id} x={x} onRemove={() => setRemoving(x)} />)}</ul>
        {history.length > shown && <Button variant="soft" className="mt-4 w-full" onClick={() => setShown(shown + PAGE)}>{p.more}</Button>}
      </Section>
      <Confirm open={!!removing} onClose={() => setRemoving(null)} title={removing && isTest(removing) ? p.deleteTest : p.deleteLog} text={removing && isTest(removing) ? p.deleteTestText : p.deleteLogText} confirm={s.common.delete} danger
        onConfirm={() => { setRemoving(null); if (removing) void (isTest(removing) ? deleteStrengthTest(db, removing.id) : deleteStrengthLog(db, removing.id)); }} />
    </main>
  );
}

function TestTrend({ list }: { list: StrengthTest[] }) {
  const s = useS();
  const f = useFormat();
  const value = useStrengthValue();
  const last = list.at(-1)!;
  const name = s.tests[last.testId].name;
  return (
    <div>
      <h3 className="flex items-baseline justify-between gap-4 text-[17px]">{name}<span className="shrink-0 tabular-nums">{value(last)}</span></h3>
      {last.asymmetry !== null && <p className="text-[15px] text-muted tabular-nums">{s.progress.sides}: {f.num(last.left!)} / {f.num(last.right!)}. {s.test.diff(f.num(last.asymmetry))}</p>}
      {last.relative !== null && <p className="text-[15px] text-muted tabular-nums">{s.test.relative(`${f.num(last.relative)} ${s.units[last.unit]}`)}</p>}
      {list.length > 1 && <div className="mt-2"><Suspense fallback={<div className="h-48" />}><TrendChart points={list} name={name} unit={s.units[last.unit]} /></Suspense></div>}
    </div>
  );
}

function HistoryRow({ x, onRemove }: { x: StrengthLog | StrengthTest; onRemove: () => void }) {
  const s = useS();
  const f = useFormat();
  const value = useStrengthValue();
  const name = isTest(x) ? s.tests[x.testId].name : s.templates[x.template];
  const sets = isTest(x) ? 0 : x.items.reduce((n, i) => n + i.sets.length, 0);
  return (
    <li className="flex items-center gap-3 border-b border-line py-2.5 last:border-0">
      <span className="min-w-0 flex-1 leading-snug"><b className="block">{name}</b><span className="text-[14px] text-muted tabular-nums">{f.short(x.day)}{isTest(x) ? x.estimated && `, ${s.test.estimated}` : `, ${s.sets(sets)}, ${x.minutes} ${s.common.min}, ${x.rpe}\u00a0/\u00a010`}</span></span>
      <span className="shrink-0 text-right font-semibold tabular-nums">{isTest(x) ? value(x) : x.tonnage > 0 && `${f.speed(x.tonnage / 1000)} ${s.progress.tonnes}`}</span>
      <IconButton label={`${s.common.delete}: ${name}, ${f.short(x.day)}`} onClick={onRemove}><Trash2 size={20} className="text-muted" /></IconButton>
    </li>
  );
}

export function StrengthScience() {
  const x = useS().science;
  const [, go] = useLocation();
  return (
    <main className="screen screen-plain">
      <PageHead title={x.title} onBack={() => go('/strength')} />
      <p className="mt-2 leading-relaxed text-muted">{x.text}</p>
      {([[x.proven, x.provenList], [x.own, x.ownList]] as const).map(([title, list]) => <Section key={title} title={title}><ul className="list-disc space-y-2 pl-5 leading-relaxed marker:text-violet-ink">{list.map((y) => <li key={y}>{y}</li>)}</ul></Section>)}
      <div className="mt-6"><Note>{x.disclaimer}</Note></div>
      <Section title={x.sources}><SourceList ids={Object.keys(SOURCES)} table={SOURCES} /></Section>
    </main>
  );
}
