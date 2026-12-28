import { useR } from './useReactive';
import type { ActionId } from '../core/actions';

/** Path of the ball seen from above, 200 by 200. The player looks up and starts at the bottom. */
const PATHS: Record<ActionId, string> = {
  'inside-touch': 'M124 140Q112 96 74 74', 'outside-touch': 'M112 140Q124 96 160 74', 'sole-roll': 'M148 108H56', 'pull-back': 'M100 60V138', 'v-pull': 'M124 60L104 132L52 66', 'l-turn': 'M118 60V134H44',
  'cruyff-turn': 'M122 64Q126 128 96 140Q70 148 48 128', 'inside-cut': 'M126 156V92Q122 70 60 52', 'outside-cut': 'M96 156V92Q100 70 158 52', 'body-feint': 'M100 148V104Q104 82 148 54', 'step-over': 'M100 148V96Q96 78 52 52',
  'ball-stop': 'M100 160V92', 'change-direction': 'M66 156V88Q70 56 104 62Q136 68 134 148', 'left-foot': 'M84 164Q74 142 84 122T84 82T84 44', 'right-foot': 'M116 164Q126 142 116 122T116 82T116 44', alternating: 'M84 160L118 136L84 112L118 88L84 64L112 46',
  accelerate: 'M100 164V36', decelerate: 'M100 170V84', shielding: 'M136 126Q150 98 130 74', 'free-dribble': 'M60 158Q36 112 92 104T148 66T104 36',
};
/** Movement of the foot or the body without the ball. */
const FEINTS: Partial<Record<ActionId, string>> = { 'body-feint': 'M86 118Q66 104 52 88', 'step-over': 'M118 112Q122 76 92 78Q76 84 82 104', 'cruyff-turn': 'M136 92Q146 70 128 48' };
const FOOT: Record<ActionId, 'left' | 'right' | 'both'> = {
  'inside-touch': 'right', 'outside-touch': 'right', 'sole-roll': 'right', 'pull-back': 'right', 'v-pull': 'right', 'l-turn': 'right', 'cruyff-turn': 'right', 'inside-cut': 'right', 'outside-cut': 'right', 'body-feint': 'right', 'step-over': 'both',
  'ball-stop': 'right', 'change-direction': 'both', 'left-foot': 'left', 'right-foot': 'right', alternating: 'both', accelerate: 'both', decelerate: 'both', shielding: 'right', 'free-dribble': 'both',
};
const Shoe = ({ x, on }: { x: number; on: boolean }) => <path d={`M${x - 8} 180q-2-26 8-28q10 2 8 28q-8 6-16 0z`} fill={on ? 'var(--violet)' : 'none'} stroke={on ? 'var(--violet)' : 'var(--muted)'} strokeWidth="2.5" />;

/** Last point of a path made of absolute commands. */
function endOf(d: string): [number, number] {
  let at: [number, number] = [0, 0];
  for (const [, c, rest] of d.matchAll(/([A-Z])([^A-Z]*)/g)) {
    const n = rest!.trim().split(/\s+/).map(Number);
    at = c === 'H' ? [n[0]!, at[1]] : c === 'V' ? [at[0], n[0]!] : [n.at(-2)!, n.at(-1)!];
  }
  return at;
}

export function ActionScheme({ id, className }: { id: ActionId; className?: string }) {
  const r = useR();
  const d = PATHS[id];
  const foot = FOOT[id];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [ex, ey] = endOf(d);
  return (
    <svg viewBox="0 0 200 200" className={className} role="img" aria-label={`${r.library.scheme}: ${r.actions[id].name}`}>
      <path d={d} fill="none" stroke="var(--violet)" strokeWidth="3.5" strokeDasharray="1 9" strokeLinecap="round" />
      {FEINTS[id] && <path d={FEINTS[id]} fill="none" stroke="var(--muted)" strokeWidth="3" strokeDasharray="7 6" strokeLinecap="round" />}
      {id === 'shielding' && <circle cx="62" cy="92" r="17" fill="none" stroke="var(--red)" strokeWidth="3" strokeDasharray="6 5" />}
      <Shoe x={84} on={foot !== 'right'} /><Shoe x={116} on={foot !== 'left'} />
      <circle cx={ex} cy={ey} r="13" fill="none" stroke="var(--violet)" strokeWidth="2.5" />
      <circle r="9" fill="var(--raised)" stroke="var(--ink)" strokeWidth="3" {...(still && { cx: ex, cy: ey })}>
        {!still && <animateMotion path={d} dur="2.4s" repeatCount="indefinite" calcMode="spline" keyTimes="0;.12;.75;1" keyPoints="0;0;1;1" keySplines="0 0 1 1;.3 0 .2 1;0 0 1 1" />}
      </circle>
    </svg>
  );
}
