import { TURNO_KEYS, turnDay, turnoOf, type Turno } from './clinical';
import type { Glucose } from './glucose';
import { dosesOn, logId, type Med, type MedLog } from './meds';
import { shiftDate, type Profile, type Reading } from './readings';

/** A scheduled dose: `id` is its log's key. */
export interface Dose { id: string; med: Med; date: string; time: string }
/** A dose placed in the day, with its log when there is one. `lastNight`: due in the night that ended this morning. */
export interface DayDose extends Dose { turno: Turno; lastNight: boolean; log?: MedLog }

export interface DayShift {
  key: Turno;
  /** the shift going on now */
  current: boolean;
  past: boolean;
  reading?: Reading; readings: number;
  glucose?: Glucose; glucoses: number;
  doses: DayDose[]; extras: MedLog[];
  /** the shift's measuring reminder, while it is still ahead and nothing was measured */
  reminder?: string;
}

/**
 * The doses of the shift day (05:00 to 04:59), in time order: 02:00 shows in the night that started the evening before,
 * while its log keeps the calendar date it always had. During the morning, the doses of the night before stay in the list
 * as `lastNight`, so one that was not logged at night still can be.
 */
export function dayDoses(meds: Med[], logs: MedLog[], nowISO: string): DayDose[] {
  const day = turnDay(nowISO), byId = new Map(logs.map((l) => [l.id, l]));
  const on = (date: string, keep: (time: string) => boolean, lastNight = false) => meds.flatMap((med) => dosesOn(med, date).filter(keep).map((time): DayDose => {
    const id = logId(med.id, date, time);
    return { id, med, date, time, turno: turnoOf(`${date}T${time}`), lastNight, log: byId.get(id) };
  }));
  const early = (t: string) => t < '05:00', morning = turnoOf(nowISO) === 'manha';
  return [
    ...(morning ? [...on(shiftDate(day, -1), (t) => t >= '18:00', true), ...on(day, early, true)] : []),
    ...on(day, (t) => !early(t)),
    ...on(shiftDate(day, 1), early),
  ].sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`));
}

/** Doses whose time has passed with no log, oldest first. */
export const missedDoses = (doses: DayDose[], nowISO: string) => doses.filter((d) => !d.log && `${d.date}T${d.time}` < nowISO);

/** The day as the organiser shows it: per shift, the latest reading of each kind, its doses and what is still ahead. */
export function buildDay(p: Profile, reminders: Record<Turno, string>, nowISO: string): DayShift[] {
  const day = turnDay(nowISO), current = TURNO_KEYS.indexOf(turnoOf(nowISO));
  const latest = <T extends { dt: string }>(list: T[] | undefined, k: Turno) => {
    const own = (list ?? []).filter((x) => turnDay(x.dt) === day && turnoOf(x.dt) === k);
    return { n: own.length, last: own.reduce<T | undefined>((a, b) => (a && a.dt > b.dt ? a : b), undefined) };
  };
  const doses = dayDoses(p.meds ?? [], p.medLogs ?? [], nowISO).filter((d) => !d.lastNight);
  const extras = (p.medLogs ?? []).filter((l) => l.status === 'extra' && turnDay(l.at) === day);
  return TURNO_KEYS.map((key, i) => {
    const bp = latest(p.records, key), g = latest(p.glucose, key);
    const ahead = i > current || (i === current && nowISO.slice(0, 10) === day && nowISO.slice(11, 16) < reminders[key]);
    return {
      key, current: i === current, past: i < current,
      reading: bp.last, readings: bp.n, glucose: g.last, glucoses: g.n,
      doses: doses.filter((d) => d.turno === key), extras: extras.filter((l) => turnoOf(l.at) === key),
      ...(!bp.last && ahead ? { reminder: reminders[key] } : {}),
    };
  });
}

/** Up to this many minutes after its time, "taken" means now; later, the app asks when. */
const GRACE = 30;
const minutes = (from: string, to: string) => Math.round((+new Date(to) - +new Date(from)) / 60_000);

/** Whether to ask when a dose was taken instead of assuming it was now. */
export const asksWhen = (d: Pick<Dose, 'date' | 'time'>, nowISO: string) => minutes(`${d.date}T${d.time}`, nowISO) > GRACE;

/**
 * The moment a typed hour means for a dose: that hour on the day closest to the scheduled time (a 22:00 dose taken
 * at 00:30 was taken the next day). Null for an hour still to come.
 */
export function takenAt(d: Pick<Dose, 'date' | 'time'>, typed: string, nowISO: string): string | null {
  if (!/^\d\d:\d\d$/.test(typed)) return null;
  const due = `${d.date}T${d.time}`, away = (at: string) => Math.abs(minutes(due, at));
  const at = [-1, 0, 1].map((n) => `${shiftDate(d.date, n)}T${typed}`).sort((a, b) => away(a) - away(b))[0];
  return at <= nowISO ? at : null;
}
