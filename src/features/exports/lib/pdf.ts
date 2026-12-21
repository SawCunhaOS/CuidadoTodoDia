import { buildReport, type Report } from '@/features/report/lib/report';
import type { I18n } from '@/shared/i18n';
import type { Profile, Reading } from '@/shared/lib/readings';

/* ponytail: colours are fixed RGB for print (jsPDF can't read CSS tokens) */
type RGB = [number, number, number];
export const PDF_RGB: Record<string, RGB> = { ink: [24, 40, 36], muted: [92, 110, 104], accent: [16, 112, 80], rule: [214, 222, 210] };

const W = 210, M = 14;

/** A4 document with the report's text, table and page-break helpers; `y` is the writing position in mm. */
export async function pdfWriter() {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const w = {
    doc, y: 18,
    text: (str: string, size = 10, color = PDF_RGB.ink, style = 'normal') => {
      doc.setFont('helvetica', style); doc.setFontSize(size); doc.setTextColor(...color);
      const lines = doc.splitTextToSize(str, W - 2 * M) as string[]; doc.text(lines, M, w.y); w.y += lines.length * size * 0.42 + 2;
    },
    table: (head: string[], body: (string | number)[][]) => {
      if (w.y > 270) { doc.addPage(); w.y = 18; }
      autoTable(doc, {
        startY: w.y, head: [head], body, margin: { left: M, right: M }, theme: 'plain',
        styles: { fontSize: 8.5, textColor: PDF_RGB.ink, lineColor: PDF_RGB.rule, lineWidth: 0.1 },
        headStyles: { fillColor: [255, 255, 255], textColor: PDF_RGB.muted, fontStyle: 'bold' },
      });
      w.y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
    },
    room: (h: number) => { if (w.y + h > 285) { doc.addPage(); w.y = 18; } },
    heading: (str: string) => { w.text(str, 12, PDF_RGB.accent, 'bold'); },
  };
  return w;
}

const CHUNK = 500;
export interface PdfOptions { onProgress?: (pct: number) => void; signal?: AbortSignal }

/** Lets the page paint and respond between batches; throws when the user cancelled. */
async function breathe(signal?: AbortSignal) {
  await new Promise((r) => setTimeout(r, 0));
  if (signal?.aborted) throw new DOMException('cancelled', 'AbortError');
}

/**
 * The Report page as a PDF: the same header, sections, figures, notes and tables, in the same order.
 * jsPDF loads only when asked; long tables go in batches so ten years never freeze the page.
 */
export async function reportPdf(r: Report, { onProgress, signal }: PdfOptions = {}): Promise<Blob> {
  onProgress?.(0);
  const w = await pdfWriter(), { doc, text, table, room, heading } = w;
  text('Cuidado Todo Dia', 9.5, PDF_RGB.accent, 'bold');
  text(r.title, 16, PDF_RGB.ink, 'bold');
  text(r.meta.map(([k, v]) => `${k}: ${v}`).join('\n'), 9.5, PDF_RGB.muted);
  const total = r.sections.reduce((n, s) => n + s.tables.reduce((m, x) => m + x.rows.length, 0), 0) || 1;
  let done = 0;
  for (const sec of r.sections) {
    room(40); w.y += 4; text(sec.title, 14, PDF_RGB.ink, 'bold');
    if (sec.empty) { text(sec.empty, 9.5, PDF_RGB.muted); continue; }
    if (sec.kpis.length) table(sec.kpis.map(([k]) => k), [sec.kpis.map(([, v]) => v)]);
    for (const n of sec.notes) text(n, 8.5, PDF_RGB.muted);
    sec.items?.forEach((x, i) => { room(12); text(`${i + 1}. ${x}`, 10); });
    for (const tb of sec.tables) {
      room(30);
      if (tb.title) heading(tb.title);
      if (tb.cut) { text(r.cutNote, 9.5, PDF_RGB.muted); continue; }
      // one table per batch; each later batch starts a new page so its header sits on top
      for (let i = 0; i < tb.rows.length; i += CHUNK) {
        if (i) { doc.addPage(); w.y = 18; }
        table(tb.head, tb.rows.slice(i, i + CHUNK));
        done += Math.min(CHUNK, tb.rows.length - i);
        onProgress?.(Math.round((95 * done) / total));
        await breathe(signal);
      }
    }
  }
  room(16);
  text(r.footer, 8.5, PDF_RGB.muted);
  const blob = doc.output('blob');
  onProgress?.(100);
  return blob;
}

/** The report of a period as a PDF, from the blood-pressure readings already filtered by the caller. */
export const reportBlob = (p: Profile, bp: Reading[], periodo: string, i18n: I18n, opt: PdfOptions = {}) =>
  reportPdf(buildReport(p, bp, periodo, i18n, new Date()), opt);
