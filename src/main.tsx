import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';
import { StoreProvider } from '@/app/store';
import { ShareGate } from '@/features/exports/ShareGate';
import { boot } from '@/shared/lib/storage';
import { I18nProvider, initialLang, loadLang } from '@/shared/i18n';
import { router } from '@/app/router';
import '@/shared/styles/index.css';
import '@/features/install/InstallButton'; // listens for the install offer from the first moment

// After a deploy, a tab opened before it still asks for the old chunk names, which no longer exist.
// Reload once to pick up the new build; the 30 s guard stops a loop while a CDN still serves the old page.
window.addEventListener('vite:preloadError', (e) => {
  const KEY = 'cuidado:reloadedAt';
  try {
    if (Date.now() - Number(sessionStorage.getItem(KEY) ?? 0) < 30_000) return;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch { return; /* no storage: let the error screen show rather than risk a loop */ }
  e.preventDefault();
  location.reload();
});

// the saved data and the dictionary are read before the first render, so no screen ever shows an empty profile by mistake
const lang = loadLang(initialLang()).catch(() => 'pt-BR' as const); // offline first visit in en/es: fall back to pt-BR
void Promise.all([boot(), lang]).then(([b, l]) => createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nProvider lang={l}>
      <ShareGate>
        <StoreProvider boot={b}>
          <RouterProvider router={router} />
        </StoreProvider>
      </ShareGate>
    </I18nProvider>
  </StrictMode>,
));

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register('./sw.js').catch(() => { /* offline support is optional */ });
}
