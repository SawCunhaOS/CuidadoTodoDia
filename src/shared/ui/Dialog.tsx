import { useEffect, useRef, type ReactNode, type SyntheticEvent } from 'react';
import { focusSoon } from '@/shared/lib/focus';

interface Props {
  open: boolean; labelledBy: string; children: ReactNode; className?: string;
  /** asked to close (Esc, Android Back): the caller decides, so typed input can be protected */ onClose: () => void;
  /** where focus goes when what opened it left the page with the action (a removed item): an id */ returnTo?: string;
  /** `sheet`: from the bottom on phones and tablets, a side panel on desktop (CSS only) */ variant?: 'center' | 'sheet';
  /** false: Esc does not close it (the first-visit profile) */ dismissible?: boolean;
}

/** Native <dialog> driven by a boolean: focus trap, inert page and backdrop come from the platform. Always modal. */
export function Dialog({ open, onClose, labelledBy, children, className, variant = 'center', returnTo = 'pageTitle', dismissible = true }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    if (!open) {
      if (!d.open) return;
      d.close();
      requestAnimationFrame(() => { if (document.activeElement === document.body) focusSoon(returnTo, 'pageTitle'); });
      return;
    }
    if (!d.open) d.showModal();
    // showModal focuses the first control; a focusable title (tabIndex -1) is read first instead
    document.getElementById(labelledBy)?.focus();
  }, [open, labelledBy, returnTo]);

  const ask = () => { if (dismissible) onClose(); };
  // cancel and close also bubble up from file inputs and nested dialogs
  const own = (e: SyntheticEvent) => e.target === e.currentTarget;
  return (
    // the title only exists while open, so the reference does too
    <dialog ref={ref} className={className} data-variant={variant} aria-labelledby={open ? labelledBy : undefined}
      onCancel={(e) => { if (own(e)) { e.preventDefault(); ask(); } }}
      // the browser may close it on its own (Back pressed twice on Android): show it again and go through the same question
      onClose={(e) => { if (own(e) && open) { ref.current?.showModal(); ask(); } }}>
      {open && children}
    </dialog>
  );
}
