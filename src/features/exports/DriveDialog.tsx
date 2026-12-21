import { useState } from 'react';
import { useStore } from '@/app/store';
import { useI18n } from '@/shared/i18n';
import type { Reading } from '@/shared/lib/readings';
import { backupBlob } from './lib/backup';
import { GOOGLE_CLIENT_ID, uploadToDrive } from './lib/drive';
import { backupName, download, pdfName } from './lib/files';
import { reportBlob } from './lib/pdf';

/** Whether this browser can hand files to other apps (phones, some desktops; not Linux browsers). */
const canShareFiles = () => typeof navigator.canShare === 'function' && navigator.canShare({ files: [new File(['{}'], 'x.json', { type: 'application/json' })] });

/**
 * Paths to Google Drive, each shown only when it works here: sign in with Google (needs the site's
 * Client ID from the deploy), the device share sheet, and always download + open Drive.
 */
export function DriveDialog({ rows, periodo, onClose, onMade }: { rows: Reading[]; periodo: string; onClose: () => void; /** the backup file left the app */ onMade: () => void }) {
  const { profile } = useStore();
  const i18n = useI18n(), D = i18n.t.drive;
  const [help, setHelp] = useState('');
  const [busy, setBusy] = useState(false);
  const [shareable] = useState(canShareFiles);

  async function share(make: () => File | Promise<File>, done?: () => void) {
    try {
      const file = await make();
      if (!navigator.canShare?.({ files: [file] })) { setHelp(D.noShare); return; }
      await navigator.share({ files: [file], title: file.name });
      setHelp(D.shared); done?.();
    } catch (e) { if ((e as Error).name !== 'AbortError') setHelp((e as Error).message || D.shareFailed); }
  }
  async function upload() {
    if (location.protocol === 'file:') { setHelp(D.fileProtocol); return; }
    setBusy(true); setHelp(D.opening);
    try { setHelp(await uploadToDrive(backupName(profile), backupBlob(profile), D)); onMade(); }
    catch (e) { setHelp((e as Error).message); }
    finally { setBusy(false); }
  }

  return (
    <>
      <h2 id="dlgDriveTitle" tabIndex={-1}>{D.title}</h2>
      <div className="stack">
        {GOOGLE_CLIENT_ID ? (
          <div className="stack">
            <h3>{D.api}</h3>
            <p className="small muted">{D.apiBody}</p>
            <div className="dialog-actions dialog-actions--start">
              <button className="btn btn--primary" type="button" onClick={() => void upload()} disabled={busy} aria-busy={busy}>{D.connect}</button>
            </div>
          </div>
        ) : import.meta.env.DEV && <p className="small muted">{D.notConfigured}</p>}
        {shareable && (
        <div className="stack stack--ruled">
          <h3>{D.phone}</h3>
          <p className="small muted">{D.phoneBody}</p>
          <div className="dialog-actions dialog-actions--start">
            <button className="btn" type="button" onClick={() => void share(() => new File([backupBlob(profile)], backupName(profile), { type: 'application/json' }), onMade)}>{D.sendJson}</button>
            <button className="btn" type="button" onClick={() => void share(async () => {
              if (!rows.length) throw new Error(D.noPdf);
              return new File([await reportBlob(profile, rows, periodo, i18n)], pdfName(profile), { type: 'application/pdf' });
            })}>{D.sendPdf}</button>
          </div>
        </div>
        )}
        <div className="stack stack--ruled">
          <h3>{D.manual}</h3>
          <p className="small muted">{D.manualBody}</p>
          <div className="dialog-actions dialog-actions--start">
            {/* a link, so the new tab is never blocked as a popup; the click also downloads the backup */}
            <a className={GOOGLE_CLIENT_ID ? 'btn' : 'btn btn--primary'} href="https://drive.google.com/drive/my-drive" target="_blank" rel="noopener noreferrer"
              onClick={() => { download(backupName(profile), backupBlob(profile)); onMade(); setHelp(D.manualDone); }}>{D.manualBtn}</a>
          </div>
        </div>
        <p className="help" aria-live="polite">{help}</p>
      </div>
      <div className="dialog-actions"><button className="btn" type="button" onClick={onClose}>{D.close}</button></div>
    </>
  );
}
