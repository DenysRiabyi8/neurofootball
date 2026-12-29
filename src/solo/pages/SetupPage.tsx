import { Timer } from 'lucide-react';
import { useState } from 'react';
import { useLocation } from 'wouter';
import { BottomBar, Note } from '@/aerobic/ui/parts';
import { useFormat } from '@/aerobic/ui/useAero';
import { db } from '@/database/db';
import { Button, cx, PageHead, Section, Segmented, Stepper, Toggle } from '@/design-system/ui';
import { range } from '@/reactive/ui/ItemForm';
import { useR } from '@/reactive/ui/useReactive';
import { moveFor, sideOf } from '../core/positions';
import { type AdaptRules, type Experience, type SpaceId, SPACES, type TrainingSpaceProfile } from '../core/types';
import { saveSoloProfile } from '../service';
import { PositionSelect } from '../ui/ItemForm';
import { SpaceScheme } from '../ui/SpaceScheme';
import { useS, useSolo } from '../ui/useSolo';

/** A stopwatch for five actions, because nobody knows the time of one. */
const REPEATS = 5;
const MOVE = [1000, 4000] as const;

export function SetupPage() {
  const s = useS();
  const x = s.setup;
  const r = useR();
  const f = useFormat();
  const { profile } = useSolo();
  const [, go] = useLocation();
  const [c, setC] = useState<TrainingSpaceProfile>(profile.space);
  const [position, setPosition] = useState(profile.position);
  const [experience, setExperience] = useState<Experience>(profile.experience);
  const [season, setSeason] = useState(profile.season);
  const [rules, setRules] = useState<AdaptRules>(profile.rules);
  const [cues, setCues] = useState(profile.cues);
  const [from, setFrom] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const set = (patch: Partial<TrainingSpaceProfile>) => setC((y) => ({ ...y, ...patch }));
  const sized = (patch: Pick<TrainingSpaceProfile, 'space' | 'metres'>) => set({ ...patch, moveMs: Math.min(MOVE[1], Math.max(MOVE[0], moveFor(sideOf(patch)))) });
  const measure = () => {
    if (from === null) return setFrom(performance.now());
    set({ moveMs: Math.round(Math.min(MOVE[1], Math.max(MOVE[0], (performance.now() - from) / REPEATS)) / 100) * 100 });
    setFrom(null);
  };
  const save = async () => {
    try {
      await saveSoloProfile(db, { space: c, position, experience, season, rules, cues }, Date.now(), true);
      history.length > 1 ? history.back() : go('/solo');
    } catch {
      setFailed(true);
    }
  };
  return (
    <main className="screen pb-36!">
      <PageHead title={x.title} onBack={() => go('/solo')} />
      <p className="mt-2 leading-relaxed text-muted">{x.text}</p>
      <Section title={x.space}>
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={x.space}>
          {SPACES.map((id: SpaceId) => <button key={id} type="button" role="radio" aria-checked={c.space === id} onClick={() => sized({ space: id, metres: c.metres })} className={cx('min-h-16 rounded-[18px] border-[1.5px] px-4 py-2.5 text-left leading-snug transition-colors', c.space === id ? 'border-violet bg-surface' : 'border-line')}><span className="block font-semibold">{s.spaces[id][0]}</span><span className="text-[14px] text-muted">{s.spaces[id][1]}</span></button>)}
        </div>
        {c.space === 'custom' && <Stepper label={x.side} value={c.metres} options={range(1, 12, 1)} format={r.setup.metres} onChange={(metres) => sized({ space: 'custom', metres })} />}
        {sideOf(c) < 3 && <div className="mt-3"><Note tone="warn">{x.small}</Note></div>}
      </Section>
      <Section title={x.dirs}>
        <p className="mb-4 leading-relaxed text-muted">{x.dirsNote}</p>
        <SpaceScheme space={c} onToggle={(d) => set({ dirs: c.dirs.includes(d) ? c.dirs.filter((y) => y !== d) : [...c.dirs, d] })} />
      </Section>
      <Section title={x.distance}><Segmented label={x.distance} value={c.distance} options={([1, 2, 3] as const).map((v) => ({ value: v, label: r.setup.metres(v) }))} onChange={(distance) => set({ distance, visible: false })} /></Section>
      <Section title={x.move}>
        <Stepper label={r.library.seconds} value={c.moveMs} options={[...new Set([...range(MOVE[0], MOVE[1], 100), c.moveMs])].sort((a, b) => a - b)} format={(v) => `${f.num(v / 1000)} ${r.sec}`} onChange={(moveMs) => set({ moveMs })} />
        <p className="mt-1 leading-relaxed text-muted">{x.moveNote}</p>
        {from !== null && <p className="mt-3 font-semibold" role="status">{x.measuring}</p>}
        <Button variant={from === null ? 'outline' : 'primary'} className="mt-3 w-full" onClick={measure}><Timer size={20} />{from === null ? r.setup.measure : r.setup.measureStop}</Button>
      </Section>
      <Section title={x.position}><PositionSelect label={x.position} value={position} onChange={setPosition} /><p className="mt-2 leading-relaxed">{s.positions[position][1]}</p><p className="mt-1 text-[14px] leading-relaxed text-muted">{x.positionNote}</p></Section>
      <Section title={x.experience}><Segmented label={x.experience} value={experience} options={(['new', 'some', 'regular'] as const).map((v) => ({ value: v, label: x.experiences[v] }))} onChange={setExperience} /></Section>
      <Section title={r.setup.season}><Segmented label={r.setup.season} value={season} options={(['off', 'pre', 'in'] as const).map((v) => ({ value: v, label: r.seasons[v] }))} onChange={setSeason} /></Section>
      <Section title={x.rules}>
        <Toggle label={x.auto} note={x.autoNote} checked={rules.auto} onChange={(auto) => setRules({ ...rules, auto })} />
        <Toggle label={x.inside} note={x.insideNote} checked={rules.inside} onChange={(inside) => setRules({ ...rules, inside })} />
        <Stepper label={x.good} value={rules.good} options={[1, 2, 3]} format={String} onChange={(good) => setRules({ ...rules, good: good as AdaptRules['good'] })} />
        <Toggle label={x.cues} note={x.cuesNote} checked={cues} onChange={setCues} />
      </Section>
      {failed && <div className="mt-5"><Note tone="bad" role="alert">{r.error}</Note></div>}
      <BottomBar><Button className="w-full" onClick={() => void save()}>{r.save}</Button></BottomBar>
    </main>
  );
}
