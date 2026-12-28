import { useState } from 'react';
import { useT } from '@/hooks/useData';
import type { Shape } from '@/types';
import { DIRS, type Dir } from '../core/types';
import { Arrow, ShapeSvg } from './signs';
import { useR } from './useReactive';

const SHAPES: Shape[] = ['circle', 'square'];
interface Sample { dir: Dir; digit: number; shape: Shape }
const pick = <T,>(xs: readonly T[]) => xs[Math.floor(Math.random() * xs.length)]!;
const sample = (): Sample => ({ dir: pick(DIRS), digit: 1 + Math.floor(Math.random() * 4), shape: pick(SHAPES) });

/** The same signals as in a training, at the same size. The player names them aloud and checks. */
export function VisibleTest() {
  const r = useR();
  const t = useT();
  const [now, setNow] = useState(sample);
  const [before, setBefore] = useState<Sample | null>(null);
  const next = () => {
    setBefore(now);
    let x = sample();
    while (x.dir === now.dir && x.digit === now.digit) x = sample();
    setNow(x);
  };
  const size = 'min(44cqw, 40cqh)';
  return (
    <div className="flex h-full flex-col text-white">
      <div className="min-h-0 flex-1 [container-type:size]" aria-hidden>
        <div className="flex size-full flex-wrap content-center items-center justify-center landscape:flex-nowrap" style={{ gap: '4cqmin 6cqw' }}>
          <Arrow dir={now.dir} size={size} />
          <span className="text-center leading-none font-extrabold tabular-nums" style={{ width: size, fontSize: `calc(${size} * 1.15)` }}>{now.digit}</span>
          <ShapeSvg shape={now.shape} fill="#fff" size={size} />
        </div>
      </div>
      <p className="min-h-7 text-center text-[17px] font-semibold" aria-live="polite">{before && `${r.run.saw} ${r.dirs[before.dir].toLowerCase()}, ${before.digit}, ${t.shapes[before.shape]}`}</p>
      <button type="button" onClick={next} className="mx-5 mt-2 min-h-13 rounded-control bg-white/15 px-5 text-[17px] font-semibold">{r.run.check}</button>
    </div>
  );
}
