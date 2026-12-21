import { isDate, isObject, shiftDate, text, uid } from './readings';

export interface Visit { id: string; dt: string; who: string; place: string }
/** `doneAt`: answered at the appointment; out of the open list and of the report, kept with its answer. */
export interface Question { id: string; text: string; createdAt: string; answer: string; doneAt?: string }
export const MAX_VISITS = 200, MAX_QUESTIONS = 200, QUESTION_LENGTH = 500;

const isMoment = (x: string) => /^\d{4}-\d\d-\d\dT([01]\d|2[0-3]):[0-5]\d$/.test(x) && isDate(x.slice(0, 10));

/** Appointments from untrusted data, in time order; the most recent ones when there are too many. */
export function cleanVisits(x: unknown): Visit[] {
  if (!Array.isArray(x)) return [];
  return x.filter(isObject).filter((v) => isMoment(text(v.dt)))
    .map((v): Visit => ({ id: text(v.id) || uid(), dt: text(v.dt), who: text(v.who).trim().slice(0, 60), place: text(v.place).trim().slice(0, 80) }))
    .sort((a, b) => a.dt.localeCompare(b.dt)).slice(-MAX_VISITS);
}

/** Questions from untrusted data, in the order they were written. */
export function cleanQuestions(x: unknown): Question[] {
  if (!Array.isArray(x)) return [];
  return x.filter(isObject).flatMap((q): Question[] => {
    const body = text(q.text).trim().slice(0, QUESTION_LENGTH), createdAt = text(q.createdAt), doneAt = text(q.doneAt);
    return body && isMoment(createdAt) ? [{ id: text(q.id) || uid(), text: body, createdAt, answer: text(q.answer).trim().slice(0, QUESTION_LENGTH), ...(isMoment(doneAt) ? { doneAt } : {}) }] : [];
  }).slice(0, MAX_QUESTIONS);
}

export const nextVisit = (visits: Visit[], nowISO: string) => visits.filter((v) => v.dt >= nowISO).sort((a, b) => a.dt.localeCompare(b.dt))[0] ?? null;
/** The next appointment when it is within 7 days. */
export function visitSoon(visits: Visit[], nowISO: string): Visit | null {
  const v = nextVisit(visits, nowISO);
  return v && v.dt.slice(0, 10) <= shiftDate(nowISO.slice(0, 10), 7) ? v : null;
}
export const openQuestions = (qs: Question[] | undefined) => (qs ?? []).filter((q) => !q.doneAt);
