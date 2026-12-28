import { useState } from 'react';
import { Choice, Effort, Scale } from '@/aerobic/ui/parts';
import { Button, Stepper } from '@/design-system/ui';
import type { ReactiveSelfAssessment, Share } from '../core/types';
import { useR } from './useReactive';

const COUNTS = Array.from({ length: 21 }, (_, i) => i);

/** Filled in right after the round, while it is fresh. `full` adds the tiredness questions of the assessment. */
export function SelfForm({ full, title, onDone }: { full?: boolean; title: string; onDone: (x: ReactiveSelfAssessment | null) => void }) {
  const { self: s } = useR();
  const [x, setX] = useState<Partial<ReactiveSelfAssessment>>({ losses: 0, wrong: 0 });
  const set = (patch: Partial<ReactiveSelfAssessment>) => setX((old) => ({ ...old, ...patch }));
  const ready = x.decisions !== undefined && x.technique !== undefined && (!full || (x.cognitive !== undefined && x.physical !== undefined));
  return (
    <div className="mx-auto max-w-lg px-5 pt-3 pb-8" data-testid="self">
      <p className="text-muted">{title}</p>
      <h1 className="mt-1 text-[28px] leading-tight">{s.title}</h1>
      <p className="mt-1.5 mb-6 text-muted">{s.note}</p>
      <div className="space-y-6">
        <fieldset>
          <legend className="mb-2 font-semibold">{s.decisions}</legend>
          <div className="grid gap-2" role="radiogroup" aria-label={s.decisions}>
            {s.shares.map((label, i) => <Choice key={label} on={x.decisions === i} onClick={() => set({ decisions: i as Share })} className="min-h-12! px-4! text-left">{label}</Choice>)}
          </div>
        </fieldset>
        <div>
          <Stepper label={s.losses} value={x.losses!} options={COUNTS} format={String} onChange={(losses) => set({ losses })} />
          <Stepper label={s.wrong} value={x.wrong!} options={COUNTS} format={String} onChange={(wrong) => set({ wrong })} />
        </div>
        <Scale text={s.technique} value={x.technique} onChange={(technique) => set({ technique })} />
        {full && <><Effort label={s.cognitive} value={x.cognitive} onChange={(cognitive) => set({ cognitive })} /><Effort label={s.physical} value={x.physical} onChange={(physical) => set({ physical })} /></>}
      </div>
      <div className="mt-6 grid gap-2">
        <Button disabled={!ready} onClick={() => onDone(x as ReactiveSelfAssessment)}>{s.done}</Button>
        {!full && <Button variant="quiet" onClick={() => onDone(null)}>{s.skip}</Button>}
      </div>
    </div>
  );
}
