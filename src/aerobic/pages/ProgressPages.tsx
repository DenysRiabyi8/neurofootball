import { Trash2 } from 'lucide-react';
import { lazy, Suspense, useMemo, useState } from 'react';
import { useLocation } from 'wouter';
import { db } from '@/database/db';
import { Button, Confirm, IconButton, PageHead, Ring, Section } from '@/design-system/ui';
import { SOURCES, type SourceId } from '../core/sources';
import { adherence, weeklyLoad } from '../core/stats';
import { type AerobicLog, type AerobicTest, TEST_IDS } from '../core/types';
import { deleteLog, deleteTest } from '../service';
import { Note, SourceList } from '../ui/parts';
import { useDoseLabel } from '../ui/SessionInfo';
import { useA, useAero, useFormat } from '../ui/useAero';
import { useTestValue } from './Tests';

const LoadChart = lazy(() => import('./AeroCharts').then((m) => ({ default: m.LoadChart })));
const TestChart = lazy(() => import('./AeroCharts').then((m) => ({ default: m.TestChart })));
const WEEKS = 8;
const PAGE = 10;
const isTest = (x: AerobicLog | AerobicTest): x is AerobicTest => 'testId' in x;

export function AeroProgress() {
  const a = useA();
  const p = a.progress;
  const f = useFormat();
  const { logs, tests, plan, today } = useAero();
  const [, go] = useLocation();
  const [shown, setShown] = useState(PAGE);
  const [removing, setRemoving] = useState<AerobicLog | AerobicTest | null>(null);
  const weeks = useMemo(() => weeklyLoad(logs, WEEKS, today), [logs, today]);
  const history = useMemo(() => [...logs, ...tests].sort((x, y) => (x.day === y.day ? y.at - x.at : y.day < x.day ? -1 : 1)), [logs, tests]);
  const runs = logs.filter((l) => l.kind === 'run');
  const kept = plan ? adherence(plan, logs, tests, today) : null;

  if (!history.length) {
    return (
      <main className="screen screen-plain">
        <PageHead title={p.title} onBack={() => go('/aerobic')} />
        <h2 className="mt-8 text-[22px]">{p.empty}</h2>
        <p className="mt-2 mb-6 leading-relaxed text-muted">{p.emptyText}</p>
        <Button className="w-full" onClick={() => go('/aerobic/tests')}>{a.protocol.toTest}</Button>
      </main>
    );
  }
  const metres = runs.reduce((s, l) => s + (l.metres ?? 0), 0);
  const minutes = runs.reduce((s, l) => s + l.minutes, 0);
  return (
    <main className="screen screen-plain">
      <PageHead title={p.title} onBack={() => go('/aerobic')} />
      <p className="mt-3 text-[17px] leading-relaxed tabular-nums"><b>{runs.length}</b> {p.sessions(runs.length)}, <b>{minutes}</b> {a.units.min} {p.time}{metres > 0 && <>, <b>{f.speed(metres / 1000)}</b> {a.units.km} {p.distance}</>}</p>
      {kept && kept.percent !== null && (
        <div className="mt-5 flex items-center gap-4 rounded-[26px] bg-surface p-5">
          <Ring value={kept.percent / 100} size={72} color="var(--violet)" label={`${p.adherence}: ${kept.percent}%`}><span className="text-[16px] font-bold tabular-nums">{kept.percent}%</span></Ring>
          <div><h2 className="text-[19px]">{p.adherence}</h2><p className="text-muted">{p.adherenceText(kept.done, kept.due)}</p></div>
        </div>
      )}
      {logs.length > 0 && <Section title={p.load}><Suspense fallback={<div className="h-60" />}><LoadChart points={weeks} /></Suspense><p className="mt-3 text-[14px] leading-relaxed text-muted">{p.loadNote}</p></Section>}
      {tests.length > 0 && (
        <Section title={p.tests}>
          <div className="space-y-7">
            {TEST_IDS.map((id) => ({ id, list: tests.filter((t) => t.testId === id).reverse() })).filter((x) => x.list.length).map(({ id, list }) => {
              const unit = id === 'yoyo1' || id === 'yoyo2' ? a.units.m : a.units.kmh;
              return (
                <div key={id}>
                  <h3 className="flex items-baseline justify-between text-[17px]">{a.tests[id].name}<span className="tabular-nums">{f.num(list.at(-1)!.value)} <span className="text-[14px] font-normal text-muted">{unit}</span></span></h3>
                  {list.length > 1 && <div className="mt-2"><Suspense fallback={<div className="h-44" />}><TestChart tests={list} name={a.tests[id].name} unit={unit} /></Suspense></div>}
                </div>
              );
            })}
          </div>
        </Section>
      )}
      <Section title={p.history}>
        <ul>{history.slice(0, shown).map((x) => <HistoryRow key={x.id} x={x} onRemove={() => setRemoving(x)} />)}</ul>
        {history.length > shown && <Button variant="soft" className="mt-4 w-full" onClick={() => setShown(shown + PAGE)}>{p.more}</Button>}
      </Section>
      <Confirm open={!!removing} onClose={() => setRemoving(null)} title={removing && isTest(removing) ? p.deleteTest : p.deleteLog} text={removing && isTest(removing) ? p.deleteText : p.deleteLogText} confirm={a.plan.delete} danger
        onConfirm={() => { setRemoving(null); if (removing) void (isTest(removing) ? deleteTest(db, removing.id) : deleteLog(db, removing.id)); }} />
    </main>
  );
}

function HistoryRow({ x, onRemove }: { x: AerobicLog | AerobicTest; onRemove: () => void }) {
  const a = useA();
  const f = useFormat();
  const value = useTestValue();
  const dose = useDoseLabel();
  const name = isTest(x) ? a.tests[x.testId].name : x.kind === 'run' ? a.protocols[x.protocolId!].name : x.kind === 'match' ? a.progress.match : a.progress.team;
  const note = isTest(x) ? f.short(x.day) : `${f.short(x.day)}, ${x.dose ? `${dose(x.protocolId!, x.dose)}, ` : `${x.minutes} ${a.units.min}, `}${x.rpe} / 10`;
  return (
    <li className="flex items-center gap-3 border-b border-line py-2.5 last:border-0">
      <span className="min-w-0 flex-1 leading-snug"><b className="block">{name}</b><span className="text-[14px] text-muted tabular-nums">{note}</span>{!isTest(x) && x.decision && <span className="block text-[14px] text-muted">{a.decision.actions[x.decision.action]}</span>}</span>
      <span className="shrink-0 text-right font-semibold tabular-nums">{isTest(x) ? value(x) : a.load(x.load)}</span>
      <IconButton label={`${a.plan.delete}: ${name}, ${f.short(x.day)}`} onClick={onRemove}><Trash2 size={20} className="text-muted" /></IconButton>
    </li>
  );
}

export function Science() {
  const a = useA();
  const s = a.science;
  const [, go] = useLocation();
  return (
    <main className="screen screen-plain">
      <PageHead title={s.title} onBack={() => go('/aerobic')} />
      <p className="mt-2 leading-relaxed text-muted">{s.text}</p>
      {([[s.proven, s.provenList], [s.own, s.ownList]] as const).map(([title, list]) => <Section key={title} title={title}><ul className="list-disc space-y-2 pl-5 leading-relaxed marker:text-violet-ink">{list.map((x) => <li key={x}>{x}</li>)}</ul></Section>)}
      <div className="mt-6"><Note>{s.disclaimer}</Note></div>
      <Section title={s.sources}><SourceList ids={Object.keys(SOURCES) as SourceId[]} /></Section>
    </main>
  );
}
