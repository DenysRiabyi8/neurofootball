import { Award, Lock } from 'lucide-react';
import { lazy, Suspense, useMemo, useState } from 'react';
import { Fold } from '@/aerobic/ui/parts';
import { Link, useLocation } from 'wouter';
import { abilityScores, daily, inLastDays, personalBests, reachedLevel } from '@/analytics/stats';
import { ResultRow } from '@/components/ResultRow';
import { EXERCISES, moduleColor } from '@/config/exercises';
import { Button, cx, Ring, Section, Segmented } from '@/design-system/ui';
import { achievementProgress } from '@/gamification/achievements';
import { longestStreak } from '@/gamification/streak';
import { useData, useT } from '@/hooks/useData';
import { EXERCISE_IDS } from '@/types';

const Charts = lazy(() => import('./Charts'));
const PAGE = 10;

export function Progress() {
  const t = useT();
  const p = t.progress;
  const { results, reactive, solo } = useData();
  const [, go] = useLocation();
  const [days, setDays] = useState(7);
  const [shown, setShown] = useState(PAGE);
  const points = useMemo(() => daily(results, days), [results, days]);
  const recent = useMemo(() => inLastDays(results, days), [results, days]);
  const abilities = useMemo(() => abilityScores(results).filter((a) => a.results), [results]);
  const bests = useMemo(() => personalBests(results), [results]);
  const awards = useMemo(() => achievementProgress(results, reactive, solo), [results, reactive, solo]);
  const minutes = recent.reduce((s, r) => s + r.durationMs, 0) / 60_000;

  if (!results.length) {
    return (
      <main className="screen">
        <h1 className="mt-2 text-[36px] leading-tight">{p.title}</h1>
        <div className="mt-6 rounded-card bg-surface p-6">
          <h2 className="text-[22px]">{p.emptyTitle}</h2>
          <p className="mt-1.5 mb-5 leading-normal text-muted">{p.emptyText}</p>
          <Button onClick={() => go('/training')}>{p.emptyAction}</Button>
        </div>
        <Awards awards={awards} />
      </main>
    );
  }
  return (
    <main className="screen">
      <h1 className="mt-2 mb-4 text-[36px] leading-tight">{p.title}</h1>
      <Segmented label={p.title} value={days} options={[7, 30, 90].map((d) => ({ value: d, label: p.range[d]! }))} onChange={setDays} />
      <dl className="mt-6 grid grid-cols-3 gap-3 sm:max-w-md">
        {[[recent.length, p.trainings], [t.common.time(minutes), p.time], [t.common.days(longestStreak([...results.map((r) => r.finishedAt), ...reactive.map((s) => s.at), ...solo.map((s) => s.at)])), p.streak]].map(([v, l]) => (
          <div key={l} className="flex flex-col-reverse justify-end"><dt className="text-[13px] leading-snug text-muted">{l}</dt><dd className="text-[24px] leading-tight font-bold tracking-tight tabular-nums">{v}</dd></div>
        ))}
      </dl>
      <div className="mt-8 min-h-[600px]"><Suspense fallback={<p className="text-muted">{t.common.loading}</p>}><Charts points={points} /></Suspense></div>

      <Section title={p.profile}>
        {abilities.length ? (
          <ul className="space-y-3.5">
            {abilities.map((a) => (
              <li key={a.ability}>
                <div className="mb-1.5 flex justify-between gap-4 text-[15px]"><span>{t.abilities[a.ability]}</span><b className="tabular-nums">{a.score}</b></div>
                <div className="h-2 overflow-hidden rounded-full bg-track" aria-hidden><div className="h-full rounded-full bg-violet" style={{ width: `${a.score}%` }} /></div>
              </li>
            ))}
          </ul>
        ) : <p className="text-muted">{p.needScore}</p>}
        <p className="mt-4 text-[14px] leading-relaxed text-muted">{p.profileNote}</p>
      </Section>

      <div className="mt-7 border-t border-line"><Fold title={p.byExercise}>
        <ul>
          {EXERCISE_IDS.map((id) => {
            const { tried, level } = reachedLevel(results, id);
            return (
              <li key={id} className="border-b border-line last:border-0">
                <Link href={`/exercise/${id}`} className="flex items-center gap-4 py-3">
                  <Ring value={level / 5} size={44} stroke={4} color={moduleColor(EXERCISES[id].module)} label={level ? p.reached(level) : tried ? p.inProgress : p.notTried}><span className="text-[14px] font-bold tabular-nums">{level || '–'}</span></Ring>
                  <span><span className="block font-semibold">{t.exercises[id].name}</span><span className="text-[14px] text-muted">{level ? p.reached(level) : tried ? p.inProgress : p.notTried}</span></span>
                </Link>
              </li>
            );
          })}
        </ul>
      </Fold></div>

      <Section title={p.bests}>
        {bests.length ? (
          <ul>
            {bests.map((b) => (
              <li key={`${b.exerciseId}${b.level}`} className="flex items-center justify-between gap-4 border-b border-line py-3 last:border-0">
                <span><span className="block font-semibold">{t.exercises[b.exerciseId].name}</span><span className="text-[14px] text-muted">{t.common.level} {b.level}</span></span>
                <span className="text-right"><b className="text-[18px] tabular-nums">{b.accuracy}%</b>{b.rtMedian !== undefined && <span className="block text-[13px] text-muted tabular-nums">{t.common.ms(b.rtMedian)}</span>}</span>
              </li>
            ))}
          </ul>
        ) : <p className="text-muted">{p.firstBest}</p>}
      </Section>
      <Awards awards={awards} />
      <Section title={p.history}>
        <ul>{results.slice(0, shown).map((r) => <ResultRow key={r.id} r={r} />)}</ul>
        {results.length > shown && <Button variant="outline" className="mt-4 w-full" onClick={() => setShown(shown + PAGE * 2)}>{p.more}</Button>}
      </Section>
    </main>
  );
}

const NEAREST = 3;
/** Earned ones and the nearest to earn. The rest waits under one line. */
function Awards({ awards }: { awards: ReturnType<typeof achievementProgress> }) {
  const t = useT();
  const { achievements } = useData();
  const got = new Set(achievements.map((a) => a.id));
  const left = awards.filter((a) => !got.has(a.id)).sort((a, b) => b.have / b.need - a.have / a.need);
  const list = (items: typeof awards) => (
    <ul className="grid gap-x-8 sm:grid-cols-2">
      {items.map((a) => {
        const done = got.has(a.id);
        const [name, text] = t.achievements[a.id];
        return (
          <li key={a.id} className="flex items-center gap-4 border-b border-line py-3">
            <span className={cx('grid size-11 shrink-0 place-items-center rounded-2xl', done ? 'bg-amber/18 text-amber-ink' : 'bg-surface text-muted')}>{done ? <Award size={22} /> : <Lock size={18} />}</span>
            <span className="flex-1 leading-snug"><span className="block font-semibold">{name}</span><span className="text-[14px] text-muted">{text}</span></span>
            {!done && a.need > 1 && <span className="text-[14px] text-muted tabular-nums">{a.have}/{a.need}</span>}
            {done && <span className="sr-only">{t.home.challengeDone}</span>}
          </li>
        );
      })}
    </ul>
  );
  return (
    <Section title={t.progress.achievements}>
      {list([...awards.filter((a) => got.has(a.id)), ...left.slice(0, NEAREST)])}
      {left.length > NEAREST && <Fold title={t.progress.allAwards(left.length - NEAREST)}>{list(left.slice(NEAREST))}</Fold>}
    </Section>
  );
}
