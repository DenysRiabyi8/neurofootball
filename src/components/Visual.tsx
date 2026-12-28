import { ArrowUp, Volume2 } from 'lucide-react';
import { SIGNAL_HEX } from '@/config/actions';
import { cx } from '@/design-system/ui';
import type { Visual as V } from '@/engine/views';
import { useActionLabel, useT } from '@/hooks/useData';
import { sound } from '@/services/sound';
import type { Shape, SignalColor } from '@/types';
import type { Dict } from '@/locales/uk';

const PATHS: Record<Shape, string> = {
  circle: 'M50 6a44 44 0 1 0 0 88a44 44 0 1 0 0-88Z',
  square: 'M13 13H87V87H13Z',
  triangle: 'M50 8L95 88H5Z',
  diamond: 'M50 3L93 50L50 97L7 50Z',
  star: 'M50 4L63.5 35.4L97.6 38.5L71.9 61.1L79.4 94.5L50 77L20.6 94.5L28.1 61.1L2.4 38.5L36.5 35.4Z',
  cross: 'M29 9L50 30L71 9L91 29L70 50L91 71L71 91L50 70L29 91L9 71L30 50L9 29Z',
};

export function ShapeSvg({ shape, fill, className, size }: { shape: Shape; fill: string; className?: string; size?: number | string }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className} aria-hidden>
      <path d={PATHS[shape]} fill={fill} strokeLinejoin="round" />
    </svg>
  );
}

/** Color swatch with its own symbol inside, readable without color vision. */
export function Swatch({ shape, color, framed, size = 48 }: { shape: Shape; color?: SignalColor; framed?: boolean; size?: number }) {
  const hex = color ? SIGNAL_HEX[color] : null;
  return (
    <span
      className={cx('grid shrink-0 place-items-center rounded-[24%]', framed && 'outline-[3px] outline-offset-3 outline-current')}
      style={{ width: size, height: size, background: hex?.bg ?? 'transparent' }}
    >
      <ShapeSvg shape={shape} fill={hex?.ink ?? 'currentColor'} size={size * (hex ? 0.56 : 0.72)} />
    </span>
  );
}

export function describe(v: V, t: Dict, action: (id: string) => string): string {
  switch (v.t) {
    case 'digits':
    case 'text': return v.v;
    case 'shape': return [v.color && t.colors[v.color], t.shapes[v.shape]].filter(Boolean).join(', ');
    case 'arrows': return `${v.inverse ? `${t.stage.inverse}: ` : ''}${v.dirs.map((d) => t.dirs[d]).join(', ')}`;
    case 'sound': return t.tones[v.tone as keyof Dict['tones']];
    case 'actions': return v.ids.map(action).join(' + ');
    case 'pair': return v.items.map((i) => describe(i, t, action)).join(', ');
  }
}

/** Compact picture of a signal for rules, reviews and answers. */
export function Visual({ v, size = 44, interactive }: { v: V; size?: number; interactive?: boolean }) {
  const t = useT();
  const action = useActionLabel();
  switch (v.t) {
    case 'digits': return <span className="font-bold tabular-nums" style={{ fontSize: size * 0.66 }}>{v.v}</span>;
    case 'text': return <span className="font-bold tabular-nums" style={{ fontSize: size * 0.5 }}>{v.v}</span>;
    case 'shape': return <span role="img" aria-label={describe(v, t, action)} className="grid shrink-0 place-items-center" style={{ width: size }}><Swatch {...v} size={v.framed ? size * 0.82 : size} /></span>;
    case 'arrows':
      return (
        <span role="img" aria-label={describe(v, t, action)} className={cx('inline-flex rounded-xl', v.inverse && 'bg-[#ff8a3d] text-[#151622]')}>
          {v.dirs.map((d, i) => <ArrowUp key={i} size={size * 0.86} strokeWidth={2.6} style={{ rotate: `${d * 45}deg` }} />)}
        </span>
      );
    case 'sound': {
      const body = <><Volume2 size={size * 0.5} aria-hidden /><span className="text-[15px] leading-tight font-semibold">{t.tones[v.tone as keyof Dict['tones']]}</span></>;
      return interactive
        ? <button type="button" onClick={() => sound.play(v.tone)} className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-white/15 px-3 text-left">{body}</button>
        : <span className="inline-flex items-center gap-2">{body}</span>;
    }
    case 'actions': return <span className="text-[15px] leading-tight font-semibold">{v.ids.map(action).join(' + ')}</span>;
    case 'pair': return <span className="inline-flex flex-wrap items-center justify-center gap-2">{v.items.map((x, i) => <Visual key={i} v={x} size={size} interactive={interactive} />)}</span>;
  }
}
