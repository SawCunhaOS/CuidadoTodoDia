import { useEffect, useRef, type ReactNode, type SyntheticEvent } from 'react';
import { useBlocker, useHref, useLocation } from 'react-router';
import { useI18n } from '@/shared/i18n';
import { Dialog } from '@/shared/ui/Dialog';
import { Icon } from '@/shared/ui/Icon';
import { readSheet, type Sheet } from './sheet';
import { behind, stayInSheet, useSheet } from './useSheet';

/** `saved`: what was typed is already stored, so leaving asks nothing. */
export type CloseSheet = (opts?: { saved?: boolean }) => void;
interface Props { open: boolean; labelledBy: string; className?: string; /** see Dialog */ returnTo?: string; children: (close: CloseSheet) => ReactNode }

/** A sheet whose open state is in the URL; every way out (X, Cancel, Esc, Back) is one navigation, and a draft asks first. */
export function SheetDialog({ open, labelledBy, className, returnTo, children }: Props) {
  const { sheet, close } = useSheet();
  return (
    <Dialog open={open} onClose={close} labelledBy={labelledBy} variant="sheet" className={className} returnTo={returnTo}>
      {sheet && <SheetBody key={sheet} sheet={sheet} close={close}>{children}</SheetBody>}
    </Dialog>
  );
}

const Content = ({ render, close }: { render: Props['children']; close: CloseSheet }) => render(close);

function SheetBody({ sheet, close, children }: { sheet: Sheet; close: () => void; children: Props['children'] }) {
  const { t } = useI18n();
  const dirty = useRef(false), done = useRef(false);
  const href = useHref(useLocation());
  const blocker = useBlocker(({ currentLocation: a, nextLocation: b }) => {
    if (a.pathname === b.pathname && readSheet(b.search) === sheet) return false;
    // fields that save on blur get their chance before the sheet goes away
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    return dirty.current;
  });
  useEffect(stayInSheet, []); // Forward may bring back an entry that was left before
  // reloading or closing the tab asks too, in the browser's own words
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty.current) e.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);
  // a second tap on Save, before the sheet has gone, must not save again
  const once = (e: SyntheticEvent) => { if (done.current) { e.preventDefault(); e.stopPropagation(); } };
  const stay = () => { stayInSheet(); blocker.reset?.(); };
  const drop = () => {
    if (!behind(href)) { blocker.proceed?.(); return; }
    dirty.current = false;
    stay();
    close();
  };
  return (
    <>
      <button className="btn btn--round sheet__close" type="button" aria-label={t.today.close} onClick={close}><Icon name="close" size={22} /></button>
      {/* anything typed or picked is a draft, except in fields that save by themselves */}
      <div className="sheet__body" onClickCapture={once} onSubmitCapture={once} onInput={(e) => { if (!(e.target as HTMLElement).closest('[data-autosave]')) dirty.current = true; }}>
        <Content render={children} close={(opts) => { if (opts?.saved) { dirty.current = false; done.current = true; } close(); }} />
      </div>
      <Dialog open={blocker.state === 'blocked'} onClose={stay} labelledBy="discardTitle">
        <h2 id="discardTitle" tabIndex={-1}>{t.discard.title}</h2>
        <p>{t.discard.body}</p>
        <div className="dialog-actions">
          <button className="btn" type="button" onClick={drop}>{t.discard.drop}</button>
          <button className="btn btn--primary" type="button" onClick={stay}>{t.discard.keep}</button>
        </div>
      </Dialog>
    </>
  );
}
