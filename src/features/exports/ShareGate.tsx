import { useState, type ReactNode } from 'react';
import { useI18n } from '@/shared/i18n';
import { isLocked, unlockShare } from './lib/share';

/** A password link asks for its password before the store reads it; any other visit passes straight through. */
export function ShareGate({ children }: { children: ReactNode }) {
  const { t } = useI18n(), U = t.unlock;
  const [locked, setLocked] = useState(() => isLocked(location.hash));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pw, setPw] = useState('');
  if (!locked) return children;

  async function open() {
    setBusy(true); setError('');
    if (await unlockShare(location.hash, pw)) setLocked(false);
    else { setError(U.wrong); setBusy(false); }
  }

  return (
    <main className="gate">
      <form className="notice notice--ro" onSubmit={(e) => { e.preventDefault(); void open(); }}>
        <p><strong>{U.title}</strong> {U.body}</p>
        <div className="field">
          <label htmlFor="sharePw">{U.label}</label>
          <input type="password" id="sharePw" value={pw} onChange={(e) => setPw(e.target.value)} required autoComplete="off" aria-invalid={!!error || undefined} aria-describedby="sharePwMsg" />
        </div>
        <button className="btn btn--primary" type="submit" disabled={busy} aria-busy={busy}>{busy ? U.opening : U.open}</button>
        <p id="sharePwMsg" className="help" aria-live="polite">{error}</p>
      </form>
    </main>
  );
}
