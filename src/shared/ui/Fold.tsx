import { useState, type ReactNode } from 'react';
import { Icon } from './Icon';

/** A titled part that starts folded; on paper it is always open (print.css). */
export function Fold({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="fold" data-open={open}>
      <button className="fold__btn" type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>{label}<Icon name="down" /></button>
      <div className="fold__body" id={id}>{children}</div>
    </div>
  );
}
