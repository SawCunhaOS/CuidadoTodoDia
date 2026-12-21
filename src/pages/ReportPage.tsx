import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ReportTabs } from '@/app/ReportTabs';
import { useStore } from '@/app/store';
import { download, pdfName } from '@/features/exports/lib/files';
import { reportPdf } from '@/features/exports/lib/pdf';
import { PASSWORD_MIN, shareJSON, shareSize, shareURL } from '@/features/exports/lib/share';
import { PeriodSelect } from '@/features/history/HistoryFilters';
import { useFilteredRows, useFilters } from '@/features/history/useFilters';
import { useIntegrity } from '@/features/integrity/integrity';
import { buildReport, type ReportTable } from '@/features/report/lib/report';
import { useI18n } from '@/shared/i18n';
import { focusSoon } from '@/shared/lib/focus';
import { sha256 } from '@/shared/lib/integrity';
import { DEFAULT_FILTERS } from '@/shared/lib/readings';
import { openQuestions } from '@/shared/lib/visits';
import { Fold } from '@/shared/ui/Fold';
import { Icon } from '@/shared/ui/Icon';

const LINK_LIMIT = 1500;
/** Whether this browser can hand a file to other apps (phones; not most desktop browsers). */
const canShareFiles = () => typeof navigator.canShare === 'function' && navigator.canShare({ files: [new File(['%PDF'], 'x.pdf', { type: 'application/pdf' })] });

/**
 * The report for an appointment: no charts, its own content (`buildReport`), drawn here and in its PDF alike.
 * Only the period applies; History's filters never reach it. A shared link opens here, read-only, with its package code.
 */
