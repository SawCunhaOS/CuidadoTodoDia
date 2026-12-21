/** One reminder, daily unless `once`; `time` is 'HH:MM' in the person's own clock. */
/** `byDay`: weekdays (0 = Sunday) for a weekly event; `until`: last date, inclusive; `count`: number of days. `alarm`: when it rings (RFC 5545 duration), at the time itself by default. */
export interface IcsEvent { uid: string; title: string; description: string; time: string; start: string; count?: number; byDay?: number[]; until?: string; once?: true; alarm?: string }

const DAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
/** RFC 5545 §3.3.10; UNTIL is floating like DTSTART. */
export function rrule(e: IcsEvent): string {
  return 'RRULE:' + [e.byDay?.length ? `FREQ=WEEKLY;BYDAY=${e.byDay.map((d) => DAY[d]).join(',')}` : 'FREQ=DAILY',
    e.until && `UNTIL=${e.until.replace(/-/g, '')}T235959`, e.count && `COUNT=${e.count}`].filter(Boolean).join(';');
}
const localStamp = (date: string, time: string) => `${date.replace(/-/g, '')}T${time.replace(':', '')}00`;

/** One event as a Google Calendar template link (no sign-in, no API): opens the event filled in, for the person to save. */
export function googleLink(e: IcsEvent): string {
  const end = new Date(`${e.start}T${e.time}:00`); end.setMinutes(end.getMinutes() + 10);
  const p = (n: number) => String(n).padStart(2, '0');
  const q = new URLSearchParams({
    action: 'TEMPLATE', text: e.title, details: e.description, ...(e.once ? {} : { recur: rrule(e) }),
    dates: `${localStamp(e.start, e.time)}/${end.getFullYear()}${p(end.getMonth() + 1)}${p(end.getDate())}T${p(end.getHours())}${p(end.getMinutes())}00`,
  });
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');

/** RFC 5545 §3.1: lines longer than 75 octets continue on the next line after a space; never split a UTF-8 character. */
export function fold(line: string): string {
  const enc = new TextEncoder(), out: string[] = [];
  let cur = '', size = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (size + n > (out.length ? 74 : 75)) { out.push(cur); cur = ''; size = 0; }
    cur += ch; size += n;
  }
  return [...out, cur].join('\r\n ');
}

/**
 * Calendar file with the events and an alarm at the time of each one. Times are "floating"
 * (no time zone): the calendar shows them at that hour wherever the person is, which is what a
 * medicine or measurement time means. The same UID replaces the event when the file is imported again.
 */
export function icsText(events: IcsEvent[], now = new Date()): string {
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Cuidado Todo Dia//PT-BR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  for (const e of events) {
    lines.push('BEGIN:VEVENT', `UID:${e.uid}`, `DTSTAMP:${stamp}`,
      `DTSTART:${localStamp(e.start, e.time)}`, 'DURATION:PT10M', ...(e.once ? [] : [rrule(e)]),
      `SUMMARY:${esc(e.title)}`, `DESCRIPTION:${esc(e.description)}`, 'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(e.title)}`, `TRIGGER:${e.alarm ?? 'PT0M'}`, 'END:VALARM', 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
