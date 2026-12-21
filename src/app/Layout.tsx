import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, Outlet, ScrollRestoration, useLocation } from 'react-router';
import { useStore } from '@/app/store';
import { REPORT_ROUTE } from '@/features/exports/lib/share';
import { useReminderNotifications } from '@/features/reminders/useReminderNotifications';
import { LanguagePicker, ModeButton } from '@/features/settings/Preferences';
import { WelcomeDialog, markWelcomed, shouldWelcome } from '@/features/welcome/WelcomeDialog';
import { Dialog } from '@/shared/ui/Dialog';
import { Icon } from '@/shared/ui/Icon';
import { useI18n } from '@/shared/i18n';
import { AppBar } from './AppBar';
import { NavBar } from './NavBar';
import { NAV_ITEMS } from './navItems';
import { PanelHost } from './PanelHost';
import { RegisterHost } from './RegisterHost';
import { SiteNote } from './SiteNote';
import { Toasts } from './Toasts';
import { useSheet } from './useSheet';

/**
 * The shell of every page. One DOM for both versions, and only CSS tells them apart: the app (phone, tablet, narrow
 * window) has a top line and a bottom bar; the desktop, a sidebar. Nothing here mounts or unmounts by screen size.
 */
export function Layout() {
  const store = useStore();
  const { t } = useI18n();
  const { pathname } = useLocation();
  const { open } = useSheet();
  const [welcome, setWelcome] = useState(() => shouldWelcome(store.readOnly));
  useReminderNotifications();
  const closeWelcome = () => { markWelcomed(); setWelcome(false); };

  // each page has its own name in the tab; on a change of page, focus follows to the new title
  const page = NAV_ITEMS.find((x) => x.to === pathname);
  useEffect(() => { document.title = page && page.to !== '/' ? `${t.nav[page.label]} · Cuidado Todo Dia` : t.meta.title; }, [page, t]);
  const seen = useRef(pathname);
  useEffect(() => {
    if (seen.current === pathname) return;
    seen.current = pathname;
    document.getElementById('pageTitle')?.focus({ preventScroll: true });
  }, [pathname]);

  // a shared link only ever shows its read-only view
  if (store.readOnly && pathname !== REPORT_ROUTE) return <Navigate to={REPORT_ROUTE} replace />;

  return (
    <div className="shell" data-readonly={store.readOnly || undefined}>
      {/* a button, not an anchor: with hash routing '#main' would be read as a route */}
      <button className="btn skip" type="button" onClick={() => document.getElementById('main')?.focus()}>{t.nav.skip}</button>
      <div className="side">
        <Link className="brand" to="/"><span>Cuidado Todo Dia</span><small>{t.slogan}</small></Link>
        <AppBar />
        {!store.readOnly && <button className="btn btn--primary side__register" type="button" aria-haspopup="dialog" onClick={() => open('registrar=tipo')}><Icon name="plus" />{t.nav.register}</button>}
        {!store.readOnly && <NavBar />}
        <div className="side__foot">
          {!store.readOnly && <button className="row" type="button" aria-haspopup="dialog" onClick={() => open('painel=lembretes')}><Icon name="bell" /><span className="row__main">{t.top.reminders}</span></button>}
          <ModeButton />
          <LanguagePicker />
          {!store.readOnly && <button className="row" type="button" aria-haspopup="dialog" onClick={() => open('painel=ajustes')}><Icon name="settings" /><span className="row__main">{t.top.settingsAbout}</span></button>}
        </div>
      </div>
      <main id="main" tabIndex={-1}>
        {!store.storageOk && <p className="notice notice--alert" role="alert">{t.storageError}</p>}
        {store.storageOk && store.nearFull && <p className="notice" role="status">{t.storageNearFull}</p>}
        <Outlet />
        {pathname !== '/' && <SiteNote />}
      </main>
      {!store.readOnly && (
        <>
          <Toasts />
          <RegisterHost />
          <PanelHost onWelcome={() => setWelcome(true)} />
          <Dialog open={welcome} onClose={closeWelcome} labelledBy="dlgWelcomeTitle" dismissible={false}>
            <WelcomeDialog onClose={closeWelcome} />
          </Dialog>
        </>
      )}
      <ScrollRestoration />
    </div>
  );
}