export function ReportPage() {
  const { profile, readOnly, now } = useStore();
  const i18n = useI18n(), { t } = i18n, R = t.report, E = t.exports, I = t.integrity;
  const { filters, setFilters } = useFilters();
  const periodo = filters.periodo;
  const rows = useFilteredRows({ ...DEFAULT_FILTERS, periodo });
  const checks = useIntegrity();
  const [bundle, setBundle] = useState('');
  const [msg, setMsg] = useState('');
  const [progress, setProgress] = useState<number | null>(null);
  const abort = useRef<AbortController | null>(null);
  const busy = progress !== null;
  const [withMeds, setWithMeds] = useState(false);
  const [withQuestions, setWithQuestions] = useState(true);
  const hasQuestions = openQuestions(profile.questions).length > 0;
  const [pw, setPw] = useState('');
  const [shareable] = useState(canShareFiles);

  useEffect(() => { const json = readOnly ? shareJSON(location.hash) : null; if (json) void sha256(json).then((h) => setBundle(h.slice(0, 8))); }, [readOnly]);

  const report = useMemo(() => {
    const extra: [string, string][] = [];
    if (checks?.size) {
      const bad = [...checks.values()].filter((v) => v === 'mismatch').length;
      extra.push([R.integrityLabel, R.integrityValue(checks.size - bad, bad)]);
    }
    if (bundle) extra.push(['SHA-256', E.bundle(bundle)]);
    const r = buildReport(profile, rows, periodo, i18n, now, { extra, questions: withQuestions });
    // the integrity line comes with its caveat: it is not a digital signature
    return checks?.size ? { ...r, footer: `${I.note} ${r.footer}` } : r;
  }, [profile, rows, periodo, i18n, now, checks, bundle, withQuestions, R, I, E]);
  const anyData = report.sections.some((s) => !s.empty);

  async function pdf(): Promise<File | null> {
    if (!anyData) { setMsg(E.none); return null; }
    abort.current = new AbortController();
    setProgress(0); setMsg('');
    try { return new File([await reportPdf(report, { onProgress: setProgress, signal: abort.current.signal })], pdfName(profile), { type: 'application/pdf' }); }
    catch (e) { setMsg(e instanceof DOMException && e.name === 'AbortError' ? E.pdfCancelled : E.pdfError); return null; }
    finally { setProgress(null); abort.current = null; }
  }
  async function save() { const file = await pdf(); if (file) download(file.name, file); }
  async function share() {
    const file = await pdf();
    if (!file) return;
    try { await navigator.share({ files: [file], title: file.name }); }
    catch (e) { if ((e as Error).name !== 'AbortError') download(file.name, file); }
  }
  async function link() {
    if (!anyData) { setMsg(E.none); return; }
    if (shareSize(profile, rows, periodo, withMeds, now) > LINK_LIMIT) { setMsg(E.linkTooBig(LINK_LIMIT)); return; }
    if (pw && pw.length < PASSWORD_MIN) { setMsg(E.linkPasswordShort(PASSWORD_MIN)); return; }
    const { url, bundle: b } = await shareURL(profile, rows, periodo, withMeds, now, pw);
    setBundle(b);
    try { await navigator.clipboard.writeText(url); setMsg(`${E.linkCopied(rows.length)} ${E.bundle(b)}${pw ? ` ${E.linkLocked}` : ''}`); }
    catch { window.prompt(`${E.linkPrompt} ${E.bundle(b)}`, url); }
  }

  return (
    <div className="report-page">
      <ReportTabs />
      {readOnly && (
        <div className="notice notice--ro no-print">
          <p><strong>{t.readOnly.title}</strong> {t.readOnly.body}</p>
          <a className="btn" href="./">{t.readOnly.open}</a>
        </div>
      )}
      <section className="report-tools no-print" aria-label={R.actions}>
        <PeriodSelect value={periodo} onChange={(p) => setFilters({ ...filters, periodo: p })} />
        {hasQuestions && <label className="check small"><input type="checkbox" checked={withQuestions} onChange={(e) => setWithQuestions(e.target.checked)} />{R.withQuestions}</label>}
        <button className="btn btn--primary" type="button" onClick={() => void save()} disabled={busy} aria-busy={busy}><Icon name="download" />{busy ? E.pdfProgress(progress) : E.pdf}</button>
        {busy && <button className="btn" type="button" onClick={() => abort.current?.abort()}>{E.cancel}</button>}
        {shareable && <button className="btn" type="button" onClick={() => void share()} disabled={busy}><Icon name="share" />{R.sharePdf}</button>}
        <button className="btn" type="button" onClick={() => window.print()}><Icon name="print" />{t.history.print}</button>
        {!readOnly && (
          <Fold id="reportLink" label={R.linkTitle}>
            {!!profile.meds?.length && (
              <label className="check small"><input type="checkbox" checked={withMeds} onChange={(e) => setWithMeds(e.target.checked)} />{E.linkMeds}</label>
            )}
            <div className="field">
              <label htmlFor="reportPw">{E.linkPassword}</label>
              <input type="password" id="reportPw" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" aria-describedby="reportPwHelp" />
              <p id="reportPwHelp" className="help">{E.linkPasswordHelp}</p>
            </div>
            <button className="btn" type="button" onClick={() => void link()}><Icon name="link" />{E.link}</button>
          </Fold>
        )}
        <p className="help" aria-live="polite">{msg}</p>
      </section>
      <article className="report-sheet" aria-labelledby="pageTitle">
        <header className="report-sheet__head">
          <p className="report-sheet__app"><img src="./icon.svg" alt="" width="24" height="24" />Cuidado Todo Dia</p>
          <h1 id="pageTitle" tabIndex={-1}>{report.title}</h1>
          <p className="muted small no-print">{R.pageIntro}</p>
          <dl className="report-meta">
            {report.meta.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          </dl>
        </header>

        {report.sections.map((sec) => (
          <section key={sec.id} className="report-sec" aria-labelledby={`rep-${sec.id}`}>
            <h2 id={`rep-${sec.id}`}>{sec.title}</h2>
            {sec.empty ? <p className="empty">{sec.empty}</p> : (
              <>
                {sec.kpis.length > 0 && <dl className="report-kpis">{sec.kpis.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
                {sec.notes.map((n) => <p key={n} className="help">{n}</p>)}
                {sec.items && <ol className="report-items">{sec.items.map((x, i) => <li key={i}>{x}</li>)}</ol>}
                {sec.tables.map((tb, i) => (
                  <div key={i} className="report-table">
                    {tb.title && <h3>{tb.title}</h3>}
                    {tb.cut ? <p className="help">{report.cutNote}</p> : (
                      <ReportRows table={tb} all={readOnly} />
                    )}
                  </div>
                ))}
              </>
            )}
          </section>
        ))}
        <p className="report-sheet__foot small">{report.footer}</p>
      </article>
    </div>
  );
}

/** Rows a phone shows before "See all". */
const FIRST = 10;

/** One table. On a phone each row reads as a block, the latest ones first; on wider screens, on paper and in a shared link, the whole table. */
function ReportRows({ table, all }: { table: ReportTable; all: boolean }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(all), id = useId();
  const more = !open && table.rows.length > FIRST;
  return (
    <>
      <div className="table-wrap">
        <table role="table">
          <thead role="rowgroup"><tr role="row">{table.head.map((h) => <th key={h} role="columnheader" scope="col">{h}</th>)}</tr></thead>
          <tbody role="rowgroup">{table.rows.map((r, j) => <tr key={j} id={j === FIRST ? id : undefined} tabIndex={j === FIRST ? -1 : undefined} role="row" data-late={(more && j >= FIRST) || undefined}>{r.map((c, k) => <td key={k} role="cell" data-l={table.head[k]}>{c}</td>)}</tr>)}</tbody>
        </table>
      </div>
      {more && <button className="btn report-more no-print" type="button" onClick={() => { setOpen(true); focusSoon(id); }}>{t.report.seeAll(table.rows.length)}</button>}
    </>
  );
}
