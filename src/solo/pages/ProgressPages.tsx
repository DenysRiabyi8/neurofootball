import { useLiveQuery } from 'dexie-react-hooks';
import { lazy, Suspense, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { Facts, Fold, Note, SourceList } from '@/aerobic/ui/parts';
import { useFormat } from '@/aerobic/ui/useAero';
import { db } from '@/database/db';
import { Button, PageHead, Section, Segmented } from '@/design-system/ui';
import { NotFound } from '@/pages/NotFound';
import { useR } from '@/reactive/ui/useReactive';
import { mmss } from '@/utils/date';
import { ANSWERS, BASIS, SOURCES } from '../core/sources';
import { bestLevels, inDays, levelShare, shownOf, trend, type TrendKey } from '../core/stats';
import { LEVELS, type Level, SCENARIO_IDS, type ScenarioId } from '../core/types';
import { SessionResult, useShownRows } from '../ui/ResultView';
import { useS, useSolo } from '../ui/useSolo';

const TrendChart = lazy(() => import('@/strength/pages/StrengthCharts').then((m) => ({ default: m.TrendChart })));
const KEYS: TrendKey[] = ['decisions', 'control', 'adaptability', 'confidence'];
const PAGE = 10;

export function ProgressPage() {
  const s = useS();
  const p = s.progress;
  const r = useR();
  const f = useFormat();
  const shownRows = useShownRows();
  const { profile, rows, today } = useSolo();
  const [, go] = useLocation();
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const [shown, setShown] = useState(PAGE);
  if (!rows.length) return <main className="screen screen-plain"><PageHead title={p.title} onBack={() => go('/solo')} /><h2 className="mt-6 text-[21px]">{p.none}</h2><p className="mt-2 mb-6 leading-relaxed text-muted">{p.noneText}</p><Button onClick={() => go('/solo')}>{s.dashboard.scenarios}</Button></main>;
  const recent = inDays(rows, today, days);
  const sessions = [...new Map(rows.map((x) => [x.sessionId, x])).values()].reverse();
  const changes = rows.filter((x) => x.decision.changed).slice(-6).reverse();
  const bests = bestLevels(rows);
  const rounds = recent.flatMap((x) => x.rounds);
  return (
    <main className="screen screen-plain">
      <PageHead title={p.title} onBack={() => go('/solo')} />
      <Section title={p.levels} className="mt-5">
        <ul className="space-y-4">{SCENARIO_IDS.map((id) => {
          const x = profile.levels[id];
          return (
            <li key={id}><Link href={`/solo/scenario/${id}`} className="block">
              <span className="flex items-baseline justify-between gap-4"><span className="font-semibold">{s.scenarios[id].focus}</span><span className="shrink-0 text-[15px] tabular-nums">{r.level} {x.level}, {levelShare(x)}%</span></span>
              <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-track" aria-hidden><span className="block h-full origin-left rounded-full bg-violet" style={{ transform: `scaleX(${levelShare(x) / 100})` }} /></span>
            </Link></li>
          );
        })}</ul>
        <p className="mt-4 text-[14px] leading-relaxed text-muted">{p.levelsNote}</p>
      </Section>
      <Section title={p.shown}>
        <Segmented label={p.shown} value={days} options={([7, 30, 90] as const).map((v) => ({ value: v, label: r.progress.range[v] }))} onChange={setDays} />
        <div className="mt-3"><Facts rows={[[r.progress.trainings, new Set(recent.map((x) => x.sessionId)).size], [s.results.rounds, rounds.length], [s.results.time, mmss(rounds.reduce((n, x) => n + x.ms, 0))], ...shownRows(shownOf(recent))]} /></div>
      </Section>
      <Trends days={days} />
      <Section title={p.changes}>
        {changes.length ? <ul>{changes.map((x) => <li key={`${x.sessionId}${x.scenario}${x.at}`} className="border-b border-line py-3 leading-snug last:border-0"><span className="flex items-baseline justify-between gap-4"><span className="font-semibold">{s.scenarios[x.scenario].name}</span><span className="shrink-0 text-[14px] text-muted">{f.short(x.day)}</span></span><span className="text-[15px] text-muted">{s.decisions[x.decision.action]}: {r.level.toLowerCase()} {x.decision.to.level}, {r.step(x.decision.to.step)}. {x.decision.reasons.map((k) => s.reasons[k]).join(' ')}</span></li>)}</ul> : <p className="text-muted">{p.noChanges}</p>}
      </Section>
      <Section title={p.best}>{bests.length ? <Facts rows={bests.map((b) => [s.scenarios[b.scenario].name, b.level, f.short(b.day)])} /> : <p className="leading-relaxed text-muted">{p.noBest}</p>}</Section>
      <Section title={p.history}>
        <ul>{sessions.slice(0, shown).map((x) => <li key={x.sessionId}><Link href={`/solo/session/${x.sessionId}`} className="flex min-h-16 items-center justify-between gap-4 border-b border-line py-2.5"><span className="leading-snug">{rows.filter((y) => y.sessionId === x.sessionId).map((y) => s.scenarios[y.scenario].name).join(', ')}</span><span className="shrink-0 text-muted">{f.short(x.day)}</span></Link></li>)}</ul>
        {sessions.length > shown && <Button variant="outline" className="mt-4 w-full" onClick={() => setShown(shown + PAGE)}>{p.more}</Button>}
      </Section>
    </main>
  );
}

function Trends({ days }: { days: number }) {
  const s = useS();
  const p = s.progress;
  const r = useR();
  const { rows, profile, today } = useSolo();
  const [id, setId] = useState<ScenarioId>(rows.at(-1)!.scenario);
  const [level, setLevel] = useState<Level | null>(null);
  const [key, setKey] = useState<TrendKey>('decisions');
  const at = level ?? rows.findLast((x) => x.scenario === id)?.level ?? profile.levels[id].level;
  const points = trend(inDays(rows, today, days), id, at, key);
  return (
    <Section title={p.trend}>
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <select aria-label={s.programs.scenarios} value={id} onChange={(e) => { setId(e.target.value as ScenarioId); setLevel(null); }} className="min-h-13 min-w-0 rounded-control bg-surface pr-10 pl-4 font-semibold">{SCENARIO_IDS.map((x) => <option key={x} value={x}>{s.scenarios[x].name}</option>)}</select>
        <select aria-label={r.level} value={at} onChange={(e) => setLevel(Number(e.target.value) as Level)} className="min-h-13 rounded-control bg-surface pr-10 pl-4 font-semibold">{LEVELS.map((x) => <option key={x} value={x}>{r.level} {x}</option>)}</select>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label={p.trend}>{KEYS.map((k) => <button key={k} type="button" role="radio" aria-checked={k === key} onClick={() => setKey(k)} className={`min-h-12 rounded-control font-semibold transition-colors ${k === key ? 'bg-violet text-white' : 'bg-surface'}`}>{p.metrics[k]}</button>)}</div>
      <div className="mt-4 min-h-24">{points.length > 1 ? <Suspense fallback={<div className="h-48" />}><TrendChart points={points} name={`${s.scenarios[id].name}, ${p.metrics[key]}`} unit={p.unit} scale={[1, 2, 3, 4, 5]} /></Suspense> : <p className="leading-relaxed text-muted">{p.needTwo}</p>}</div>
      <p className="mt-2 text-[14px] leading-relaxed text-muted">{p.trendNote}</p>
    </Section>
  );
}

export function SessionPage({ id }: { id: string }) {
  const s = useS();
  const f = useFormat();
  const [, go] = useLocation();
  const session = useLiveQuery(async () => (await db.sfsSessions.get(id)) ?? null, [id]);
  if (session === undefined) return null;
  if (!session) return <NotFound />;
  return <main className="screen screen-plain"><PageHead title={f.day(session.day)} onBack={() => go('/solo/progress')} /><p className="mt-1 text-muted">{s.modes[session.mode][0]}. {session.xp} XP</p><SessionResult session={session} /></main>;
}

export function SciencePage() {
  const s = useS();
  const x = s.sciencePage;
  const r = useR();
  const [, go] = useLocation();
  return (
    <main className="screen screen-plain">
      <PageHead title={x.title} onBack={() => go('/solo')} />
      <p className="mt-2 leading-relaxed">{x.intro}</p>
      <Section title={x.limits}><ul className="list-disc space-y-1.5 pl-5 leading-relaxed marker:text-violet-ink">{s.science.limits.map((y) => <li key={y}>{y}</li>)}</ul></Section>
      <Section title={r.sciencePage.questions}>{s.science.answers.map(([q, answer], i) => <Fold key={q} title={q!}><p className="mb-2 font-semibold">{r.labels[ANSWERS[i]!.label]}</p><p className="mb-3 leading-relaxed">{answer}</p><SourceList ids={ANSWERS[i]!.sources} table={SOURCES} /></Fold>)}</Section>
      <Section title={x.features}>{SCENARIO_IDS.map((id) => <Fold key={id} title={s.scenarios[id].name}><p className="mb-2 font-semibold">{r.labels[BASIS[id].label]}</p><p className="mb-3 leading-relaxed">{s.science.features[id]}</p><SourceList ids={BASIS[id].sources} table={SOURCES} /></Fold>)}</Section>
      <div className="mt-6"><Note>{x.medical}</Note></div>
    </main>
  );
}
