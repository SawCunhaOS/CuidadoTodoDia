/**
 * Locale-aware formatting with the platform's Intl: pt-BR and es read DD/MM/AAAA, en-US reads MM/DD/YYYY.
 * Readings keep storing language-neutral 'YYYY-MM-DDTHH:mm'; only the display changes.
 */
export interface Format {
  date: (iso: string) => string;
  dateTime: (iso: string) => string;
  /** day, month and time, for chart axes */
  dayMonth: (iso: string) => string;
  /** day and month */
  dayShort: (iso: string) => string;
  /** month and year, for monthly averages */
  monthYear: (iso: string) => string;
  time: (hhmm: string) => string;
  /** weekday, day and month; in Portuguese the weekday goes without '-feira', as it is said */
  longDay: (d: Date) => string;
  /** short weekday name, 0 = Sunday */
  weekday: (d: number) => string;
  /** full weekday of a date, said as in longDay */
  weekdayLong: (iso: string) => string;
  number: (n: number) => string;
  /** typed date in this locale's order (DD/MM/AAAA or MM/DD/YYYY) to 'YYYY-MM-DD', or '' if not a real date */
  parseDate: (text: string) => string;
  /** typed time ('7:40', '0740', '7:40 PM') to 'HH:mm', or '' */
  parseTime: (text: string) => string;
  /**
   * typed number ('1.000' and '0,5' in pt-BR and es, '1,000' and '0.5' in en), NaN when empty or unclear: the other
   * separator followed by three digits could mean a thousand or one, so it is refused rather than guessed
   */
  parseNumber: (text: string) => number;
  /** whether this locale shows a 12-hour clock */
  h12: boolean;
}

const asDate = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);

export function makeFormat(locale: string): Format {
  const date = new Intl.DateTimeFormat(locale, { day: '2-digit', month: '2-digit', year: 'numeric' });
  const dayMonth = new Intl.DateTimeFormat(locale, { day: '2-digit', month: '2-digit' });
  const monthYear = new Intl.DateTimeFormat(locale, { month: '2-digit', year: 'numeric' });
  // 24h locales pad the hour (07:40); 12h locales do not (7:40 AM)
  const h12 = new Intl.DateTimeFormat(locale, { hour: 'numeric' }).resolvedOptions().hour12;
  const time = new Intl.DateTimeFormat(locale, { hour: h12 ? 'numeric' : '2-digit', minute: '2-digit' });
  const longDay = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' });
  const number = new Intl.NumberFormat(locale);
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short' });
  const weekdayLong = new Intl.DateTimeFormat(locale, { weekday: 'long' });
  const order = date.formatToParts(new Date(2000, 0, 2)).map((p) => p.type).filter((t) => t === 'day' || t === 'month' || t === 'year');
  const pad = (n: number) => String(n).padStart(2, '0');

  function parseDate(text: string): string {
    const digits = text.replace(/\D/g, '');
    const parts = /\d+\D+\d+\D+\d+/.test(text.trim()) ? (text.match(/\d+/g) ?? [])
      : digits.length === 8 ? [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)] : [];
    if (parts.length !== 3) return '';
    const v: Record<string, number> = {};
    order.forEach((k, i) => { v[k] = Number(parts[i]); });
    if (parts[order.indexOf('year')].length !== 4) return '';
    const d = new Date(Date.UTC(v.year, v.month - 1, v.day));
    if (d.getUTCFullYear() !== v.year || d.getUTCMonth() !== v.month - 1 || d.getUTCDate() !== v.day) return '';
    return `${v.year}-${pad(v.month)}-${pad(v.day)}`;
  }

  function parseTime(text: string): string {
    const m = /^(\d{1,2})(?:\s*[:h.]\s*|(?=\d{2}\b))?(\d{2})?\s*(?:([ap])\.?\s*m?\.?)?$/i.exec(text.trim());
    if (!m || (!m[2] && !m[3])) return '';
    let h = Number(m[1]);
    const min = Number(m[2] ?? 0), ap = m[3]?.toLowerCase();
    if (min > 59) return '';
    if (ap) { if (h < 1 || h > 12) return ''; h = (h % 12) + (ap === 'p' ? 12 : 0); }
    else if (h > 23) return '';
    return `${pad(h)}:${pad(min)}`;
  }

  const thousands = locale.startsWith('en') ? ',' : '.', point = thousands === ',' ? '.' : ',';
  function parseNumber(text: string): number {
    const s = text.trim();
    if (new RegExp(`^\\d{1,3}(\\${thousands}\\d{3})+(\\${point}\\d+)?$`).test(s)) return Number(s.split(thousands).join('').replace(point, '.'));
    return /^\d+([.,]\d+)?$/.test(s) && !/[.,]\d{3}$/.test(s) ? Number(s.replace(',', '.')) : NaN;
  }

  return {
    date: (iso) => date.format(asDate(iso)),
    dateTime: (iso) => `${date.format(asDate(iso))} ${time.format(asDate(iso))}`,
    dayMonth: (iso) => `${dayMonth.format(asDate(iso))} ${time.format(asDate(iso))}`,
    dayShort: (iso) => dayMonth.format(asDate(iso)),
    monthYear: (iso) => monthYear.format(asDate(iso)),
    time: (hhmm) => time.format(new Date(`2000-01-01T${hhmm}`)),
    longDay: (d) => longDay.format(d).replace('-feira', ''),
    weekday: (d) => weekday.format(new Date(2026, 10, 1 + d)), // 1 Nov 2026 is a Sunday
    weekdayLong: (iso) => weekdayLong.format(asDate(iso)).replace('-feira', ''),
    number: (n) => number.format(n),
    parseDate, parseTime, parseNumber, h12: !!h12,
  };
}
