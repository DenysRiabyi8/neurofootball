import { BrainCircuit, type LucideIcon, Orbit, ScanEye, Zap } from 'lucide-react';
import { moduleColor } from '@/config/exercises';
import { cx } from '@/design-system/ui';
import type { ModuleId } from '@/types';

const ICONS: Record<ModuleId, LucideIcon> = { scanning: ScanEye, 'dual-task': BrainCircuit, 'object-tracking': Orbit, reaction: Zap };

export function ModuleIcon({ id, size = 56, className }: { id: ModuleId; size?: number; className?: string }) {
  const Icon = ICONS[id];
  const color = moduleColor(id);
  return (
    <span className={cx('grid shrink-0 place-items-center', className)} style={{ width: size, height: size, borderRadius: size * 0.34, background: `color-mix(in srgb, ${color} 14%, transparent)` }} aria-hidden>
      <Icon size={size * 0.48} color={color} strokeWidth={1.9} />
    </span>
  );
}
