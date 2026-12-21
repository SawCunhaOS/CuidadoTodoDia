import { useRef, useState } from 'react';
import { useStore } from '@/app/store';
import { useI18n } from '@/shared/i18n';
import type { Reading } from '@/shared/lib/readings';
import { Dialog } from '@/shared/ui/Dialog';
import { parseBackup } from './lib/backup';
import { csvBlob } from './lib/csv';
import { csvName, download, pdfName } from './lib/files';
import { reportBlob } from './lib/pdf';
import { PASSWORD_MIN, shareSize, shareURL } from './lib/share';
import { periodStart } from '@/shared/lib/readings';
import { waURL, whatsText } from './lib/whatsapp';
import { DriveDialog } from './DriveDialog';
import { useBackup } from './useBackup';

/** A URL carries the entries compressed; past this it gets too long for browsers and messengers. */
const LINK_LIMIT = 1500;

/** Every export starts from the same filtered set; the backup is the whole active profile. */
export function ExportPanel({ rows, period, periodo }: { rows: Reading[]; period: string; periodo: string }) {
  const { profile, restoreProfile, now } = useStore();
  const backup = useBackup();
  const i18n = useI18n(), { t, f } = i18n, E = t.exports;
  const [msg, setMsg] = useState('');
  const [progress, setProgress] = useState<number | null>(null);
  const abort = useRef<AbortController | null>(null);
  const busy = progress !== null;
  const [drive, setDrive] = useState(false);
  const [withMeds, setWithMeds] = useState(false);
  const [pw, setPw] = useState('');
  const guard = () => { if (!rows.length) { setMsg(E.none); return false; } setMsg(''); return true; };
  // the report and the link also carry glucose and weight, so they work without blood pressure readings
  const min = periodStart(periodo, now) ?? '';
  const anyData = rows.length > 0 || (profile.glucose ?? []).some((g) => g.dt >= min) || (profile.anthro ?? []).some((a) => a.dt >= min);
  const guardAny = () => { if (!anyData) { setMsg(E.none); return false; } setMsg(''); return true; };

  async function pdf() {
    if (!guardAny()) return;
    abort.current = new AbortController();
    setProgress(0);
    try { download(pdfName(profile), await reportBlob(profile, rows, periodo, i18n, { onProgress: setProgress, signal: abort.current.signal })); }
    catch (e) { setMsg(e instanceof DOMException && e.name === 'AbortError' ? E.pdfCancelled : E.pdfError); }
    finally { setProgress(null); abort.current = null; }
  }
  async function link() {
    if (!guardAny()) return;
    if (shareSize(profile, rows, periodo, withMeds, now) > LINK_LIMIT) { setMsg(E.linkTooBig(LINK_LIMIT)); return; }
    if (pw && pw.length < PASSWORD_MIN) { setMsg(E.linkPasswordShort(PASSWORD_MIN)); return; }
    const { url, bundle } = await shareURL(profile, rows, periodo, withMeds, now, pw);
    try { await navigator.clipboard.writeText(url); setMsg(`${E.linkCopied(rows.length)} ${E.bundle(bundle)}${pw ? ` ${E.linkLocked}` : ''}`); }
    catch { window.prompt(`${E.linkPrompt} ${E.bundle(bundle)}`, url); }
  }
  async function restore(file: File | undefined) {
    if (!file) return;
    try { setMsg(restoreProfile(parseBackup(await file.text(), E.restoredName))); }
    catch { setMsg(E.invalidBackup); }
  }

  return (
    <div>
      <div className="exports">
        <section>
          <h2>{E.doctor}</h2>
          <p className="small muted">{E.doctorBody}</p>
          {busy && <progress className="progress" max={100} value={progress} aria-label={E.pdfProgress(progress)} />}
          <div className="actions">
            <button className="btn" type="button" onClick={() => void pdf()} disabled={busy} aria-busy={busy}>{busy ? E.pdfProgress(progress) : E.pdf}</button>
            {busy && <button className="btn btn--text" type="button" onClick={() => abort.current?.abort()}>{E.cancel}</button>}
            <button className="btn" type="button" onClick={() => guard() && download(csvName(profile), csvBlob(profile, rows, i18n))}>{E.csv}</button>
          </div>
        </section>
        <section>
          <h2>{E.share}</h2>
          <p className="small muted">{E.shareBody}</p>
          <div className="actions">
            {/* a real link, not window.open: mobile browsers and installed apps may block a scripted popup */}
            {rows.length ? (
              <a className="btn" href={waURL(whatsText(profile, rows, period, i18n))} target="_blank" rel="noopener noreferrer">{E.whatsapp}</a>
            ) : (
              <button className="btn" type="button" onClick={guard}>{E.whatsapp}</button>
            )}
            <button className="btn" type="button" onClick={() => void link()}>{E.link}</button>
          </div>
          {!!profile.meds?.length && (
            <label className="check small">
              <input type="checkbox" checked={withMeds} onChange={(e) => setWithMeds(e.target.checked)} />
              {E.linkMeds}
            </label>
          )}
          <div className="field">
            <label htmlFor="exportPw">{E.linkPassword}</label>
            <input type="password" id="exportPw" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" aria-describedby="exportPwHelp" />
            <p id="exportPwHelp" className="help">{E.linkPasswordHelp}</p>
          </div>
        </section>
        <section>
          <h2>{E.backup}</h2>
          <p className="small muted">{E.backupBody} {backup.last ? t.settings.lastBackup(f.date(backup.last)) : t.settings.noBackup}</p>
          <div className="actions">
            <button className="btn" type="button" onClick={backup.save}>{E.json}</button>
            <label className="btn" htmlFor="restoreFile">{E.restore}</label>
            <input className="visually-hidden" type="file" id="restoreFile" accept="application/json,.json" onChange={(e) => { void restore(e.target.files?.[0]); e.target.value = ''; }} />
            <button className="btn" type="button" onClick={() => setDrive(true)}>{E.drive}</button>
          </div>
        </section>
      </div>
      <p className="help" aria-live="polite">{msg}</p>
      <Dialog open={drive} onClose={() => setDrive(false)} labelledBy="dlgDriveTitle">
        <DriveDialog rows={rows} periodo={periodo} onClose={() => setDrive(false)} onMade={backup.made} />
      </Dialog>
    </div>
  );
}
