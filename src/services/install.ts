import { useSyncExternalStore } from 'react';

interface InstallEvent extends Event { prompt(): Promise<unknown> }

let event: InstallEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

/** The browser fires this once, early, so it is caught before any page is open. */
export function listenForInstall() {
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    event = e as InstallEvent;
    notify();
  });
  addEventListener('appinstalled', () => {
    event = null;
    notify();
  });
}

export async function promptInstall() {
  const e = event;
  event = null;
  await e?.prompt();
  notify();
}

export function useInstall() {
  const canPrompt = useSyncExternalStore((cb) => (listeners.add(cb), () => void listeners.delete(cb)), () => event !== null);
  const installed = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
  return { canPrompt, installed };
}
