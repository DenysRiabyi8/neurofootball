import { ChevronRight, CircleCheck, Flame, Lightbulb, Play, Target } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { recommendedExercise } from '@/analytics/stats';
import { Network } from '@/components/Network';
import { ResultRow } from '@/components/ResultRow';
import { dailyProgram, programSeconds } from '@/config/programs';
import { Button, Section, Sheet } from '@/design-system/ui';
import { challengeFor } from '@/gamification/challenge';
import { currentStreak } from '@/gamification/streak';
import { playerLevel, totalXp } from '@/gamification/xp';
import { saveProfile, useData, useT } from '@/hooks/useData';
import { sound } from '@/services/sound';
import { dayKey } from '@/utils/date';

export function Home() {
  const t = useT();
  const { profile, isNew, results, reactive, solo, challenges, prefs } = useData();
  const [, go] = useLocation();
  const today = dayKey();
  const level = playerLevel(totalXp([...results, ...reactive, ...solo], challenges));
  const streak = useMemo(() => currentStreak([...results.map((r) => r.finishedAt), ...reactive.map((s) => s.at), ...solo.map((s) => s.at)]), [results, reactive, solo]);
  const daily = dailyProgram(prefs.sessionMinutes);
  const challenge = challenges.find((c) => c.date === today) ?? challengeFor(today);
  const next = recommendedExercise(results);
  const num = new Intl.NumberFormat(prefs.lang === 'uk' ? 'uk-UA' : 'en-GB');
  const cName = challenge.exerciseId ? t.exercises[challenge.exerciseId].name : '';
  const cText = challenge.kind === 'program' || challenge.kind === 'reactive' || challenge.kind === 'solo' ? t.home.challengeText[challenge.kind] : challenge.kind === 'complete' ? t.home.challengeText.complete(cName) : t.home.challengeText.accuracy(cName, challenge.target!);

  return (
    <main className="screen screen-wide">
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[14px] text-muted">NeuroFootball</p>
          <h1 className="truncate text-[28px] leading-tight">{t.home.hello(profile.name)}</h1>
        </div>
        <p className="flex shrink-0 items-center gap-1.5 rounded-full bg-surface px-4 py-2 text-[18px] font-bold tabular-nums" aria-label={t.home.streak(streak)}>
          <Flame size={20} color={streak ? 'var(--amber)' : 'var(--muted)'} strokeWidth={2.2} aria-hidden />{streak}
        </p>
      </header>

      <div className="lg:grid lg:grid-cols-2 lg:items-center lg:gap-10">
        <section className="mt-4 text-center">
          <Network results={results} share={level.share} />
          <p className="mt-2"><b className="text-[24px] tracking-tight">{t.common.level} {level.level}</b> <span className="ml-1 text-muted tabular-nums">{t.home.ofXp(num.format(level.into), num.format(level.need))}</span></p>
          {!results.length && <p className="mx-auto mt-1 max-w-72 text-[14px] leading-snug text-muted">{t.home.network}</p>}
        </section>

        <div>
          <section className="mt-5 rounded-[26px] bg-surface p-5">
            <h2 className="text-[21px]">{t.home.daily}</h2>
            <p className="mt-1.5 mb-4 leading-normal text-muted">
              {daily.items.slice(0, 3).map((i) => t.exercises[i.exerciseId].name).join(', ')}{daily.items.length > 3 && ` +${daily.items.length - 3}`}. {t.common.minutes(Math.round(programSeconds(daily) / 60))}.
            </p>
            <Button className="w-full" onClick={() => { sound.unlock(); go(`/program-run/${daily.id}`); }}><Play size={20} strokeWidth={2.4} />{t.home.startTraining}</Button>
          </section>
        </div>
      </div>

      <div className="lg:grid lg:grid-cols-2 lg:gap-x-10">
        <Section title={t.home.more}>
          <button type="button" onClick={() => go(challenge.exerciseId ? `/exercise/${challenge.exerciseId}` : challenge.kind === 'reactive' || challenge.kind === 'solo' ? `/${challenge.kind}` : '/training')} className="flex min-h-18 w-full items-center gap-4 border-b border-line py-3 text-left">
            {challenge.completedAt ? <CircleCheck size={28} className="shrink-0 text-mint-ink" /> : <Target size={28} className="shrink-0 text-violet-ink" />}
            <span className="flex-1 leading-snug"><span className="block font-semibold">{cText}</span><span className="text-[14px] text-muted">{t.home.challenge}, {challenge.completedAt ? t.home.challengeDone.toLowerCase() : `+${challenge.xp} XP`}</span></span>
            <ChevronRight size={20} className="shrink-0 text-muted" />
          </button>
          <Link href={`/exercise/${next}`} className="flex min-h-18 items-center gap-4 py-3">
            <Lightbulb size={28} className="shrink-0 text-violet-ink" aria-hidden />
            <span className="flex-1 leading-snug"><span className="block font-semibold">{t.exercises[next].name}</span><span className="text-[14px] text-muted">{results.some((r) => r.exerciseId === next) ? t.home.recommendedOld : t.home.recommendedNew}</span></span>
            <ChevronRight size={20} className="shrink-0 text-muted" />
          </Link>
        </Section>
        <Section title={t.home.recent}>
          {results.length ? <ul>{results.slice(0, 3).map((r) => <ResultRow key={r.id} r={r} />)}</ul> : <p className="text-muted">{t.home.recentEmpty}</p>}
        </Section>
      </div>
      <Welcome open={isNew} />
    </main>
  );
}

function Welcome({ open }: { open: boolean }) {
  const t = useT();
  const [name, setName] = useState('');
  return (
    <Sheet open={open} onClose={() => void saveProfile({})} title={t.home.welcomeTitle}>
      <form onSubmit={(e) => { e.preventDefault(); void saveProfile({ name: name.trim() }); }}>
        <p className="mb-4 leading-normal text-muted">{t.home.welcomeText}</p>
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={24} autoComplete="given-name" aria-label={t.profile.name} placeholder={t.profile.name} className="mb-4 min-h-14 w-full rounded-control bg-surface px-4 text-[18px] placeholder:text-muted" />
        <div className="flex gap-3">
          <Button variant="outline" className="flex-1" onClick={() => void saveProfile({})}>{t.home.welcomeSkip}</Button>
          <Button type="submit" className="flex-1" disabled={!name.trim()}>{t.common.save}</Button>
        </div>
      </form>
    </Sheet>
  );
}
