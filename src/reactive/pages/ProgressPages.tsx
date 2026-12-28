import { lazy, Suspense, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { Facts, Fold, Note, SourceList } from '@/aerobic/ui/parts';
import { useFormat } from '@/aerobic/ui/useAero';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/database/db';
import { Button, cx, PageHead, Ring, Section, Segmented } from '@/design-system/ui';
import { NotFound } from '@/pages/NotFound';
import { mmss } from '@/utils/date';
import { ANSWERS, EXERCISE_LABEL } from '../core/evidence';
import { REACTIVE } from '../core/levels';
import { SOURCES, type SourceId } from '../core/sources';
import { abilityProfile, inDays, levelShare, personalBests, trend, type TrendKey } from '../core/stats';
import { LEVELS, type Level, REACTIVE_IDS, type ReactiveExerciseId, type ReactiveMode } from '../core/types';
import { SessionResult } from '../ui/ResultView';
import { useR, useReactive } from '../ui/useReactive';
import { useMode } from './Dashboard';

const TrendChart = lazy(() => import('@/strength/pages/StrengthCharts').then((m) => ({ default: m.TrendChart })));
const KEYS: Record<ReactiveMode, TrendKey[]> = { screen: ['accuracy', 'rt', 'errors'], ball: ['decisions', 'technique', 'losses'] };
const PAGE = 10;

export function ProgressPage() {
  const r = useR();
  const p = r.progress;
  const f = useFormat();
  const { profile, rows, tests, today } = useReactive();
  const [, go] = useLocation();
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const [mode, setMode] = useMode();
  const [shown, setShown] = useState(PAGE);
  const recent = inDays(rows, today, days).filter((x) => x.mode === mode);
  const sessions = [...new Map(rows.map((x) => [x.sessionId, x])).values()].reverse();
  const changes = rows.filter((x) => x.mode === mode && x.decision.changed).slice(-6).reverse();
  const bests = personalBests(rows);
  const ms = recent.reduce((n, x) => n + x.rounds.reduce((k, y) => k + y.ms, 0), 0);
  if (!rows.length && !tests.length) {
    return <main className="screen screen-plain"><PageHead title={p.title} onBack={() => go('/reactive')} /><h2 className="mt-6 text-[21px]">{p.none}</h2><p className="mt-2 mb-6 leading-relaxed text-muted">{p.noneText}</p><Button onClick={() => go('/reactive')}>{r.dashboard.exercises}</Button></main>;
  }
  return (
    <main className="screen screen-plain">
      <PageHead title={p.title} onBack={() => go('/reactive')} />
      <div className="mt-4 grid gap-2">
        <Segmented label={r.programs.mode} value={mode} options={(['screen', 'ball'] as const).map((v) => ({ value: v, label: r.modes[v] }))} onChange={setMode} />
        <Segmented label={p.trend} value={days} options={([7, 30, 90] as const).map((v) => ({ value: v, label: p.range[v] }))} onChange={setDays} />
      </div>
      <div className="mt-4"><Facts rows={[[p.trainings, new Set(recent.map((x) => x.sessionId)).size], [p.time, mmss(ms)], [p.tasks, recent.reduce((n, x) => n + x.rounds.reduce((k, y) => k + y.counts.tasks, 0), 0)]]} /></div>

      <Trends key={mode} mode={mode} days={days} />

      <Section title={p.levels}>
        <ul className="grid gap-x-6 sm:grid-cols-2">{REACTIVE_IDS.map((id) => {
          const s = profile.levels[mode][id];
          return <li key={id}><Link href={`/reactive/exercise/${id}?mode=${mode}`} className="flex min-h-16 items-center justify-between gap-4 border-b border-line"><span className="leading-snug">{r.exercises[id].name}<span className="block text-[14px] text-muted">{r.levels[s.level - 1]}, {r.step(s.step)}</span></span><Ring value={levelShare(s) / 100} size={44} stroke={4} color="var(--violet)" label={`${r.level} ${s.level}`}><b className="tabular-nums">{s.level}</b></Ring></Link></li>;
        })}</ul>
      </Section>
      <Section title={p.profile}>
        <ul className="space-y-3">{abilityProfile(profile, rows, mode).map(({ ability, share }) => (
          <li key={ability}><span className="flex items-baseline justify-between gap-4"><span>{r.abilities[ability]}</span><span className={cx('text-[15px] tabular-nums', share === null ? 'text-muted' : 'font-semibold')}>{share === null ? p.noData : `${share}%`}</span></span><span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-track" aria-hidden><span className="block h-full origin-left rounded-full bg-violet" style={{ transform: `scaleX(${(share ?? 0) / 100})` }} /></span></li>
        ))}</ul>
        <p className="mt-3 text-[14px] leading-relaxed text-muted">{p.profileNote}</p>
      </Section>
      <Section title={p.changes}>
        {changes.length ? <ul>{changes.map((x) => <li key={`${x.sessionId}${x.exercise}${x.at}`} className="border-b border-line py-3 leading-snug last:border-0"><span className="flex items-baseline justify-between gap-4"><span className="font-semibold">{r.exercises[x.exercise].name}</span><span className="shrink-0 text-[14px] text-muted">{f.short(x.day)}</span></span><span className="text-[15px] text-muted">{r.decisions[x.decision.action]}: {r.level.toLowerCase()} {x.decision.to.level}, {r.step(x.decision.to.step)}. {x.decision.reasons.map((k) => r.reasons[k]).join(' ')}</span></li>)}</ul> : <p className="text-muted">{p.noChanges}</p>}
      </Section>
      <Section title={p.bests}>
        {bests.length ? <Facts rows={bests.map((b) => [`${r.exercises[b.exercise].name}, ${r.level.toLowerCase()} ${b.level}`, `${Math.round(b.accuracy)}%`, `${b.rtMedian === null ? '' : `${f.num(b.rtMedian)} ${r.ms}, `}${f.short(b.day)}`])} /> : <p className="leading-relaxed text-muted">{r.dashboard.noBests}</p>}
        <p className="mt-2 text-[14px] leading-relaxed text-muted">{p.bestsNote}</p>
      </Section>
      {tests.length > 0 && <Section title={p.retests}><ul>{tests.slice(0, 5).map((t) => <li key={t.id}><Link href={`/reactive/test/${t.id}`} className="flex min-h-14 items-center justify-between gap-4 border-b border-line"><span>{t.part === 'screen' ? r.test.screen : r.test.ball}</span><span className="text-muted">{f.short(t.day)}</span></Link></li>)}</ul></Section>}
      {sessions.length > 0 && (
        <Section title={p.history}>
          <ul>{sessions.slice(0, shown).map((s) => {
            const items = rows.filter((x) => x.sessionId === s.sessionId);
            return <li key={s.sessionId}><Link href={`/reactive/session/${s.sessionId}`} className="flex min-h-16 items-center justify-between gap-4 border-b border-line py-2.5"><span className="leading-snug">{items.map((x) => r.exercises[x.exercise].name).join(', ')}<span className="block text-[14px] text-muted">{r.modes[s.mode]}</span></span><span className="shrink-0 text-muted">{f.short(s.day)}</span></Link></li>;
          })}</ul>
          {sessions.length > shown && <Button variant="outline" className="mt-4 w-full" onClick={() => setShown(shown + PAGE)}>{p.more}</Button>}
        </Section>
      )}
    </main>
  );
}

function Trends({ mode, days }: { mode: ReactiveMode; days: number }) {
  const r = useR();
  const p = r.progress;
  const { rows, profile, today } = useReactive();
  const own = rows.filter((x) => x.mode === mode);
  const last = own.at(-1);
  const [id, setId] = useState<ReactiveExerciseId>(last?.exercise ?? 'dynamic-space');
  const [level, setLevel] = useState<Level | null>(null);
  const [key, setKey] = useState<TrendKey>(KEYS[mode][0]!);
  const at = level ?? own.findLast((x) => x.exercise === id)?.level ?? profile.levels[mode][id].level;
  const points = trend(inDays(own, today, days), id, at, key);
  return (
    <Section title={p.trend}>
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <select aria-label={r.results.exercise} value={id} onChange={(e) => { setId(e.target.value as ReactiveExerciseId); setLevel(null); }} className="min-h-13 min-w-0 rounded-control bg-surface pr-10 pl-4 font-semibold">{REACTIVE_IDS.map((x) => <option key={x} value={x}>{r.exercises[x].name}</option>)}</select>
        <select aria-label={r.level} value={at} onChange={(e) => setLevel(Number(e.target.value) as Level)} className="min-h-13 rounded-control bg-surface pr-10 pl-4 font-semibold">{LEVELS.map((x) => <option key={x} value={x}>{r.level} {x}</option>)}</select>
      </div>
      <div className="mt-2"><Segmented label={p.trend} value={key} options={KEYS[mode].map((k) => ({ value: k, label: p.metrics[k] }))} onChange={setKey} /></div>
      <div className="mt-4 min-h-24">{points.length > 1 ? <Suspense fallback={<div className="h-48" />}><TrendChart points={points} name={`${r.exercises[id].name}, ${p.metrics[key]}`} unit={p.units[key]} /></Suspense> : <p className="leading-relaxed text-muted">{p.needTwo}</p>}</div>
      <p className="mt-2 text-[14px] leading-relaxed text-muted">{p.trendNote}</p>
    </Section>
  );
}

export function SessionPage({ id }: { id: string }) {
  const r = useR();
  const f = useFormat();
  const [, go] = useLocation();
  const session = useLiveQuery(async () => (await db.rfiSessions.get(id)) ?? null, [id]);
  if (session === undefined) return null;
  if (!session) return <NotFound />;
  return <main className="screen screen-plain"><PageHead title={f.day(session.day)} onBack={() => go('/reactive/progress')} /><p className="mt-1 text-muted">{r.modes[session.mode]}. {session.xp} XP</p><SessionResult session={session} /></main>;
}

export function SciencePage() {
  const r = useR();
  const s = r.sciencePage;
  const [, go] = useLocation();
  return (
    <main className="screen screen-plain">
      <PageHead title={s.title} onBack={() => go('/reactive')} />
      <p className="mt-2 leading-relaxed">{s.intro}</p>
      <Section title={s.questions}>{r.science.answers.map(([q, answer], i) => <Fold key={q} title={q!}><p className="mb-2 font-semibold">{r.labels[ANSWERS[i]!.label]}</p><p className="mb-3 leading-relaxed">{answer}</p><SourceList ids={ANSWERS[i]!.sources} table={SOURCES} /></Fold>)}</Section>
      <Section title={s.features}>{REACTIVE_IDS.map((id) => <Fold key={id} title={r.exercises[id].name}><p className="mb-2 font-semibold">{r.labels[EXERCISE_LABEL[id]]}</p><p className="mb-3 leading-relaxed">{r.science.features[id]}</p><SourceList ids={REACTIVE[id].sources as SourceId[]} table={SOURCES} /></Fold>)}</Section>
      <Section title={s.limits}><ul className="list-disc space-y-1.5 pl-5 leading-relaxed marker:text-violet-ink">{r.science.limits.map((x) => <li key={x}>{x}</li>)}</ul></Section>
      <div className="mt-6"><Note>{s.medical}</Note></div>
    </main>
  );
}
