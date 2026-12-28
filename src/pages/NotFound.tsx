import { useLocation } from 'wouter';
import { Button } from '@/design-system/ui';
import { useT } from '@/hooks/useData';

export function NotFound({ text }: { text?: string }) {
  const t = useT();
  const [, go] = useLocation();
  return (
    <main className="screen grid min-h-dvh place-items-center text-center">
      <div>
        <h1 className="mb-5 text-[28px]">{text ?? t.common.notFound}</h1>
        <Button onClick={() => go('/')}>{t.common.toHome}</Button>
      </div>
    </main>
  );
}
