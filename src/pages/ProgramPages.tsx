import { Copy, Pencil, Play, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'wouter';
import { ModuleIcon } from '@/components/ModuleIcon';
import { Runner } from '@/components/stage/Runner';
import { EXERCISES } from '@/config/exercises';
import { programSeconds, PROGRAMS } from '@/config/programs';
import { db } from '@/database/db';
import { Button, Confirm, IconButton, PageHead } from '@/design-system/ui';
import { useCountdown } from '@/hooks/useCountdown';
import { useData, useT } from '@/hooks/useData';
import { useWakeLock } from '@/hooks/useWakeLock';
import { sound } from '@/services/sound';
import { buildResult, finishProgram, type Outcome, saveResult } from '@/services/training';
import type { ProgramItem, TrainingProgram } from '@/types';
import { mmss, uid } from '@/utils/date';
import { NotFound } from './NotFound';

function useProgram(id: string): TrainingProgram | undefined {
  const { programs } = useData();
  return PROGRAMS.find((p) => p.id === id) ?? programs.find((p) => p.id === id);
}

export function useAmountText() {
  const t = useT();
  return (i: ProgramItem) => {
    const amount = EXERCISES[i.exerciseId].amountKind === 'time' ? t.common.duration(i.settings.amount) : t.common.attempts(i.settings.amount);
    return `${t.common.level} ${i.settings.level}, ${i.settings.rounds > 1 ? `${i.settings.rounds} × ` : ''}${amount}`;
  };
}

export function ProgramPage({ id }: { id: string }) {
  const t = useT();
  const amount = useAmountText();
  const [, go] = useLocation();
  const p = useProgram(id);
  const [removing, setRemoving] = useState(false);
  if (!p) return <NotFound text={t.program.gone} />;
  return (
    <main className="screen screen-plain">
      <PageHead
        title={p.name} onBack={() => go('/training')}
        action={p.builtIn
          ? <Button variant="quiet" className="px-3" onClick={() => go(`/builder?from=${p.id}`)}><Copy size={19} />{t.training.duplicate}</Button>
          : <span className="flex"><IconButton label={t.common.edit} onClick={() => go(`/builder/${p.id}`)}><Pencil size={21} /></IconButton><IconButton label={t.common.delete} onClick={() => setRemoving(true)}><Trash2 size={21} /></IconButton></span>}
      />
      <p className="mt-1.5 text-[17px] text-muted">{p.builtIn && `${t.programs[p.id]}. `}{t.builder.about(t.common.exercises(p.items.length), Math.round(programSeconds(p) / 60))}</p>
      <ol className="mt-5">
        {p.items.map((i, k) => (
          <li key={k} className="flex items-center gap-4 border-b border-line py-3.5 last:border-0">
            <ModuleIcon id={EXERCISES[i.exerciseId].module} size={48} />
            <div><p className="font-semibold">{t.exercises[i.exerciseId].name}</p><p className="text-[15px] text-muted">{amount(i)}</p></div>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-[15px] text-muted">{t.training.restBetween}: {t.common.seconds(p.restBetweenSec)}</p>
      <Button className="mt-6 w-full" onClick={() => { sound.unlock(); go(`/program-run/${p.id}`); }}><Play size={20} strokeWidth={2.4} />{t.training.startProgram}</Button>
      <Confirm open={removing} danger title={t.builder.deleteTitle} text={t.builder.deleteText} confirm={t.common.delete} onClose={() => setRemoving(false)}
        onConfirm={() => { setRemoving(false); go('/training'); void db.programs.delete(p.id); }} />
    </main>
  );
}

export function ProgramRun({ id }: { id: string }) {
  const t = useT();
  const live = useProgram(id);
  // The training keeps its own copy: edits in another tab must not change it halfway
  const [program] = useState(live);
  return program?.items.length ? <Playing program={program} /> : <NotFound text={t.program.gone} />;
}

function Playing({ program }: { program: TrainingProgram }) {
  const t = useT();
  const [, go] = useLocation();
  const [sessionId] = useState(uid);
  const [index, setIndex] = useState(0);
  const [resting, setResting] = useState(false);
  const [finished, setFinished] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [outcomes, setOutcomes] = useState<Outcome[]>([]);
  const [error, setError] = useState(false);
  const [bonus, setBonus] = useState(0);
  const item = program.items[index]!;
  const last = index === program.items.length - 1;
  useWakeLock(!finished);

  const next = () => {
    setResting(false);
    setIndex((i) => i + 1);
  };
  const finish = (all: Outcome[]) => {
    setFinished(true);
    // Skipping everything but one exercise is not a finished program
    if (all.length === program.items.length) void finishProgram(db, all.at(-1)!.result).then(setBonus);
  };

  if (finished) return <Summary outcomes={outcomes} error={error} bonus={bonus} name={program.name} onClose={() => go('/', { replace: true })} />;
  if (resting) {
    return (
      <>
        <RestScreen key={index} seconds={program.restBetweenSec} outcome={outcomes.at(-1)} next={program.items[index + 1]!} onEnd={next} onExit={() => setLeaving(true)} running={!leaving} />
        <Confirm open={leaving} title={t.program.exitTitle} text={t.program.exitText} confirm={t.program.leave} cancel={t.program.stay} onClose={() => setLeaving(false)} onConfirm={() => { setLeaving(false); setFinished(true); }} />
      </>
    );
  }
  return (
    <Runner
      key={index} exerciseId={item.exerciseId} settings={item.settings} mode="training" step={{ index, total: program.items.length }}
      onExit={() => (outcomes.length ? setFinished(true) : go(`/program/${program.id}`, { replace: true }))}
      onDone={(run) => {
        void saveResult(db, buildResult(run, item.exerciseId, sessionId), { programId: program.id })
          .then((o) => [...outcomes, o], () => (setError(true), outcomes))
          .then((all) => {
            setOutcomes(all);
            if (last) finish(all);
            else if (program.restBetweenSec > 0) setResting(true);
            else next();
          });
      }}
    />
  );
}

function RestScreen({ seconds, outcome, next, onEnd, onExit, running }: { seconds: number; outcome?: Outcome; next: ProgramItem; onEnd: () => void; onExit: () => void; running: boolean }) {
  const t = useT();
  const amount = useAmountText();
  const left = useCountdown(seconds, onEnd, running);
  const warned = useRef(false);
  useEffect(() => {
    if (left <= 3 && left > 0 && !warned.current) {
      warned.current = true;
      sound.play('approach');
    }
  }, [left]);
  return (
    <main className="stage bg-stage text-white">
      <div className="stage-scroll row-span-3">
        <div className="mx-auto flex min-h-full max-w-sm flex-col justify-center gap-2 px-6 py-6 text-center">
          <h1 className="text-[28px]">{t.program.rest}</h1>
          <p className="text-[104px] leading-none font-bold tracking-tighter tabular-nums">{left}</p>
          {outcome && <p className="text-white/75">{t.exercises[outcome.result.exerciseId].name}: <b className="text-white">{outcome.result.accuracy === null ? t.results.unscored : `${outcome.result.accuracy}%`}</b>, +{outcome.result.xp} XP</p>}
          <div className="my-5 rounded-card bg-white/10 p-5">
            <p className="text-white/75">{t.program.next}</p>
            <p className="text-[22px] leading-tight font-bold tracking-tight">{t.exercises[next.exerciseId].name}</p>
            <p className="mt-1 text-[15px] text-white/75">{amount(next)}</p>
          </div>
          <Button onClick={onEnd}><Play size={20} />{t.program.startNow}</Button>
          <Button variant="outline" className="border-white/30! text-white!" onClick={onExit}>{t.program.leave}</Button>
        </div>
      </div>
    </main>
  );
}

function Summary({ outcomes, error, bonus, name, onClose }: { outcomes: Outcome[]; error: boolean; bonus: number; name: string; onClose: () => void }) {
  const t = useT();
  const xp = outcomes.reduce((s, o) => s + o.result.xp + o.challengeXp, 0) + bonus;
  const time = outcomes.reduce((s, o) => s + o.result.durationMs, 0);
  const scored = outcomes.flatMap((o) => (o.result.accuracy === null ? [] : [o.result.accuracy]));
  const level = outcomes.findLast((o) => o.levelUp)?.levelUp;
  const unlocked = outcomes.flatMap((o) => o.achievements);
  return (
    <main className="screen screen-plain" data-testid="summary">
      <h1 className="mt-6 text-[34px] leading-tight">{t.program.finished}</h1>
      <p className="mt-1 text-[17px] text-muted">{name}</p>
      {error && <p className="mt-4 rounded-control bg-red/12 px-4 py-3 text-red-ink" role="alert">{t.results.saveError}</p>}
      {!outcomes.length ? <p className="mt-6 text-muted">{t.program.nothing}</p> : (
        <>
          <dl className="mt-6 flex flex-wrap gap-x-9 gap-y-4">
            {[[mmss(time), t.results.duration], ...(scored.length ? [[`${Math.round(scored.reduce((a, b) => a + b, 0) / scored.length)}%`, t.program.averageAccuracy]] : []), [`+${xp}`, 'XP']].map(([v, l]) => (
              <div key={l} className="flex flex-col-reverse"><dt className="text-[15px] text-muted">{l}</dt><dd className="text-[34px] leading-tight font-bold tracking-tight tabular-nums">{v}</dd></div>
            ))}
          </dl>
          {level && <p className="mt-5 rounded-2xl bg-linear-[100deg,#7149ff,#3f62f5] px-5 py-3 text-[18px] font-bold text-white">{t.results.levelUpText(level)}</p>}
          {unlocked.length > 0 && <p className="mt-3 rounded-2xl bg-amber/18 px-5 py-3 font-semibold text-amber-ink">{t.results.unlocked}: {unlocked.map((a) => t.achievements[a][0]).join(', ')}</p>}
          <ul className="mt-6">
            {outcomes.map((o) => (
              <li key={o.result.id} className="flex items-center gap-4 border-b border-line py-3 last:border-0">
                <ModuleIcon id={EXERCISES[o.result.exerciseId].module} size={44} />
                <div className="flex-1"><p className="font-semibold">{t.exercises[o.result.exerciseId].name}</p>{o.recommendation && <p className="text-[14px] text-muted">{t.results.advice[o.recommendation.advice](o.recommendation.level)}</p>}</div>
                <b className="tabular-nums">{o.result.accuracy === null ? '–' : `${o.result.accuracy}%`}</b>
              </li>
            ))}
          </ul>
        </>
      )}
      <Button className="mt-8 w-full" onClick={onClose}>{t.common.done}</Button>
    </main>
  );
}
