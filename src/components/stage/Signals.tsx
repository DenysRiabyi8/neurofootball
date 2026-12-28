import { ArrowUp } from 'lucide-react';
import { SIGNAL_HEX } from '@/config/actions';
import type { RuleBlock, Visual as V, View } from '@/engine/views';
import { useActionLabel, useT } from '@/hooks/useData';
import { Button, cx } from '@/design-system/ui';
import { ShapeSvg, Visual } from '../Visual';

/** Largest size at which a text of this length still fits the screen in both orientations. */
const fit = (chars: number, share = 1) => `min(${(152 * share) / Math.max(1, chars)}vw, ${62 * share}dvh)`;

export function signalBackground(view: View): string | null {
  const v = view.kind === 'signal' ? view.visual : view.kind === 'choice' && !view.options.length ? view.signal : null;
  if (!v) return null;
  if (v.t === 'shape' && v.color) return SIGNAL_HEX[v.color].bg;
  if (v.t === 'arrows' && v.inverse) return '#FF8A3D';
  return null;
}

/** Full-screen signal, readable from 1 to 3 metres. */
export function BigSignal({ v, hint }: { v: V; hint?: string[] }) {
  const t = useT();
  const label = useActionLabel();
  switch (v.t) {
    case 'digits':
      return <div className="leading-none font-extrabold tracking-tighter tabular-nums" style={{ fontSize: fit(v.v.length, v.v.length === 1 ? 0.75 : 0.98) }}>{v.v}</div>;
    case 'text':
      return <div className="px-4 text-center leading-none font-extrabold tracking-tight whitespace-nowrap tabular-nums" style={{ fontSize: fit(v.v.length, 1.02) }}>{v.v}</div>;
    case 'arrows':
      return (
        <div className={cx('flex flex-col items-center gap-[3dvh]', v.inverse && 'text-[#151622]')}>
          <div className="flex">
            {v.dirs.map((d, i) => (
              <ArrowUp key={i} strokeWidth={3} absoluteStrokeWidth={false} style={{ rotate: `${d * 45}deg`, width: v.dirs.length > 1 ? 'min(48vw, 70dvh)' : 'min(86vw, 72dvh)', height: 'auto' }} aria-hidden />
            ))}
          </div>
          {v.inverse && <span className="font-extrabold tracking-tight" style={{ fontSize: 'min(17vw, 16dvh)', lineHeight: 1 }}>{t.stage.inverse}</span>}
          <span className="sr-only">{v.dirs.map((d) => t.dirs[d]).join(', ')}</span>
        </div>
      );
    case 'shape': {
      const ink = v.color ? SIGNAL_HEX[v.color].ink : '#fff';
      return (
        <div className="grid size-full place-items-center" style={{ color: ink }}>
          {v.framed && <div className="pointer-events-none absolute inset-3 rounded-[36px] border-[14px]" style={{ borderColor: ink }} aria-hidden />}
          <div className="flex flex-col items-center gap-[4dvh]">
            <ShapeSvg shape={v.shape} fill={ink} size={hint ? 'min(58vw, 42dvh)' : 'min(66vw, 56dvh)'} />
            {hint && <BigWords words={hint.map(label)} />}
          </div>
        </div>
      );
    }
    case 'actions': return <BigWords words={v.ids.map(label)} big />;
    default: return <Visual v={v} size={160} />;
  }
}

function BigWords({ words, big }: { words: string[]; big?: boolean }) {
  // Long names wrap at spaces, so the longest single word defines the size
  const longest = Math.max(...words.flatMap((w) => w.split(' ')).map((w) => w.length));
  const lines = words.reduce((n, w) => n + w.split(' ').length, 0);
  return (
    <div className="flex flex-col items-center gap-[4dvh] px-5 text-center font-extrabold tracking-tight" style={{ fontSize: `min(${135 / longest}vw, ${(big ? 58 : 20) / lines}dvh, 220px)`, lineHeight: 1.02 }}>
      {words.map((w, i) => (
        <span key={i} className="flex flex-col">{w.split(' ').map((x, k) => <span key={k}>{x}</span>)}</span>
      ))}
    </div>
  );
}

export function Rules({ blocks, waitForUser, onReady }: { blocks: RuleBlock[]; waitForUser: boolean; onReady: () => void }) {
  const t = useT();
  const label = useActionLabel();
  const rows = blocks.reduce((n, b) => n + b.rows.length, 0);
  const size = rows > 6 ? 44 : waitForUser ? 56 : 72;
  const sounds = blocks.some((b) => b.rows.some((r) => r.signal.t === 'sound'));
  return (
    <div className="stage-scroll size-full">
      <div className="mx-auto flex min-h-full max-w-xl flex-col justify-center gap-6 px-6 py-6 wide-low:max-w-3xl wide-low:gap-4 wide-low:py-2">
        <div className={cx('grid gap-6', blocks.length > 1 && 'wide-low:grid-cols-2')}>
          {blocks.map((b, i) => (
            <div key={i}>
              <h2 className="mb-4 text-[clamp(26px,7vw,40px)] leading-tight wide-low:mb-2 wide-low:text-[24px]">{t.rules[b.title]}</h2>
              <ul className={cx('grid gap-3', blocks.length === 1 && 'wide-low:grid-cols-2')}>
                {b.rows.map((r, k) => (
                  <li key={k} className="flex min-h-14 items-center gap-5">
                    <Visual v={r.signal} size={size} interactive={waitForUser} />
                    <span className="text-[clamp(20px,6.2vw,34px)] leading-tight font-bold wide-low:text-[24px]">{r.actions.map(label).join(' + ')}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        {waitForUser && sounds && <p className="text-[15px] text-white/75">{t.stage.tapToListen}</p>}
        {waitForUser && <Button onClick={onReady} className="w-full">{t.stage.gotIt}</Button>}
      </div>
    </div>
  );
}
