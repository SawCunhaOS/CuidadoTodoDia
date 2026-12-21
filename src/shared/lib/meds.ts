import { cleanSignature, type Signature } from './integrity';
import { isObject, text, uid } from './readings';
import { cleanStock, type Stock } from './stock';

/**
 * A medicine as the person copied it from the prescription; the app never suggests a medicine, dose or change.
 * `freq`: every day, some weekdays (`days`, 0 = Sunday) or "when needed" (no fixed time).
 * `start`/`end` (optional) bound a fixed-term treatment. `active: false` keeps it in the history without reminders.
 */
export type MedFreq = 'daily' | 'weekdays' | 'sos';
export const MED_FORMS = ['tablet', 'capsule', 'drops', 'liquid', 'injection', 'inhaler', 'other'] as const;
export const MED_INSTRUCTIONS = ['fasting', 'withFood', 'bedtime', 'beforeBreakfast'] as const;
export const MED_PURPOSES = ['bp', 'glucose', 'cholesterol', 'other'] as const;
export type MedForm = (typeof MED_FORMS)[number];
export type MedInstruction = (typeof MED_INSTRUCTIONS)[number];
export type MedPurpose = (typeof MED_PURPOSES)[number];

export interface Med {
  id: string; name: string; strength: string; form?: MedForm; dose: string;
  freq: MedFreq; times: string[]; days: number[]; start?: string; end?: string;
  instructions: MedInstruction[]; purpose?: MedPurpose; active: boolean;
  /** counted only when the person asks for it (see stock.ts) */ stock?: Stock;
}

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/, DATE = /^\d{4}-\d\d-\d\d$/;
const pick = <T extends string>(v: unknown, opts: readonly T[]) => (opts as readonly string[]).includes(text(v)) ? (text(v) as T) : undefined;

