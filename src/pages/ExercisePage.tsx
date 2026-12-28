import { ChevronDown, CirclePlay, Play } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { useLocation } from 'wouter';
import { personalBests } from '@/analytics/stats';
import { Diagram } from '@/components/Diagram';
import { Instructions } from '@/components/Instructions';
import { ColorActions, CommandBuilder, LevelPicker, SettingsForm } from '@/components/SettingsForm';
import { defaultSettings, EXERCISES, isExerciseId } from '@/config/exercises';
import { Button, PageHead } from '@/design-system/ui';
import { useData, useT } from '@/hooks/useData';
import { lastSettings, rememberSettings } from '@/services/launch';
import { sound } from '@/services/sound';
import type { ExerciseId, ExerciseSettings } from '@/types';
import { NotFound } from './NotFound';

export const ExercisePage = ({ id }: { id: string }) => (isExerciseId(id) ? <Detail key={id} id={id} /> : <NotFound />);

function Fold({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group border-b border-line">
      <summary className="flex min-h-15 cursor-pointer list-none items-center justify-between text-[18px] font-semibold tracking-tight [&::-webkit-details-marker]:hidden">
        {title}<ChevronDown size={22} className="text-muted transition-transform duration-300 group-open:rotate-180" />
      </summary>
      <div className="pt-1 pb-6">{children}</div>
    </details>
  );
}

function Detail({ id }: { id: ExerciseId }) {
  const t = useT();
  const { results, prefs } = useData();
  const [, go] = useLocation();
  const e = EXERCISES[id];
  const text = t.exercises[id];
  const [settings, setSettings] = useState<ExerciseSettings>(() => lastSettings(id) ?? defaultSettings(id));
  const update = (s: ExerciseSettings) => {
    setSettings(s);
    rememberSettings(id, s);
  };
  const start = (mode: string) => {
    sound.unlock();
    rememberSettings(id, settings);
    go(`/run/${id}/${mode}`);
  };
  const best = personalBests(results).find((b) => b.exerciseId === id && b.level === settings.level);
  const muted = e.needsSound && (!prefs.sounds || prefs.volume === 0);

  return (
    <main className="screen pb-44!">
      <PageHead title={text.name} onBack={() => go(`/module/${e.module}`)} action={<Button variant="quiet" className="px-3" onClick={() => start('demo')}><CirclePlay size={20} />{t.detail.demo}</Button>} />
      <p className="mt-1.5 mb-4 text-[17px] leading-normal text-muted">{text.short}</p>
      <Diagram placement={e.placement} />
      <ol className="mt-5 list-decimal space-y-2 pl-6 leading-snug marker:font-bold marker:text-violet-ink">{text.steps.map((s) => <li key={s}>{s}</li>)}</ol>

      <h2 className="mt-7 mb-3 text-[21px]">{t.common.level}</h2>
      <LevelPicker id={id} value={settings} onChange={update} />
      {best && <p className="mt-1 text-[15px]"><span className="text-muted">{t.detail.best}:</span> <b className="tabular-nums">{best.accuracy}%{best.rtMedian !== undefined && `, ${t.common.ms(best.rtMedian)}`}</b></p>}
      <div className="mt-4"><SettingsForm id={id} value={settings} onChange={update} /></div>
      {muted && <p className="mt-4 rounded-control bg-amber/15 px-4 py-3 text-amber-ink">{t.detail.soundOff}</p>}

      <div className="mt-6 border-t border-line">
        {id === 'scan-colors' && <Fold title={t.detail.colorActions}><ColorActions /></Fold>}
        {e.usesActions && <Fold title={t.detail.commands}><CommandBuilder /></Fold>}
        <Fold title={t.detail.full}>
          <Instructions id={id} />
          <h3 className="mt-6 mb-1.5 text-[18px]">{t.detail.about}</h3><p className="leading-relaxed text-muted">{text.goal}</p>
          <h3 className="mt-6 mb-1.5 text-[18px]">{t.detail.trains}</h3><p className="leading-relaxed text-muted">{e.abilities.map((a) => t.abilities[a]).join(', ')}</p>
          <h3 className="mt-6 mb-1.5 text-[18px]">{t.detail.need}</h3><p className="leading-relaxed text-muted">{e.equipment.map((x) => t.equipment[x]).join(', ')}</p>
          <p className="mt-6 text-[14px] leading-relaxed text-muted">{t.levelsNote}</p>
        </Fold>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-bg">
        <div className="mx-auto flex max-w-[640px] flex-wrap gap-x-3 px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+12px)] lg:max-w-[760px]">
          <Button variant="outline" className="flex-1" onClick={() => start('practice')}>{t.detail.practice}</Button>
          <Button className="flex-1" onClick={() => start('training')}><Play size={20} strokeWidth={2.4} />{t.common.start}</Button>
          <p className="mt-2 w-full text-center text-[13px] text-muted">{t.detail.practiceNote}</p>
        </div>
      </div>
    </main>
  );
}
