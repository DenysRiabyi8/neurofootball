import { Play, SlidersHorizontal } from 'lucide-react';
import { useEffect } from 'react';
import { Link, useLocation, useSearch } from 'wouter';
import { BottomBar, Fold, Note, SourceList } from '@/aerobic/ui/parts';
import { useFormat } from '@/aerobic/ui/useAero';
import { Diagram } from '@/components/Diagram';
import { db } from '@/database/db';
import { Button, PageHead, Section, Segmented } from '@/design-system/ui';
import { NotFound } from '@/pages/NotFound';
import { legendOf } from '../core/blocks';
import { EXERCISE_LABEL } from '../core/evidence';
import { defaultReactiveSettings, REACTIVE } from '../core/levels';
import { summariseSelf } from '../core/progression';
import { readyForChaos } from '../core/programs';
import { SOURCES } from '../core/sources';
import type { ReactiveExerciseId, ReactiveExerciseSettings, ReactiveMode } from '../core/types';
import { saveSettings, setLevel } from '../service';
import { LevelPicker, SettingsForm } from '../ui/ItemForm';
import { exerciseSettings, isExercise } from '../ui/launch';
import { LegendView } from '../ui/Legend';
import { useR, useReactive } from '../ui/useReactive';

export const ExercisePage = ({ id }: { id: string }) => (isExercise(id) ? <Page key={id} id={id} /> : <NotFound />);

function Page({ id }: { id: ReactiveExerciseId }) {
  const r = useR();
  const x = r.exercise;
  const e = r.exercises[id];
  const f = useFormat();
  const { profile, ready, rows } = useReactive();
  const [, go] = useLocation();
  const asked = new URLSearchParams(useSearch()).get('mode');
  const s = exerciseSettings(profile, id);
  const { mode } = s;
  const state = profile.levels[mode][id];
  const save = (next: ReactiveExerciseSettings) => saveSettings(db, id, next);
  /** Rounds and rest differ between the modes, so a change of the mode starts from its usual ones. */
  const setMode = (m: ReactiveMode) => void (m !== mode && save({ ...defaultReactiveSettings(m), actions: s.actions, foot: s.foot }));
  useEffect(() => {
    if (asked === 'ball' || asked === 'screen') {
      setMode(asked);
      go(`/reactive/exercise/${id}`, { replace: true });
    }
  });
  const history = rows.filter((row) => row.exercise === id && row.mode === mode).slice(-5).reverse();
  const legend = legendOf({ exercise: id, level: state.level, auto: true, settings: s }, profile.ownActions);
  const { space, distance } = profile.calibration;
  return (
    <main className="screen pb-36!">
      <PageHead title={e.name} onBack={() => go('/reactive')} />
      <p className="mt-2 text-[18px] leading-relaxed">{e.goal}</p>
      <div className="mt-5"><Segmented label={r.programs.mode} value={mode} options={(['screen', 'ball'] as const).map((v) => ({ value: v, label: r.modes[v] }))} onChange={setMode} /></div>
      <p className="mt-2 leading-relaxed text-muted">{r.modeNotes[mode]}</p>
      <div className="mt-3 grid gap-2 empty:hidden">
        {id === 'chaos-football' && !readyForChaos(profile.levels[mode]) && <Note tone="warn">{x.chaos}</Note>}
        {mode === 'ball' && !ready && <Link href="/reactive/calibration" className="block"><Note tone="warn">{r.dashboard.calibrate} <b className="underline">{r.dashboard.settings}</b></Note></Link>}
      </div>

      <Section title={`${x.choose} ${state.level}, ${r.levels[state.level - 1]!.toLowerCase()}`}>
        <LevelPicker label={x.choose} value={state.level} onChange={(level) => void setLevel(db, mode, id, level)} />
        <p className="mt-3 leading-relaxed">{e.levels[state.level - 1]}</p>
        <p className="mt-1 text-[14px] leading-relaxed text-muted">{x.chooseNote}</p>
      </Section>
      <Section title={x.how}>
        <ol className="list-decimal space-y-2 pl-6 leading-relaxed marker:font-bold marker:text-violet-ink">{e[mode].map((step) => <li key={step}>{step}</li>)}</ol>
        <LegendView legend={legend} />
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {([['demo', x.demo, x.demoText], ['practice', x.practice, x.practiceText]] as const).map(([kind, title, note]) => (
            <Link key={kind} href={`/reactive-run/${kind}/${id}`} className="flex items-center gap-4 rounded-[20px] border-[1.5px] border-line p-4"><Play size={24} className="shrink-0 text-violet-ink" aria-hidden /><span className="leading-snug"><span className="block font-semibold">{title}</span><span className="text-[14px] text-muted">{note}</span></span></Link>
          ))}
        </div>
      </Section>

      <div className="mt-7 border-t border-line">
        <Fold title={x.settings}><SettingsForm exercise={id} level={state.level} value={s} onChange={(patch) => void save({ ...s, ...patch })} /><Button variant="quiet" className="mt-2" onClick={() => void save(defaultReactiveSettings(mode))}><SlidersHorizontal size={18} />{x.reset}</Button></Fold>
        <Fold title={x.equipment}>
          <p className="leading-relaxed">{mode === 'ball' ? x.need.ball(space) : x.need.screen}</p>
          {mode === 'ball' && <><h3 className="mt-5 mb-2 text-[17px]">{x.phone}</h3><Diagram placement="front" /><p className="mt-3 leading-relaxed text-muted">{x.phoneText(distance)}</p><h3 className="mt-5 mb-2 text-[17px]">{r.safety.title}</h3><ul className="list-disc space-y-1 pl-5 leading-relaxed marker:text-violet-ink">{r.safety.items.map((i) => <li key={i}>{i}</li>)}</ul></>}
        </Fold>
        <Fold title={x.develops}><p className="leading-relaxed">{e.develops}</p><p className="mt-2 leading-relaxed text-muted">{mode === 'screen' ? e.measured : r.results.notMeasuredBall}</p></Fold>
        <Fold title={x.evidence}><p className="mb-2 font-semibold">{r.labels[EXERCISE_LABEL[id]]}</p><p className="mb-3 leading-relaxed">{r.science.features[id]}</p><SourceList ids={REACTIVE[id].sources} table={SOURCES} /></Fold>
      </div>

      {history.length > 0 && (
        <Section title={x.history}>
          <ul>{history.map((h) => {
            const self = summariseSelf(h.rounds);
            return <li key={`${h.sessionId}${h.at}`}><Link href={`/reactive/session/${h.sessionId}`} className="flex min-h-14 items-center justify-between gap-4 border-b border-line"><span>{f.short(h.day)}<span className="block text-[14px] text-muted">{r.level} {h.level}</span></span><b className="tabular-nums">{h.metrics ? `${Math.round(h.metrics.accuracy)}%` : self ? r.self.shares[Math.round(self.decisions)] : ''}</b></Link></li>;
          })}</ul>
        </Section>
      )}
      <BottomBar><Button className="w-full" onClick={() => go(`/reactive-run/exercise/${id}`)}><Play size={20} />{r.start}</Button></BottomBar>
    </main>
  );
}
