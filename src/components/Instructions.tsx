import { EXERCISES } from '@/config/exercises';
import { useT } from '@/hooks/useData';
import type { ExerciseId } from '@/types';
import { Diagram } from './Diagram';

export function Instructions({ id }: { id: ExerciseId }) {
  const t = useT();
  const e = t.exercises[id];
  const x = EXERCISES[id];
  const Block = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <section>
      <h3 className="mb-1.5 text-[18px]">{title}</h3>
      <div className="max-w-[62ch] text-[16px] leading-relaxed text-muted">{children}</div>
    </section>
  );
  return (
    <div className="space-y-6">
      <Block title={t.detail.prepare}><p>{e.prepare}</p></Block>
      <Block title={t.detail.place}><p className="mb-3">{e.place}</p><Diagram placement={x.placement} /></Block>
      <Block title={t.detail.screen}><p>{e.screen}</p></Block>
      <Block title={t.detail.steps}>
        <ol className="list-decimal space-y-1.5 pl-5 text-ink marker:font-bold marker:text-violet-ink">{e.steps.map((s) => <li key={s}>{s}</li>)}</ol>
      </Block>
      <Block title={t.detail.record}><p>{e.record}</p></Block>
      <Block title={t.detail.mistakes}><ul className="list-disc space-y-1.5 pl-5">{e.mistakes.map((s) => <li key={s}>{s}</li>)}</ul></Block>
      {x.equipment.includes('ball') && <p className="rounded-control bg-amber/15 px-4 py-3 text-[15px] leading-relaxed text-amber-ink">{t.detail.safety}</p>}
    </div>
  );
}
