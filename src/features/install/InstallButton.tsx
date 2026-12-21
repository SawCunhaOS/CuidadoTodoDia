import { useState, useSyncExternalStore } from 'react';
import { useI18n } from '@/shared/i18n';
import { Icon } from '@/shared/ui/Icon';

/** Chrome/Edge/Samsung on Android (and desktop Chromium) offer installation through this event. */
interface BeforeInstallPromptEvent extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

/* Captured at import time (main.tsx imports this module), because the event can fire before the page renders. */
let offer: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e as BeforeInstallPromptEvent; notify(); });
window.addEventListener('appinstalled', () => { offer = null; notify(); });
const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };

export const installed = () => matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
/** iPhone and iPad (iPadOS reports itself as a Mac with touch): no install event, only "Add to Home Screen". */
export const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
/** Opens the browser's install prompt; it can be used once. */
async function runOffer(prompt: BeforeInstallPromptEvent) {
  await prompt.prompt();
  await prompt.userChoice;
  offer = null; notify();
}

/** Installing from Settings: the browser prompt, or the iPhone steps. Hidden once installed, or where it cannot be done. */
export function InstallButton() {
  const { t } = useI18n(), I = t.install;
  const prompt = useSyncExternalStore(subscribe, () => offer);
  const [steps, setSteps] = useState(false);
  const ios = isIOS();
  if (installed() || (!prompt && !ios)) return null;
  return (
    <>
      <button className="row" type="button" aria-expanded={ios ? steps : undefined}
        onClick={() => (prompt ? void runOffer(prompt) : setSteps(!steps))}>
        <Icon name="download" /><span className="row__main">{I.button}<small>{I.body}</small></span>
      </button>
      {steps && <p className="help">{I.ios}</p>}
    </>
  );
}
