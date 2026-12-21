import { isDate, isObject, shiftDate, text, uid } from './readings';

/** A paper prescription: when it was written, for how many days it is good and which medicines it covers. */
export interface Prescription { id: string; issued: string; validDays: number; medIds: string[]; note: string }
export const MAX_PRESCRIPTIONS = 30;
/** From this many days before the end, it shows on Today. */
export const EXPIRES_SOON = 15;

/** Prescriptions from untrusted data; ids of medicines that are not in the profile are dropped. */
export function cleanPrescriptions(x: unknown, medIds: string[]): Prescription[] {
  if (!Array.isArray(x)) return [];
  return x.filter(isObject).flatMap((r): Prescription[] => {
    const issued = text(r.issued), validDays = Number(r.validDays);
    if (!isDate(issued) || !Number.isInteger(validDays) || validDays < 1 || validDays > 730) return [];
    const ids = Array.isArray(r.medIds) ? r.medIds.map(text) : [];
    return [{ id: text(r.id) || uid(), issued, validDays, medIds: medIds.filter((id) => ids.includes(id)), note: text(r.note).trim().slice(0, 200) }];
  }).slice(0, MAX_PRESCRIPTIONS);
}

/** The last day it is good for, inclusive. */
export const expiresOn = (r: Pick<Prescription, 'issued' | 'validDays'>) => shiftDate(r.issued, r.validDays);
const dayNumber = (date: string) => Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)) / 864e5;
/** Days still good: 0 on the last day, negative once expired. */
export const daysValid = (r: Pick<Prescription, 'issued' | 'validDays'>, today: string) => dayNumber(expiresOn(r)) - dayNumber(today);
/** Soonest to expire first. */
export const byExpiry = (rs: Prescription[]) => [...rs].sort((a, b) => expiresOn(a).localeCompare(expiresOn(b)));

/** Day of the calendar reminder, 15 days before the end; null when that day has passed. */
export function reminderDay(r: Pick<Prescription, 'issued' | 'validDays'>, today: string): string | null {
  const day = shiftDate(expiresOn(r), -EXPIRES_SOON);
  return day > today ? day : null;
}
