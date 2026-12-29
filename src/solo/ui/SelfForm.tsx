import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { Choice, Scale } from '@/aerobic/ui/parts';
import { Button, cx, Stepper } from '@/design-system/ui';
import { useR } from '@/reactive/ui/useReactive';
import { PROBLEMS, type Problem, type Share, type SimulationFeedback } from '../core/types';
import { useS } from './useSolo';

const COUNTS = Array.from({ length: 21 }, (_, i) => i);
const EMPTY: SimulationFeedback = { decisions: null, control: null, cognitive: null, physical: null, problem: null };

/** Filled in right after the round. An unanswered question stays empty and is never guessed. */
export function SelfForm({ title, onDone }: { title: string; onDone: (x: SimulationFeedback | null) => void }) {
  const { self: s, problems } = useS();
  const r = useR();
  const [x, setX] = useState<SimulationFeedback>(EMPTY);
  const [unknown, setUnknown] = useState(false);
  const [named, setNamed] = useState(false);
  const [more, setMore] = useState(false);
  const set = (patch: Partial<SimulationFeedback>) => setX((old) => ({ ...old, ...patch }));
  const problem = (p: Problem | null) => {
    set({ problem: p });
    setNamed(true);
  };
  const ready = (x.decisions !== null || unknown) && x.control !== null;
  return (
    <div className="mx-auto max-w-lg px-5 pt-1 pb-8" data-testid="self">
      <p className="text-muted">{title}</p>
      <h1 className="mt-1 text-[28px] leading-tight">{s.title}</h1>
      <p className="mt-1.5 mb-6 text-muted">{s.note}</p>
      <div className="space-y-6">
        <fieldset>
          <legend className="mb-2 font-semibold">{s.decisions}</legend>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={s.decisions}>
            {r.self.shares.map((label, i) => <Choice key={label} on={x.decisions === i} onClick={() => { set({ decisions: i as Share }); setUnknown(false); }} className="min-h-13! px-3! text-left leading-tight">{label}</Choice>)}
            <Choice on={unknown} onClick={() => { set({ decisions: null }); setUnknown(true); }} className="min-h-13! px-3! text-left leading-tight">{s.unknown}</Choice>
          </div>
        </fieldset>
        <Scale text={s.control} value={x.control ?? undefined} onChange={(control) => set({ control })} />
        <fieldset>
          <legend className="mb-2 font-semibold">{s.problem}</legend>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={s.problem}>
            <Choice on={named && x.problem === null} onClick={() => problem(null)} className="min-h-12! w-auto! px-4!">{s.none}</Choice>
            {PROBLEMS.map((p) => <Choice key={p} on={x.problem === p} onClick={() => problem(p)} className="min-h-12! w-auto! px-4!">{problems[p]}</Choice>)}
          </div>
        </fieldset>
        <Scale text={s.cognitive} value={x.cognitive ?? undefined} onChange={(cognitive) => set({ cognitive })} />
        <Scale text={s.physical} value={x.physical ?? undefined} onChange={(physical) => set({ physical })} />
        <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className="flex min-h-12 w-full items-center justify-between font-semibold text-violet-ink">{s.more}<ChevronDown size={22} className={cx('transition-transform duration-300', more && 'rotate-180')} aria-hidden /></button>
        {more && (
          <div className="space-y-6">
            {(['technique', 'adaptability', 'confidence', 'realism'] as const).map((k) => <Scale key={k} text={s[k]} value={x[k]} onChange={(v) => set({ [k]: v })} />)}
            <div>{(['losses', 'wrong', 'missed'] as const).map((k) => <Stepper key={k} label={s[k]} value={x[k] ?? 0} options={COUNTS} format={(v) => (x[k] === undefined ? '–' : String(v))} onChange={(v) => set({ [k]: v })} />)}</div>
          </div>
        )}
      </div>
      <div className="mt-6 grid gap-2">
        <Button disabled={!ready} onClick={() => onDone(x)}>{s.done}</Button>
        <Button variant="quiet" onClick={() => onDone(null)}>{s.skip}</Button>
      </div>
    </div>
  );
}
