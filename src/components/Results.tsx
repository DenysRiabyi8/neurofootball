import { Award, CircleCheck, Trophy } from 'lucide-react';
import { motion } from 'motion/react';
import type { ReactNode } from 'react';
import { EXERCISES } from '@/config/exercises';
import { Button, Ring, Section } from '@/design-system/ui';
import { useT } from '@/hooks/useData';
import type { Outcome } from '@/services/training';
import type { Level } from '@/types';
import { mmss } from '@/utils/date';

const Row = ({ label, value }: { label: string; value: ReactNode }) => (
  <div className="flex items-baseline justify-between gap-4 border-b border-line py-2.5 last:border-0">
    <dt className="text-muted">{label}</dt>
    <dd className="font-semibold tabular-nums">{value}</dd>
  </div>
);

export function Results({ outcome, onAgain, onFinish, onLevel }: { outcome: Outcome; onAgain: () => void; onFinish: () => void; onLevel?: (level: Level) => void }) {
  const t = useT();
  const r = t.results;
  const { result: x, saved, recommendation: rec } = outcome;
  const e = EXERCISES[x.exerciseId];
  const touch = x.settings.mode === 'touch';
  const inhibition = x.exerciseId === 'go-no-go' && touch;
  const reaction = e.measuresReaction && touch;
  // Partly found targets count towards accuracy, so the rows say what exactly they count
  const tracking = x.trackingSpeed !== undefined;
  const attempts = e.amountKind === 'attempts';
  const diff = outcome.previousAccuracy === null || x.accuracy === null ? null : x.accuracy - outcome.previousAccuracy;

  const scoreRows = x.accuracy !== null && (
    <>
      <Row label={tracking ? r.fullyCorrect : r.correct} value={x.correct} />
      {!(x.source === 'self') && !inhibition && <Row label={tracking ? r.withErrors : r.errors} value={x.errors} />}
      {inhibition ? <><Row label={r.commissions} value={x.commissions} /><Row label={r.omissions} value={x.omissions} /></> : (x.missed > 0 || !attempts) && <Row label={r.missed} value={x.missed} />}
    </>
  );

  return (
    <main className="screen screen-plain" data-testid="results">
      <div className="flex justify-center pt-4">
        <Ring value={(x.accuracy ?? 0) / 100} size={196} stroke={13} color="var(--violet)" label={x.accuracy === null ? r.unscored : `${x.accuracy}% ${r.accuracy}`}>
          {x.accuracy === null
            ? <span className="block max-w-32 text-[22px] leading-tight font-bold">{r.unscored}</span>
            : <span className="block text-center"><b className="block text-[54px] leading-none tracking-tighter tabular-nums">{x.accuracy}%</b><span className="text-[15px] text-muted">{r.accuracy}</span></span>}
        </Ring>
      </div>
      <h1 className="mt-4 text-center text-[25px] leading-tight">{t.exercises[x.exerciseId].name}, {t.common.level.toLowerCase()} {x.level}</h1>
      {!saved && <p className="mt-2 text-center text-muted">{r.practiceDone}. {r.practiceNote}</p>}

      <div className="mt-4 flex flex-col items-center gap-2" role="status">
        {outcome.levelUp && <Reward icon={<Award size={20} />} delay={0.2} strong>{r.levelUpText(outcome.levelUp)}</Reward>}
        {outcome.newBest && <Reward icon={<Trophy size={18} />} delay={0.35}>{r.newBest}</Reward>}
        {outcome.achievements.map((a, i) => <Reward key={a} icon={<Award size={18} />} delay={0.5 + i * 0.1}>{r.unlocked}: {t.achievements[a][0]}</Reward>)}
        {outcome.challengeXp > 0 && <Reward icon={<CircleCheck size={18} />} delay={0.65}>{r.challenge(outcome.challengeXp)}</Reward>}
      </div>

      <Section title={r.measured} className="mt-7">
        <dl>
          <Row label={attempts ? r.tasks : r.signals} value={attempts ? x.correct + x.errors + x.missed : x.tasks} />
          <Row label={r.duration} value={mmss(x.durationMs)} />
          {x.source === 'measured' && scoreRows}
          {reaction && x.rtMedian !== undefined && (
            <>
              <Row label={r.rtMedian} value={t.common.ms(x.rtMedian)} />
              <Row label={r.rtMean} value={t.common.ms(x.rtMean!)} />
              <Row label={r.rtBest} value={t.common.ms(x.rtBest!)} />
            </>
          )}
          {(x.exerciseId === 'reaction-touch' || inhibition) && <Row label={r.falseTaps} value={x.falseTaps} />}
          {x.trackingSpeed !== undefined && <Row label={r.speed} value={`×${x.trackingSpeed.toFixed(2)}`} />}
        </dl>
        {reaction && x.rtMedian !== undefined && <p className="mt-3 text-[14px] leading-relaxed text-muted">{r.rtNote}</p>}
      </Section>
      {x.source === 'self' && <Section title={r.self} className="mt-7"><dl>{scoreRows}</dl></Section>}
      {!touch && <Section title={r.notMeasured} className="mt-7"><p className="leading-relaxed text-muted">{r.notMeasuredText}</p></Section>}

      {saved && x.accuracy !== null && (
        <Section title={r.comparison} className="mt-7">
          {diff === null ? <p className="text-muted">{r.first(x.level)}</p> : (
            <dl><Row label={r.previous(x.level)} value={<span className={diff > 0 ? 'text-mint-ink' : diff < 0 ? 'text-red-ink' : ''}>{diff > 0 ? `+${diff}%` : diff < 0 ? `−${-diff}%` : r.same}</span>} /></dl>
          )}
          {rec && (
            <div className="mt-4 rounded-[20px] bg-surface p-4">
              <p className="text-[18px] font-bold">{r.advice[rec.advice](rec.level)}</p>
              <p className="mt-1 text-[15px] text-muted">{rec.advice === 'keep' ? (rec.roundsNeeded ? r.adviceText.keep(rec.roundsNeeded) : r.adviceText.keepTop) : r.adviceText[rec.advice]}</p>
              {onLevel && rec.level !== x.level && <Button variant="outline" className="mt-3 w-full" onClick={() => onLevel(rec.level)}>{r.advice[rec.advice](rec.level)}</Button>}
            </div>
          )}
        </Section>
      )}

      <div className="mt-8 flex gap-3">
        <Button variant="outline" className="flex-1" onClick={onAgain}>{r.again}</Button>
        <Button className="flex-1" onClick={onFinish}>{saved ? r.finish(x.xp) : t.common.done}</Button>
      </div>
    </main>
  );
}

function Reward({ icon, children, delay, strong }: { icon: ReactNode; children: ReactNode; delay: number; strong?: boolean }) {
  return (
    <motion.p
      initial={{ opacity: 0, transform: 'scale(.92)' }} animate={{ opacity: 1, transform: 'scale(1)' }} transition={{ delay, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
      className={strong ? 'flex items-center gap-2 rounded-2xl bg-linear-[100deg,#7149ff,#3f62f5] px-5 py-3 text-[18px] font-bold text-white' : 'flex items-center gap-2 rounded-2xl bg-amber/18 px-4 py-2 text-[15px] font-semibold text-amber-ink'}
    >
      {icon}{children}
    </motion.p>
  );
}
