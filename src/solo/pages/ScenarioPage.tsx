import { Play, SlidersHorizontal } from 'lucide-react';
import { Link, useLocation } from 'wouter';
import { BottomBar, Fold, Note, SourceList } from '@/aerobic/ui/parts';
import { useFormat } from '@/aerobic/ui/useAero';
import { Diagram } from '@/components/Diagram';
import { db } from '@/database/db';
import { Button, PageHead, Section } from '@/design-system/ui';
import { NotFound } from '@/pages/NotFound';
import { LevelPicker } from '@/reactive/ui/ItemForm';
import { useR } from '@/reactive/ui/useReactive';
import { resolveRules } from '../core/levels';
import { sideOf } from '../core/positions';
import { summarise } from '../core/progression';
import { BASIS, SOURCES } from '../core/sources';
import type { ScenarioId } from '../core/types';
import { saveSettings, setLevel } from '../service';
import { SettingsForm } from '../ui/ItemForm';
import { SignLegend } from '../ui/Legend';
import { isScenario, scenarioSettings } from '../ui/launch';
import { SpaceScheme } from '../ui/SpaceScheme';
import { useS, useSolo } from '../ui/useSolo';

export const ScenarioPage = ({ id }: { id: string }) => (isScenario(id) ? <Page key={id} id={id} /> : <NotFound />);

const List = ({ items }: { items: string[] }) => <ul className="list-disc space-y-1.5 pl-5 leading-relaxed marker:text-violet-ink">{items.map((i) => <li key={i}>{i}</li>)}</ul>;

function Page({ id }: { id: ScenarioId }) {
  const s = useS();
  const x = s.scenario;
  const e = s.scenarios[id];
  const r = useR();
  const f = useFormat();
  const { profile, ready, rows } = useSolo();
  const [, go] = useLocation();
  const settings = scenarioSettings(profile, id);
  const state = profile.levels[id];
  const history = rows.filter((row) => row.scenario === id).slice(-5).reverse();
  return (
    <main className="screen pb-36!">
      <PageHead title={e.name} onBack={() => go('/solo')} />
      <p className="mt-2 text-[18px] leading-relaxed">{e.goal}</p>
      {!ready && <Link href="/solo/calibration" className="mt-4 block"><Note tone="warn">{s.dashboard.calibrate} <b className="underline">{s.dashboard.calibration}</b></Note></Link>}

      <Section title={`${r.level} ${state.level}, ${r.levels[state.level - 1]!.toLowerCase()}`}>
        <LevelPicker label={r.level} value={state.level} onChange={(level) => void setLevel(db, id, level)} />
        <p className="mt-3 leading-relaxed">{e.levels[state.level - 1]}</p>
        <p className="mt-1 text-[14px] leading-relaxed text-muted">{x.step(state.step)}. {state.ease.length > 0 && `${x.ease}: ${state.ease.map((p) => s.params[p]).join(', ')}. `}{x.levelNote}</p>
      </Section>
      <Section title={x.how}>
        <ol className="list-decimal space-y-2 pl-6 leading-relaxed marker:font-bold marker:text-violet-ink">{e.how.map((step) => <li key={step}>{step}</li>)}</ol>
        <h3 className="mt-6 mb-3 text-[18px]">{x.signs}</h3>
        <SignLegend rules={resolveRules(id, state, settings)} />
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {([['demo', x.demo, x.demoText], ['practice', x.practice, x.practiceText]] as const).map(([kind, title, note]) => (
            <Link key={kind} href={`/solo-run/${kind}/${id}`} className="flex items-center gap-4 rounded-[20px] border-[1.5px] border-line p-4"><Play size={24} className="shrink-0 text-violet-ink" aria-hidden /><span className="leading-snug"><span className="block font-semibold">{title}</span><span className="text-[14px] text-muted">{note}</span></span></Link>
          ))}
        </div>
      </Section>
      <Section title={x.example}>
        <p className="leading-relaxed">{e.example}</p>
        <h3 className="mt-5 mb-2 text-[18px]">{x.decisions}</h3><List items={e.decisions} />
        <h3 className="mt-5 mb-2 text-[18px]">{x.mistakes}</h3><List items={e.mistakes} />
        {id === 'protect-progress' && <div className="mt-4"><Note>{x.shielding}</Note></div>}
        {id === 'transition-play' && <div className="mt-4"><Note>{x.switching}</Note></div>}
      </Section>

      <div className="mt-7 border-t border-line">
        <Fold title={x.settings}><SettingsForm value={settings} onChange={(patch) => void saveSettings(db, id, { ...settings, ...patch })} /><Button variant="quiet" className="mt-2" onClick={() => void saveSettings(db, id, null)}><SlidersHorizontal size={18} />{x.reset}</Button></Fold>
        <Fold title={x.use}><p className="leading-relaxed">{e.use}</p><p className="mt-2 leading-relaxed text-muted">{s.results.notMeasured}</p></Fold>
        <Fold title={x.space}>
          <SpaceScheme space={profile.space} />
          <p className="mt-4 leading-relaxed">{x.spaceText(sideOf(profile.space), profile.space.distance)}</p>
          <div className="mt-4"><Diagram placement="front" /></div>
          <h3 className="mt-5 mb-2 text-[17px]">{r.safety.title}</h3><List items={r.safety.items} />
        </Fold>
        <Fold title={x.evidence}><p className="mb-2 font-semibold">{r.labels[BASIS[id].label]}</p><p className="mb-3 leading-relaxed">{s.science.features[id]}</p><SourceList ids={BASIS[id].sources} table={SOURCES} /></Fold>
      </div>

      {history.length > 0 && (
        <Section title={x.history}>
          <ul>{history.map((h) => {
            const { decisions } = summarise(h.rounds);
            return <li key={`${h.sessionId}${h.at}`}><Link href={`/solo/session/${h.sessionId}`} className="flex min-h-14 items-center justify-between gap-4 border-b border-line"><span>{f.short(h.day)}<span className="block text-[14px] text-muted">{r.level} {h.level}</span></span><b>{decisions === null ? '' : r.self.shares[Math.round(decisions)]}</b></Link></li>;
          })}</ul>
        </Section>
      )}
      <BottomBar><Button className="w-full" onClick={() => go(`/solo-run/scenario/${id}`)}><Play size={20} />{r.start}</Button></BottomBar>
    </main>
  );
}
