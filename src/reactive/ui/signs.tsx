import { Hand, MoveRight } from 'lucide-react';
import { useId } from 'react';
import { ShapeSvg } from '@/components/Visual';
import { SIGNAL_HEX } from '@/config/actions';
import { parts } from '../core/actions';
import type { Answer, ArrowStyle, Badge, Dir } from '../core/types';
import { useAnswerText } from './useReactive';

export const TURN: Record<Dir, number> = { forward: 0, right: 90, back: 180, left: 270 };

/** Block arrow. The fill tells real from fake, so it works without colour. */
export function Arrow({ dir, style = 'solid', size, color = 'currentColor' }: { dir: Dir; style?: ArrowStyle; size: string | number; color?: string }) {
  const id = useId();
  const open = style === 'outline' || style === 'dashed';
  return (
    <svg viewBox="0 0 100 100" style={{ width: size, height: size, rotate: `${TURN[dir]}deg` }} className="shrink-0" aria-hidden>
      {style === 'striped' && <defs><pattern id={id} width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="5" fill={color} /></pattern></defs>}
      <path d="M50 6L93 50H68V94H32V50H7Z" fill={open ? 'none' : style === 'striped' ? `url(#${id})` : color} stroke={color} strokeWidth={open || style === 'striped' ? 5 : 3} strokeLinejoin="round" strokeDasharray={style === 'dashed' ? '12 9' : undefined} />
    </svg>
  );
}

/** Violet signs carry stripes, so two signs of one shape differ without colour too. */
export function BadgeSign({ badge, size }: { badge: Badge; size: string | number }) {
  const id = useId();
  const striped = badge.color === 'violet';
  return (
    <span className="grid shrink-0 place-items-center rounded-[22%] bg-white" style={{ width: size, height: size, color: SIGNAL_HEX[badge.color].bg }} aria-hidden>
      <svg viewBox="0 0 100 100" className="size-[82%]">
        {striped && <defs><pattern id={id} width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="18" height="18" fill="currentColor" /><rect width="6" height="18" fill="#fff" /></pattern></defs>}
        {badge.shape === 'square' ? <rect x="10" y="10" width="80" height="80" rx="4" fill={striped ? `url(#${id})` : 'currentColor'} stroke="currentColor" strokeWidth="7" /> : <circle cx="50" cy="50" r="42" fill={striped ? `url(#${id})` : 'currentColor'} stroke="currentColor" strokeWidth="7" />}
      </svg>
    </span>
  );
}

/** Both feet from above, the working one is filled. */
export const FootSign = ({ foot, size }: { foot: 'left' | 'right'; size: number | string }) => (
  <svg viewBox="0 0 48 48" style={{ width: size, height: size }} className="shrink-0" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" aria-hidden>
    {(['left', 'right'] as const).map((f) => <path key={f} transform={f === 'left' ? undefined : 'matrix(-1 0 0 1 48 0)'} d="M8 41Q4 22 9 9Q14 3 19 9Q23 20 19 41Q13 47 8 41Z" fill={f === foot ? 'currentColor' : 'none'} strokeDasharray={f === foot ? undefined : '3 4'} />)}
  </svg>
);

/** Answer as an icon with words, for buttons, rules and hints. */
export function AnswerSign({ answer, size = 24, text = true }: { answer: Answer; size?: number; text?: boolean }) {
  const p = parts(answer);
  const label = useAnswerText();
  return (
    <span className="inline-flex min-w-0 items-center justify-center gap-2.5 text-left">
      {p.dir && <Arrow dir={p.dir} size={size} />}
      {p.foot && <FootSign foot={p.foot} size={size} />}
      {p.word === 'stop' && <Hand size={size} className="shrink-0" aria-hidden />}
      {p.word === 'keep' && <MoveRight size={size} className="shrink-0" aria-hidden />}
      {text && <span className="leading-tight">{p.dir && p.action ? label(`act:${p.action}`) : label(answer)}{p.dir && p.action && <span className="sr-only">, {label(p.dir)}</span>}</span>}
    </span>
  );
}
export { ShapeSvg };
