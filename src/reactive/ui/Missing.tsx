import { useEffect, useState } from 'react';
import { NotFound } from '@/pages/NotFound';

/** Something saved a moment ago reaches the page a little later, so the message waits for it. */
export function Missing() {
  const [late, setLate] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setLate(true), 400);
    return () => clearTimeout(id);
  }, []);
  return late ? <NotFound /> : null;
}