export const MAX_MEDS = 30;
/** Medicines from untrusted data (backup, link). A name is required; at most MAX_MEDS. */
export function cleanMeds(x: unknown): Med[] {
  if (!Array.isArray(x)) return [];
  return x.filter(isObject).map((m): Med => {
    const freq = pick(m.freq, ['daily', 'weekdays', 'sos'] as const) ?? 'daily';
    const days = [...new Set((Array.isArray(m.days) ? m.days : []).map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort();
    const start = DATE.test(text(m.start)) ? text(m.start) : undefined, end = DATE.test(text(m.end)) ? text(m.end) : undefined;
    const form = pick(m.form, MED_FORMS), purpose = pick(m.purpose, MED_PURPOSES), stock = cleanStock(m.stock);
    return {
      id: text(m.id) || uid(), name: text(m.name).trim().slice(0, 60), strength: text(m.strength).trim().slice(0, 30),
      dose: text(m.dose).trim().slice(0, 30), ...(form ? { form } : {}),
      freq: freq === 'weekdays' && !days.length ? 'daily' : freq,
      times: freq === 'sos' ? [] : [...new Set((Array.isArray(m.times) ? m.times.map(text) : []).filter((t) => HHMM.test(t)))].sort().slice(0, 6),
      days: freq === 'weekdays' ? days : [],
      ...(start ? { start } : {}), ...(end && (!start || end >= start) ? { end } : {}),
      instructions: [...new Set((Array.isArray(m.instructions) ? m.instructions : []).map((i) => pick(i, MED_INSTRUCTIONS)).filter((i): i is MedInstruction => !!i))],
      ...(purpose ? { purpose } : {}),
      active: m.active !== false,
      ...(stock ? { stock } : {}),
    };
  }).filter((m) => m.name).slice(0, MAX_MEDS);
}

/** Times this medicine is due on a date ('YYYY-MM-DD'): none when paused, "when needed", outside its dates or on another weekday. */
export function dosesOn(m: Med, date: string): string[] {
  if (!m.active || m.freq === 'sos') return [];
  if ((m.start && date < m.start) || (m.end && date > m.end)) return [];
  if (m.freq === 'weekdays' && !m.days.includes(new Date(date + 'T12:00:00').getDay())) return [];
  return m.times;
}

/**
 * One dose as the person reported it. `time` is the scheduled 'HH:MM' (empty for an extra / when-needed dose);
 * `at` is when it was actually taken. `used` is what it took from the stock, outside the signed fields. Id: `<med>_<date>_<time>`, so a scheduled dose has at most one entry.
 */
export const SKIP_REASONS = ['forgot', 'ranOut', 'sideEffect', 'doctor'] as const;
export type SkipReason = (typeof SKIP_REASONS)[number];
export interface MedLog extends Partial<Signature> { id: string; medId: string; medName: string; date: string; time: string; status: 'taken' | 'skipped' | 'extra'; at: string; reason?: SkipReason; used?: number }

export const logId = (medId: string, date: string, time: string) => `${medId}_${date}_${time}`;

export function cleanMedLogs(x: unknown): MedLog[] {
  if (!Array.isArray(x)) return [];
  return x.filter(isObject).flatMap((l): MedLog[] => {
    const date = text(l.date), time = text(l.time), at = text(l.at), status = pick(l.status, ['taken', 'skipped', 'extra'] as const);
    const medId = text(l.medId), reason = pick(l.reason, SKIP_REASONS), used = Number(l.used);
    if (!medId || !status || !DATE.test(date) || (time && !HHMM.test(time)) || !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(at)) return [];
    if (status !== 'extra' && !time) return [];
    return [{
      id: status === 'extra' ? text(l.id) || uid() : logId(medId, date, time), medId, medName: text(l.medName).slice(0, 60),
      date, time: status === 'extra' ? '' : time, status, at, ...(status === 'skipped' && reason ? { reason } : {}),
      ...(status !== 'skipped' && used > 0 && used <= 100 ? { used } : {}),
      ...cleanSignature(l),
    }];
  }).sort((a, b) => a.at.localeCompare(b.at));
}

/**
 * Taken / expected doses between two dates (inclusive); with `nowTime`, the last day only counts doses already due.
 * Expected doses come from the medicines as they are now.
 * ponytail: a schedule edited today also rewrites the past; keep schedule versions if that ever matters to a report.
 */
export function adherence(meds: Med[], logs: MedLog[], from: string, to: string, nowTime?: string) {
  const byId = new Map(logs.map((l) => [l.id, l]));
  let expected = 0, taken = 0, skipped = 0;
  for (const d = new Date(from + 'T12:00:00'); ; d.setDate(d.getDate() + 1)) {
    const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if (date > to) break;
    for (const m of meds) for (const time of dosesOn(m, date)) {
      if (date === to && nowTime && time > nowTime) continue; // not due yet
      expected++;
      const s = byId.get(logId(m.id, date, time))?.status;
      if (s === 'taken') taken++; else if (s === 'skipped') skipped++;
    }
  }
  return { expected, taken, skipped, extra: logs.filter((l) => l.status === 'extra' && l.date >= from && l.date <= to).length, pct: expected ? Math.round((100 * taken) / expected) : null };
}

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/**
 * The next dose not yet logged (today from now on, then the next 7 days), with the minutes until it.
 * Null when nothing is scheduled.
 */
export function nextDose(meds: Med[], logs: MedLog[], now: Date) {
  const done = new Set(logs.map((l) => l.id)), hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  for (let k = 0; k <= 7; k++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + k), date = ymd(d);
    const due = meds.flatMap((m) => dosesOn(m, date).filter((t) => (k > 0 || t >= hhmm) && !done.has(logId(m.id, date, t))).map((time) => ({ med: m, time })))
      .sort((a, b) => a.time.localeCompare(b.time))[0];
    if (due) {
      const [h, mi] = due.time.split(':').map(Number);
      const minutes = Math.round((+new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, mi) - +new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), now.getMinutes())) / 60000);
      return { ...due, id: logId(due.med.id, date, due.time), date, days: k, minutes };
    }
  }
  return null;
}
