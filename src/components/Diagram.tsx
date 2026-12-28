import { useT } from '@/hooks/useData';
import type { Placement } from '@/types';

const Phone = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <rect x="-14" y="-26" width="28" height="52" rx="6" fill="var(--ink)" />
    <rect x="-10" y="-20" width="20" height="40" rx="2" fill="var(--violet)" />
  </g>
);
const Person = ({ x, y, look }: { x: number; y: number; look: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <circle r="21" fill="var(--raised)" stroke="var(--ink)" strokeWidth="2.4" />
    <path d="M31 0l-9-6v12z" fill="var(--ink)" transform={`rotate(${look})`} />
  </g>
);
const Ball = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <circle r="11" fill="var(--raised)" stroke="var(--ink)" strokeWidth="2.4" />
    <path d="M0-6l5.6 4-2.1 6.6h-7L-5.6-2z" fill="var(--ink)" />
  </g>
);
const Label = ({ x, y, children }: { x: number; y: number; children: string }) => <text x={x} y={y} textAnchor="middle" fontSize="13" fill="var(--muted)">{children}</text>;
const Measure = ({ from, to, y, text }: { from: number; to: number; y: number; text: string }) => (
  <g stroke="var(--muted)" strokeWidth="1.5">
    <path d={`M${from} ${y}H${to}M${from} ${y - 5}v10M${to} ${y - 5}v10`} fill="none" />
    <text x={(from + to) / 2} y={y + 18} textAnchor="middle" fontSize="13" fill="var(--muted)" stroke="none">{text}</text>
  </g>
);

export function Diagram({ placement }: { placement: Placement }) {
  const { detail: d } = useT();
  return (
    <svg viewBox="0 0 350 178" className="block w-full rounded-card bg-surface" role="img" aria-label={d.diagram[placement]}>
      {placement === 'behind' && (
        <>
          <path d="M72 82L186 38V126Z" fill="var(--violet)" opacity=".14" />
          <Phone x={56} y={82} /><Person x={206} y={82} look={0} /><Ball x={266} y={82} />
          <Label x={56} y={46}>{d.phone}</Label><Label x={206} y={50}>{d.you}</Label><Label x={266} y={60}>{d.ball}</Label>
          <Measure from={72} to={200} y={142} text={d.metres} />
        </>
      )}
      {placement === 'front' && (
        <>
          <path d="M82 82L240 34V130Z" fill="var(--violet)" opacity=".14" />
          <Phone x={66} y={82} /><Ball x={206} y={82} /><Person x={262} y={82} look={180} />
          <Label x={66} y={46}>{d.phone}</Label><Label x={206} y={60}>{d.ball}</Label><Label x={262} y={50}>{d.you}</Label>
          <Measure from={82} to={256} y={142} text={d.metresFront} />
        </>
      )}
      {placement === 'cones' && (
        <>
          <Phone x={52} y={90} /><Person x={206} y={90} look={180} /><Ball x={164} y={90} />
          {[[122, 90], [290, 90], [206, 28], [206, 152]].map(([x, y]) => <path key={`${x}-${y}`} d={`M${x} ${y! - 11}l9 20h-18z`} fill="var(--amber)" />)}
          <path d="M206 62V46M206 118v16M238 90h32" stroke="var(--muted)" strokeWidth="1.6" strokeDasharray="4 4" />
          <Label x={52} y={54}>{d.phone}</Label><Label x={246} y={76}>{d.you}</Label><Label x={300} y={122}>{d.cone}</Label>
        </>
      )}
      {placement === 'hand' && (
        <>
          <path d="M100 82L214 74V90Z" fill="var(--violet)" opacity=".2" />
          <Phone x={86} y={82} /><Person x={238} y={82} look={180} />
          <Label x={86} y={46}>{d.phone}</Label><Label x={238} y={50}>{d.you}</Label>
          <Measure from={102} to={214} y={142} text={d.cm} />
        </>
      )}
    </svg>
  );
}
