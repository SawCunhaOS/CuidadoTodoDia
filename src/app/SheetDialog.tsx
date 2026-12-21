import { useEffect, useRef, type ReactNode } from 'react';
import { useBlocker } from 'react-router';
import { useI18n } from '@/shared/i18n';
import { Dialog } from '@/shared/ui/Dialog';
import { Icon } from '@/shared/ui/Icon';
import { readSheet, type Sheet } from './sheet';
import { stayInSheet, useSheet } from './useSheet';

/** `saved`: what was typed is already stored, so leaving asks nothing. */
export type CloseSheet = (opts?: { saved?: boolean }) => void;
interface Props { open: boolean; labelledBy: string; className?: string; children: (close: CloseSheet) => ReactNode }

/** A sheet whose open state is in the URL; every way out (X, Cancel, Esc, Back) is one navigation, and a draft asks first. */
export function SheetDialog({ open, labelledBy, className, children }: Props) {
  const { sheet, close } = useSheet();
  return (
    <Dialog open={open} onClose={close} labelledBy={labelledBy} variant="sheet" className={className}>
      {sheet && <SheetBody key={sheet} sheet={sheet} close={close}>{children}</SheetBody>}
    </Dialog>
  );
}

const Content = ({ render, close }: { render: Props['children']; close: CloseSheet }) => render(close);

function SheetBody({ sheet, close, children }: { sheet: Sheet; close: () => void; children: Props['children'] }) {
  const { t } = useI18n();
  const dirty = useRef(false);
  const blocker = useBlocker(({ currentLocation: a, nextLocation: b }) => {
    if (a.pathname === b.pathname && readSheet(b.search) === sheet) return false;
    // fields that save on blur get their chance before the sheet goes away
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    return dirty.current;
  });
  useEffect(stayInSheet, []); // Forward may bring back an entry that was left before
  const stay = () => { stayInSheet(); blocker.reset?.(); };
  return (
    <>
      <button className="btn btn--round sheet__close" type="button" aria-label={t.today.close} onClick={close}><Icon name="close" size={22} /></button>
      {/* anything typed or picked is a draft, except in fields that save by themselves */}
      <div className="sheet__body" onInput={(e) => { if (!(e.target as HTMLElement).closest('[data-autosave]')) dirty.current = true; }}>
        <Content render={children} close={(opts) => { if (opts?.saved) dirty.current = false; close(); }} />
      </div>
      <Dialog open={blocker.state === 'blocked'} onClose={stay} labelledBy="discardTitle">
        <h2 id="discardTitle" tabIndex={-1}>{t.discard.title}</h2>
        <p>{t.discard.body}</p>
        <div className="dialog-actions">
          <button className="btn" type="button" onClick={() => blocker.proceed?.()}>{t.discard.drop}</button>
          <button className="btn btn--primary" type="button" onClick={stay}>{t.discard.keep}</button>
        </div>
      </Dialog>
    </>
  );
}
