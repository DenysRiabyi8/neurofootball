import { Check } from 'lucide-react';
import { Link, useLocation } from 'wouter';
import { BottomBar, Facts, Fold, Note, SourceList } from '@/aerobic/ui/parts';
import { useFormat } from '@/aerobic/ui/useAero';
import { db } from '@/database/db';
import { Button, PageHead, Section } from '@/design-system/ui';
import { NotFound } from '@/pages/NotFound';
import { EXERCISE_IDS, EXERCISES, type ExerciseId, exerciseFor, isExerciseId, optionsFor, suits } from '../core/exercises';
import { SOURCES } from '../core/sources';
import type { Slot } from '../core/types';
import { setChoice, unblock } from '../service';
import { useS, useStrength } from '../ui/useStrength';
import { Technique } from './Workout';

const ORDER: Slot[] = ['squat', 'hinge', 'thrust', 'single', 'ham', 'add', 'calf', 'push', 'pull', 'trunk', 'iso', 'jumpV', 'jumpH', 'reactive', 'loaded'];

export function Library() {
  const s = useS();
  const x = s.library;
  const { profile, ready } = useStrength();
  const [, go] = useLocation();
  return (
    <main className="screen screen-plain">
      <PageHead title={x.title} onBack={() => go('/strength')} />
      <p className="mt-2 leading-relaxed text-muted">{x.text}</p>
      {ORDER.map((slot) => (
        <Section key={slot} title={s.slots[slot]} className="mt-8">
          <ul>
            {EXERCISE_IDS.filter((id) => EXERCISES[id].slots[0] === slot).map((id) => {
              const fits = ready && suits(id, profile) && !profile.lifts[id]?.blocked;
              return (
                <li key={id} className="border-b border-line last:border-0">
                  <Link href={`/strength/exercise/${id}`} className="flex min-h-14 items-center justify-between gap-4 py-2.5">
                    <span className="leading-snug font-semibold">{s.exercises[id].name}</span>
                    {fits && <span className="flex shrink-0 items-center gap-1 text-[14px] text-mint-ink"><Check size={16} strokeWidth={2.6} aria-hidden />{x.suits}</span>}
                    {profile.lifts[id]?.blocked && <span className="shrink-0 text-[14px] text-amber-ink">{s.decision.actions.pain}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </Section>
      ))}
    </main>
  );
}

export function ExercisePage({ id }: { id: string }) {
  return isExerciseId(id) ? <Exercise id={id} /> : <NotFound />;
}

function Exercise({ id }: { id: ExerciseId }) {
  const s = useS();
  const x = s.library;
  const f = useFormat();
  const { profile, ready } = useStrength();
  const [, go] = useLocation();
  const e = EXERCISES[id];
  const slot = e.slots[0]!;
  const state = profile.lifts[id];
  const fits = suits(id, profile);
  const used = exerciseFor(slot, profile) === id;
  const others = (ready ? optionsFor(slot, profile) : EXERCISE_IDS.filter((y) => EXERCISES[y].slots.includes(slot))).filter((y) => y !== id);
  const rows: Parameters<typeof Facts>[0]['rows'] = [];
  if (state?.max) rows.push([x.max, `${f.num(Math.round(state.max))} ${s.units.kg}`]);
  if (e.grow && state?.amount) rows.push([x.amount, e.grow.unit === 'sec' ? `${state.amount} ${s.run.sec}` : s.reps(state.amount)]);
  return (
    <main className="screen pb-36!">
      <PageHead title={s.exercises[id].name} onBack={() => go('/strength/exercises')} />
      <p className="mt-1 text-muted">{s.slots[slot]}. {s.equipment[e.equipment.at(-1)!]}</p>
      <div className="mt-4 space-y-2 empty:hidden">
        {state?.blocked && <Note tone="warn"><p>{x.blocked}</p><Button variant="outline" className="mt-3 w-full" onClick={() => void unblock(db, id)}>{x.unblock}</Button></Note>}
        {ready && !fits && <Note>{e.equipment.includes(profile.equipment) ? x.notFor.experience : x.notFor.equipment}</Note>}
      </div>
      {rows.length > 0 && <div className="mt-3"><Facts rows={rows} /></div>}
      <Section title={x.how} className="mt-7"><Technique id={id} /></Section>
      {others.length > 0 && <Section title={x.swap} className="mt-8"><ul>{others.map((o) => <li key={o} className="border-b border-line last:border-0"><Link href={`/strength/exercise/${o}`} className="flex min-h-13 items-center leading-snug font-medium">{s.exercises[o].name}</Link></li>)}</ul></Section>}
      <div className="mt-6 border-t border-line"><Fold title={x.sources}><SourceList ids={e.sources} table={SOURCES} /></Fold></div>
      <BottomBar><Button className="w-full" disabled={!ready || !fits || used || state?.blocked} onClick={() => void setChoice(db, slot, id)}>{used ? x.used : x.use}</Button></BottomBar>
    </main>
  );
}
