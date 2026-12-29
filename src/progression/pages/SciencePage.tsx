import { useLocation } from 'wouter';
import { Fold, SourceList } from '@/aerobic/ui/parts';
import { useFormat } from '@/aerobic/ui/useAero';
import { PageHead, Section } from '@/design-system/ui';
import { CHECKED, GROUPS, PG_SOURCES, RULE_IDS, RULES } from '../core/evidence';
import { useP } from '../ui/useProgression';

export function SciencePage() {
  const p = useP();
  const x = p.science;
  const f = useFormat();
  const [, go] = useLocation();
  return (
    <main className="screen">
      <PageHead title={x.title} onBack={() => go('/progression')} />
      <p className="mt-3 leading-relaxed">{x.intro}</p>
      <p className="mt-2 leading-relaxed text-muted">{x.notMedical}</p>
      <p className="mt-2 text-[15px] leading-relaxed text-muted">{x.access(f.day(CHECKED).toLowerCase())}</p>
      {GROUPS.map((g) => (
        <Section key={g} title={x.groups[g]}>
          <div className="border-t border-line">
            {RULE_IDS.filter((id) => RULES[id].group === g).map((id) => {
              const [name, how, who, limits] = p.rules[id];
              const r = RULES[id];
              return (
                <Fold key={id} title={name}>
                  <p className="mb-2 font-semibold text-violet-ink">{x.kinds[r.kind]}</p>
                  <p className="leading-relaxed">{how}</p>
                  <p className="mt-2 text-[15px] leading-relaxed text-muted"><b>{x.who}:</b> {who}</p>
                  <p className="mt-1 mb-4 text-[15px] leading-relaxed text-muted"><b>{x.limits}:</b> {limits} {x.version(r.version)}.</p>
                  <SourceList ids={r.sources} evidence={r.evidence} table={PG_SOURCES} />
                </Fold>
              );
            })}
          </div>
        </Section>
      ))}
    </main>
  );
}
