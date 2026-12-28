import { motion } from 'motion/react';
import { reachedLevel } from '@/analytics/stats';
import { EXERCISES, moduleColor } from '@/config/exercises';
import { useT } from '@/hooks/useData';
import { EXERCISE_IDS, type ExerciseResult } from '@/types';

/** One node per exercise, in EXERCISE_IDS order, grouped by module. */
const POS: [number, number][] = [
  [-52, -58], [-16, -78], [-78, -22], [-34, -26],
  [-70, 26], [-46, 62], [-22, 24], [-6, 78],
  [30, -66], [70, -38], [32, -22],
  [74, 14], [58, 54], [24, 40], [30, 80],
];
const EDGES = [[0, 1], [0, 2], [0, 3], [1, 3], [2, 3], [1, 8], [8, 9], [8, 10], [9, 10], [3, 10], [2, 4], [4, 5], [4, 6], [5, 6], [5, 7], [6, 7], [3, 6], [10, 11], [9, 11], [11, 12], [11, 13], [12, 13], [12, 14], [13, 14], [6, 13], [7, 14], [10, 6]] as const;

export function Network({ results, share, size = 248 }: { results: ExerciseResult[]; share: number; size?: number }) {
  const t = useT();
  const nodes = EXERCISE_IDS.map((id, i) => ({ id, x: POS[i]![0], y: POS[i]![1], color: moduleColor(EXERCISES[id].module), ...reachedLevel(results, id) }));
  const C = 2 * Math.PI * 114;
  return (
    <svg viewBox="-124 -124 248 248" width={size} height={size} className="mx-auto block max-w-full" role="img" aria-label={t.home.networkA11y(nodes.filter((n) => n.level > 0).length)}>
      <defs>
        <linearGradient id="xp-ring" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#7856ff" /><stop offset="1" stopColor="#397bff" /></linearGradient>
      </defs>
      <circle r="114" fill="none" stroke="var(--track)" strokeWidth="11" />
      {share > 0 && (
        <motion.circle
          r="114" fill="none" stroke="url(#xp-ring)" strokeWidth="11" strokeLinecap="round" transform="rotate(-90)"
          initial={{ strokeDasharray: `0 ${C}` }} animate={{ strokeDasharray: `${share * C} ${C}` }} transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
        />
      )}
      {EDGES.map(([a, b]) => {
        const lit = nodes[a]!.tried && nodes[b]!.tried;
        return <line key={`${a}-${b}`} x1={nodes[a]!.x} y1={nodes[a]!.y} x2={nodes[b]!.x} y2={nodes[b]!.y} stroke="var(--muted)" strokeOpacity={lit ? 0.55 : 0.22} strokeWidth="1.4" />;
      })}
      {nodes.map((n) => {
        const r = n.tried ? 4 + n.level * 1.1 : 5.5;
        return n.tried ? (
          <g key={n.id}>
            <circle cx={n.x} cy={n.y} r={r + 5} fill={n.color} opacity="0.18" />
            <circle cx={n.x} cy={n.y} r={r} fill={n.color} />
          </g>
        ) : (
          <circle key={n.id} cx={n.x} cy={n.y} r={r} fill="var(--bg)" stroke="var(--muted)" strokeOpacity="0.55" strokeWidth="1.7" />
        );
      })}
    </svg>
  );
}
