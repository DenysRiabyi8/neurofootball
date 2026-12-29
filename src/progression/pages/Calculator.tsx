import { Activity, Dumbbell, Timer } from 'lucide-react';
import { RowLink } from '@/aerobic/ui/parts';
import { PageHead, Section } from '@/design-system/ui';
import { Hold } from '../ui/parts';
import { useBack, useNames, useP, useProgression } from '../ui/useProgression';

/** The way into the calculator: which result is known. The plan itself opens right after it. */
export function Calculator() {
  const p = useP();
  const x = p.calculator;
  const name = useNames();
  const back = useBack();
  const { input, hold } = useProgression();
  return (
    <main className="screen">
      <PageHead title={x.title} onBack={back} />
      {hold ? <Hold /> : (
        <>
          <p className="mt-2 leading-relaxed text-muted">{x.intro}</p>
          <Section title={x.which}>
            <RowLink href="/progression/new/strength" icon={<Dumbbell size={24} />} title={x.strength} note={x.strengthNote} />
            <RowLink href="/progression/new/aerobic" icon={<Timer size={24} />} title={x.aerobic} note={x.aerobicNote} />
          </Section>
          {!!input.tracks.length && (
            <Section title={x.already}>
              {input.tracks.map((t) => <RowLink key={t.id} href={`/progression/track/${t.id}`} icon={t.kind === 'strength' ? <Dumbbell size={24} /> : <Activity size={24} />} title={name(t)} note={x.alreadyNote} />)}
            </Section>
          )}
        </>
      )}
    </main>
  );
}
