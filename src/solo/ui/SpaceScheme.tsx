import { Check, Plus } from 'lucide-react';
import { cx } from '@/design-system/ui';
import { useR } from '@/reactive/ui/useReactive';
import { sideOf } from '../core/positions';
import { DIRS, type Dir, type TrainingSpaceProfile } from '../core/types';
import { Ball } from './signs';
import { useS } from './useSolo';

const PLACE: Record<Dir, string> = { forward: 'col-start-2 row-start-1', left: 'col-start-1 row-start-2', right: 'col-start-3 row-start-2', back: 'col-start-2 row-start-3' };

/** Plan from above. With `onToggle` the sides are buttons. */
export function SpaceScheme({ space, onToggle }: { space: TrainingSpaceProfile; onToggle?: (d: Dir) => void }) {
  const s = useS();
  const r = useR();
  const side = sideOf(space);
  return (
    <figure className="mx-auto w-full max-w-80" aria-label={s.setup.scheme} role="group">
      <div className="mx-auto h-8 w-16 rounded-[8px] border-[2.5px] border-ink" aria-hidden />
      <p className="mt-1 text-center text-[14px] text-muted">{s.setup.phone}</p>
      <div className="mx-auto flex h-14 w-fit items-center gap-2 text-[14px] text-muted"><span className="h-full w-px border-l-2 border-dashed border-muted" aria-hidden />{r.setup.metres(space.distance)}</div>
      <div className="grid aspect-square grid-cols-3 grid-rows-3 gap-2 rounded-[22px] border-2 border-violet p-2">
        {DIRS.map((d) => {
          const on = space.dirs.includes(d);
          const last = on && space.dirs.length <= 2;
          const look = cx(PLACE[d], 'grid place-content-center justify-items-center gap-1 rounded-[14px] text-[14px] leading-tight font-semibold', on ? 'bg-violet/12 text-violet-ink' : 'bg-surface text-muted');
          return onToggle ? <button key={d} type="button" aria-pressed={on} aria-label={r.dirs[d]} disabled={last} onClick={() => onToggle(d)} className={look}>{on ? <Check size={20} aria-hidden /> : <Plus size={20} aria-hidden />}{r.dirs[d]}</button> : <span key={d} className={look}>{r.dirs[d]}</span>;
        })}
        <span className="col-start-2 row-start-2 grid place-content-center justify-items-center text-ink"><Ball size={34} /></span>
      </div>
      <figcaption className="mt-2 text-center text-[14px] text-muted">{s.setup.you}. {s.metres(side)}</figcaption>
    </figure>
  );
}
