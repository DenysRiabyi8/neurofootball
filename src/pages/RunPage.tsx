import { useCallback, useRef, useState } from 'react';
import { useLocation } from 'wouter';
import { Results } from '@/components/Results';
import { Runner, type RunMode } from '@/components/stage/Runner';
import { defaultSettings, EXERCISES, isExerciseId } from '@/config/exercises';
import { db } from '@/database/db';
import { Button } from '@/design-system/ui';
import { useT } from '@/hooks/useData';
import type { Run } from '@/engine/run';
import { lastSettings, rememberSettings } from '@/services/launch';
import { sound } from '@/services/sound';
import { buildResult, type Outcome, saveResult, unsavedOutcome } from '@/services/training';
import type { ExerciseId, ExerciseResult, ExerciseSettings, Level } from '@/types';
import { uid } from '@/utils/date';
import { NotFound } from './NotFound';

export function RunPage({ id, mode }: { id: string; mode: string }) {
  if (!isExerciseId(id) || !['training', 'practice', 'demo'].includes(mode)) return <NotFound />;
  return <Session key={`${id}${mode}`} id={id} mode={mode as RunMode} />;
}

/** Short version of the real exercise: same engine, same rules. */
export const demoSettings = (id: ExerciseId): ExerciseSettings => ({
  ...defaultSettings(id), amount: EXERCISES[id].amountKind === 'time' ? 14 : 1, hint: true,
});

function Session({ id, mode }: { id: ExerciseId; mode: RunMode }) {
  const t = useT();
  const [, go] = useLocation();
  const [settings, setSettings] = useState(() => (mode === 'demo' ? demoSettings(id) : lastSettings(id) ?? defaultSettings(id)));
  const [turn, setTurn] = useState(0);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [failed, setFailed] = useState<ExerciseResult | null>(null);
  const saving = useRef(false);
  const exit = useCallback(() => go(`/exercise/${id}`, { replace: true }), [go, id]);

  const save = async (result: ExerciseResult) => {
    if (saving.current) return;
    saving.current = true;
    try {
      setOutcome(await saveResult(db, result));
      setFailed(null);
    } catch {
      setFailed(result);
    } finally {
      saving.current = false;
    }
  };
  const done = (run: Run) => {
    const result = buildResult(run, id, uid());
    if (mode === 'training') void save(result);
    else setOutcome(unsavedOutcome(result));
  };
  const again = (level?: Level) => {
    sound.unlock();
    if (level) {
      const next = { ...settings, level, hint: level <= 2 };
      setSettings(next);
      rememberSettings(id, next);
    }
    setOutcome(null);
    setTurn((x) => x + 1);
  };

  if (failed) {
    return (
      <main className="screen grid min-h-dvh place-items-center text-center">
        <div>
          <h1 className="mb-6 text-[24px] leading-snug" role="alert">{t.results.saveError}</h1>
          <div className="flex justify-center gap-3"><Button variant="outline" onClick={exit}>{t.stage.exit}</Button><Button onClick={() => void save(failed)}>{t.results.retry}</Button></div>
        </div>
      </main>
    );
  }
  if (outcome && mode === 'demo') {
    return (
      <main className="screen grid min-h-dvh place-items-center text-center">
        <div className="w-full max-w-sm">
          <h1 className="mb-2 text-[30px]">{t.exercises[id].name}</h1>
          <p className="mb-7 leading-relaxed text-muted">{t.demo.end}</p>
          <div className="flex gap-3"><Button variant="outline" className="flex-1" onClick={() => again()}>{t.demo.again}</Button><Button className="flex-1" onClick={exit}>{t.demo.toExercise}</Button></div>
        </div>
      </main>
    );
  }
  if (outcome) return <Results outcome={outcome} onAgain={() => again()} onLevel={again} onFinish={() => (mode === 'practice' ? exit() : go('/', { replace: true }))} />;
  return <Runner key={turn} exerciseId={id} settings={settings} mode={mode} onDone={done} onExit={exit} />;
}
