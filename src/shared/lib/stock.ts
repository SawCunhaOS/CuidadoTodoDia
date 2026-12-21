import { dosesOn, logId, type Med, type MedLog } from './meds';
import { isObject, shiftDate, type Profile } from './readings';

/** What the person has of a medicine, in units of its form. `perDose` leaves at each dose; the notice starts `warnDays` before the end. */
export interface Stock { qty: number; perDose: number; warnDays: number }
export const MAX_QTY = 9999;
/** Two decimals: halves and quarters add up exactly. */
const round = (n: number) => Math.round(n * 100) / 100;
const between = (x: unknown, lo: number, hi: number): number | null => { const n = typeof x === 'number' || (typeof x === 'string' && x.trim()) ? round(Number(x)) : NaN; return n >= lo && n <= hi ? n : null; };

/** A stock from untrusted data (form, backup); undefined when the quantity or the dose makes no sense. */
export function cleanStock(x: unknown): Stock | undefined {
  if (!isObject(x)) return undefined;
  const qty = between(x.qty, 0, MAX_QTY), perDose = between(x.perDose, 0.01, 100), warn = between(x.warnDays, 1, 60);
  return qty === null || perDose === null ? undefined : { qty, perDose, warnDays: warn === null ? 7 : Math.round(warn) };
}

const setQty = (meds: Med[] | undefined, id: string, change: (qty: number, s: Stock) => number) =>
  meds?.map((m) => (m.id === id && m.stock ? { ...m, stock: { ...m.stock, qty: Math.min(MAX_QTY, Math.max(0, round(change(m.stock.qty, m.stock)))) } } : m));

/** Gives back what a dose took, when the medicine still exists and is still counted. */
export const returnDose = (p: Profile, log: MedLog): Profile => (log.used && p.meds ? { ...p, meds: setQty(p.meds, log.medId, (q) => q + log.used!) } : p);

/**
 * Logs a dose and takes it from the stock, both in the same profile. `used` is what really left (the last half pill of a
 * full dose is only half); a skipped dose takes nothing, and logging the same dose again gives back the first one.
 */
export function putDose(p: Profile, entry: MedLog): Profile {
  const before = p.medLogs?.find((l) => l.id === entry.id), base = before ? returnDose(p, before) : p;
  const stock = base.meds?.find((m) => m.id === entry.medId)?.stock;
  const used = stock && entry.status !== 'skipped' ? Math.min(stock.qty, stock.perDose) : 0;
  const { used: _old, ...log } = entry;
  return {
    ...base,
    ...(used ? { meds: setQty(base.meds, entry.medId, (q) => q - used) } : {}),
    medLogs: [...(base.medLogs ?? []).filter((l) => l.id !== entry.id), used ? { ...log, used } : log].sort((a, b) => a.at.localeCompare(b.at)),
  };
}

/**
 * What the person counted, or undefined to stop counting. A new count already includes the doses logged before it, so
 * those no longer give anything back; changing only the dose or the notice keeps them tied to the stock.
 */
export function setStock(p: Profile, medId: string, stock: Stock | undefined): Profile {
  const recounted = p.meds?.find((m) => m.id === medId)?.stock?.qty !== stock?.qty;
  return {
    ...p,
    meds: p.meds?.map((m) => { if (m.id !== medId) return m; const { stock: _old, ...rest } = m; return stock ? { ...rest, stock } : rest; }),
    ...(recounted && p.medLogs ? { medLogs: p.medLogs.map((l) => { if (l.medId !== medId || !l.used) return l; const { used: _used, ...rest } = l; return rest; }) } : {}),
  };
}

/** "Bought more": adds to what is there. */
export const addStock = (p: Profile, medId: string, qty: number): Profile => ({ ...p, meds: setQty(p.meds, medId, (q) => q + qty) });

const HORIZON = 365;
/**
 * Days until the first scheduled dose the stock cannot cover, from now on (0 = today), leaving out doses already logged.
 * Null when there is nothing to count: no stock, no fixed times, a treatment that ends first, or more than a year.
 */
export function daysLeft(m: Med, logs: MedLog[], nowISO: string): number | null {
  if (!m.stock || !m.active) return null;
  const today = nowISO.slice(0, 10), done = new Set(logs.map((l) => l.id));
  let left = m.stock.qty;
  for (let k = 0; k <= HORIZON; k++) {
    const date = shiftDate(today, k);
    for (const time of dosesOn(m, date)) {
      if (`${date}T${time}` < nowISO || done.has(logId(m.id, date, time))) continue;
      left = round(left - m.stock.perDose);
      if (left < 0) return k;
    }
  }
  return null;
}

export interface StockNotice { med: Med; /** null = there is not enough for one more dose */ days: number | null }
/** Medicines in use that ran out or are close to it, the most urgent first. */
export function lowStock(meds: Med[], logs: MedLog[], nowISO: string): StockNotice[] {
  return meds.flatMap((med): StockNotice[] => {
    if (!med.stock || !med.active || (med.end && med.end < nowISO.slice(0, 10))) return [];
    if (med.stock.qty < med.stock.perDose) return [{ med, days: null }];
    const days = daysLeft(med, logs, nowISO);
    return days !== null && days <= med.stock.warnDays ? [{ med, days }] : [];
  }).sort((a, b) => (a.days ?? -1) - (b.days ?? -1));
}

/** Removes a medicine and its mention in the prescriptions; its logged doses stay. */
export const withoutMed = (p: Profile, medId: string): Profile => ({
  ...p, meds: p.meds?.filter((m) => m.id !== medId),
  ...(p.prescriptions ? { prescriptions: p.prescriptions.map((r) => ({ ...r, medIds: r.medIds.filter((id) => id !== medId) })) } : {}),
});
