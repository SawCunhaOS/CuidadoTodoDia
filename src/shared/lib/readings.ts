import { cleanSignature, type Category, type Signature } from './integrity';
import { cleanMedLogs, cleanMeds, type Med, type MedLog } from './meds';
import { cleanGlucose, type Glucose } from './glucose';
import { cleanAnthro, type Anthro } from './anthro';
import { cleanPrescriptions, type Prescription } from './prescriptions';
import { returnDose } from './stock';
import { cleanQuestions, cleanVisits, type Question, type Visit } from './visits';
import { ARMS, FEELINGS, MEDS, POSITIONS, TURNO_KEYS, classifyPA, localISO, turnoOf, type Feeling, type Scheme } from './clinical';

/** One cuff reading. */
export interface Measure { sys: number; dia: number; bpm: number | null }
export interface Reading extends Measure, Partial<Signature> {
  id: string; dt: string;
  /** language-neutral keys (see clinical.ts); labels come from i18n */
  arm: string; pos: string; med: string; feelings: Feeling[]; note: string;
  /** the monitor showed its irregular-heartbeat symbol; recorded as told, never interpreted */
  irregular?: boolean;
  /** a series of 2–3 readings one minute apart; sys/dia/bpm then hold its average (seriesAverage) */
  series?: Measure[];
}
/** Chosen by the person (with their doctor); the app never infers either. SBD, Metas de controle glicêmico, Tabela 2. */
export type DiabetesMode = 'monitoring' | 'treatment';
export type ElderlyCare = 'healthy' | 'compromised' | 'veryCompromised';

/** `mrpa`: an MRPA record in progress or done (day 0 and its length); see mrpa.ts. `meds`: medicines and dose times. */
export interface Profile { id: string; name: string; birth: string; records: Reading[]; mrpa?: { start: string; days: 4 | 5 | 6 }; meds?: Med[];
  heightCm?: number; diabetesMode?: DiabetesMode; elderlyCare?: ElderlyCare;
  glucose?: Glucose[]; anthro?: Anthro[]; medLogs?: MedLog[]; annulled?: Annulled[];
  /** the person's own notes, not health entries: outside the integrity chain and never in a shared link */
  prescriptions?: Prescription[]; visits?: Visit[]; questions?: Question[] }

/** An entry taken out of every average and list but kept, signature and all, with when and why (spec §6.3). */
export interface Annulled { category: Category; record: Reading | Glucose | Anthro | MedLog; at: string; reason: string }
export interface Filters { periodo: string; turno: string; sentimento: string; faixa: string; busca: string }

export const DEFAULT_FILTERS: Filters = { periodo: '30', turno: '', sentimento: '', faixa: '', busca: '' };
/** Time plus 48 random bits: thousands of ids made in the same millisecond (a backup, a long import) never collide. */
export const uid = () => Date.now().toString(36) + Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, '0')).join('');

/** Untrusted input (storage, backups, share links) arrives as unknown and is narrowed here. */
export type Raw = Record<string, unknown>;
export const isObject = (x: unknown): x is Raw => typeof x === 'object' && x !== null && !Array.isArray(x);
export const text = (x: unknown): string => (typeof x === 'string' ? x : typeof x === 'number' ? String(x) : '');

export function validRecord(r: unknown): r is Raw & { dt: string } {
  return isObject(r) && typeof r.dt === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(r.dt)
    && Number.isFinite(Number(r.sys)) && Number.isFinite(Number(r.dia));
}

const oneOf = <T extends string>(list: readonly T[], x: unknown): T | '' => (list as readonly string[]).includes(text(x)) ? (text(x) as T) : '';

/** Same limits as the form: 50–300 / 30–200 mmHg, diastolic below systolic, 25–250 BPM or none. */
export function validMeasure(m: unknown): m is Raw {
  if (!isObject(m)) return false;
  const s = Number(m.sys), d = Number(m.dia), b = m.bpm == null || m.bpm === '' ? null : Number(m.bpm);
  return Number.isInteger(s) && s >= 50 && s <= 300 && Number.isInteger(d) && d >= 30 && d <= 200 && d < s
    && (b === null || (Number.isInteger(b) && b >= 25 && b <= 250));
}
const toMeasure = (m: Raw): Measure => ({ sys: Number(m.sys), dia: Number(m.dia), bpm: m.bpm ? Number(m.bpm) : null });

/**
 * SBC 2025, Quadro 3.1: three readings one minute apart, using the mean of the last two.
 * A series of two (older data) averages both.
 */
export const seriesUsed = (ms: Measure[]) => (ms.length >= 3 ? ms.slice(-2) : ms);
export function seriesAverage(ms: Measure[]): Measure {
  const used = seriesUsed(ms), bpms = used.map((m) => m.bpm).filter((b): b is number => !!b);
  return { sys: avg(used.map((m) => m.sys))!, dia: avg(used.map((m) => m.dia))!, bpm: avg(bpms) };
}
/** SBC 2025, Quadro 3.1: a gap above 10 mmHg between the readings used asks for another reading. */
export function seriesSpread(ms: Measure[]): boolean {
  const used = seriesUsed(ms), span = (k: 'sys' | 'dia') => Math.max(...used.map((m) => m[k])) - Math.min(...used.map((m) => m[k]));
  return used.length > 1 && (span('sys') > 10 || span('dia') > 10);
}

export function cleanRecord(r: Raw & { dt: string }): Reading {
  const series = Array.isArray(r.series) ? r.series.filter(validMeasure).map(toMeasure).slice(0, 3) : [];
  const base: Measure = series.length >= 2 ? seriesAverage(series) : toMeasure(r);
  return {
    id: text(r.id) || uid(), dt: r.dt.slice(0, 16), ...base,
    arm: oneOf(ARMS, r.arm), pos: oneOf(POSITIONS, r.pos), med: oneOf(MEDS, r.med),
    feelings: Array.isArray(r.feelings) ? r.feelings.map((f) => oneOf(FEELINGS, f)).filter((f): f is Feeling => f !== '') : [],
    note: text(r.note).slice(0, 500),
    ...(series.length >= 2 ? { series } : {}),
    ...(r.irregular === true ? { irregular: true } : {}),
    ...cleanSignature(r),
  };
}

/** An optional list from untrusted data, sorted by time; left out when empty so old profiles stay as they were. */
function list<K extends 'glucose' | 'anthro', T extends { dt: string }>(key: K, x: unknown, clean: (v: unknown) => T | null) {
  const items = (Array.isArray(x) ? x.map(clean).filter((v): v is T => !!v) : []).sort((a, b) => a.dt.localeCompare(b.dt));
  return items.length ? ({ [key]: items } as Record<K, T[]>) : {};
}

const CLEAN: Record<Category, (x: unknown) => Annulled['record'] | null> = {
  bp: (x) => (validRecord(x) ? cleanRecord(x) : null),
  glucose: cleanGlucose, anthro: cleanAnthro, medLog: (x) => cleanMedLogs([x])[0] ?? null,
};
function cleanAnnulled(x: unknown): Annulled[] {
  if (!Array.isArray(x)) return [];
  return x.filter(isObject).flatMap((a): Annulled[] => {
    const category = text(a.category) as Category, at = text(a.at);
    const record = category in CLEAN ? CLEAN[category](a.record) : null;
    return record && /^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(at) ? [{ category, record, at, reason: text(a.reason).slice(0, 200) }] : [];
  });
}

/** A profile from untrusted data, or null; invalid readings are dropped. */
export function cleanProfile(p: unknown, fallbackName = 'Perfil'): Profile | null {
  if (!isObject(p) || !Array.isArray(p.records)) return null;
  const birth = text(p.birth), m = isObject(p.mrpa) ? p.mrpa : null;
  const mrpa = m && /^\d{4}-\d\d-\d\d$/.test(text(m.start)) && [4, 5, 6].includes(Number(m.days))
    ? { start: text(m.start), days: Number(m.days) as 4 | 5 | 6 } : null;
  const meds = cleanMeds(p.meds), medLogs = cleanMedLogs(p.medLogs), h = Number(p.heightCm), annulled = cleanAnnulled(p.annulled);
  const mode: DiabetesMode | null = p.diabetesMode === 'monitoring' || p.diabetesMode === 'treatment' ? p.diabetesMode : null;
  const prescriptions = cleanPrescriptions(p.prescriptions, meds.map((x) => x.id)), visits = cleanVisits(p.visits), questions = cleanQuestions(p.questions);
  const extra = {
    ...(Number.isInteger(h) && h >= 50 && h <= 250 ? { heightCm: h } : {}),
    ...(mode ? { diabetesMode: mode } : {}),
    ...(['healthy', 'compromised', 'veryCompromised'].includes(text(p.elderlyCare)) ? { elderlyCare: text(p.elderlyCare) as ElderlyCare } : {}),
  };
  return {
    id: text(p.id) || uid(), name: text(p.name).slice(0, 40) || fallbackName,
    birth: /^\d{4}-\d\d-\d\d$/.test(birth) ? birth : '',
    records: p.records.filter(validRecord).map(cleanRecord),
    ...(mrpa ? { mrpa } : {}),
    ...(meds.length ? { meds } : {}),
    ...extra,
    ...list('glucose', p.glucose, cleanGlucose),
    ...list('anthro', p.anthro, cleanAnthro),
    ...(medLogs.length ? { medLogs } : {}),
    ...(annulled.length ? { annulled } : {}),
    ...(prescriptions.length ? { prescriptions } : {}),
    ...(visits.length ? { visits } : {}),
    ...(questions.length ? { questions } : {}),
  };
}

/** A calendar date ('YYYY-MM-DD') moved by whole days. */
export function shiftDate(date: string, days: number): string {
  const d = new Date(date + 'T12:00:00');
  d.setDate(d.getDate() + days);
  return localISO(d).slice(0, 10);
}

/** Whether a text is a real calendar date, 'YYYY-MM-DD'. */
export const isDate = (x: string) => /^\d{4}-\d\d-\d\d$/.test(x) && !isNaN(+new Date(x + 'T12:00:00')) && shiftDate(x, 0) === x;

/** First moment of the last `periodo` days (today included), or null for the whole history. */
export function periodStart(periodo: string, now: Date): string | null {
  if (periodo === 'all') return null;
  const d = new Date(now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (+periodo - 1));
  return localISO(d);
}

export function filterReadings(records: Reading[], f: Filters, sc: Scheme, now = new Date()): Reading[] {
  const text = f.busca.trim().toLowerCase();
  const min = periodStart(f.periodo, now);
  return records
    .filter((r) => (!min || r.dt >= min)
      && (!f.turno || turnoOf(r.dt) === f.turno)
      && (!f.sentimento || r.feelings.includes(f.sentimento as Feeling))
      && (!f.faixa || classifyPA(sc, r.sys, r.dia).key === f.faixa)
      && (!text || r.note.toLowerCase().includes(text)))
    .sort((a, b) => a.dt.localeCompare(b.dt));
}

function avg(a: number[]) { return a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null; }
export interface Stats { n: number; sys: number | null; dia: number | null; bpm: number | null; pam: number | null; sysMin: number | null; sysMax: number | null; diaMin: number | null; diaMax: number | null }

export function stats(rs: Reading[]): Stats {
  const s = rs.map((r) => r.sys), d = rs.map((r) => r.dia), b = rs.map((r) => r.bpm).filter((x): x is number => !!x);
  return {
    n: rs.length, sys: avg(s), dia: avg(d), bpm: avg(b), pam: avg(rs.map((r) => (r.sys + 2 * r.dia) / 3)),
    sysMin: rs.length ? Math.min(...s) : null, sysMax: rs.length ? Math.max(...s) : null,
    diaMin: rs.length ? Math.min(...d) : null, diaMax: rs.length ? Math.max(...d) : null,
  };
}
/** A group of readings averaged over a week, a month or a year; `dt` is the first day, at noon. */
export interface Bucket extends Measure { dt: string; n: number }
export type BucketUnit = 'week' | 'month' | 'year';

/** Monday of the week, the 1st of the month or 1 January, as 'YYYY-MM-DD'. */
function bucketKey(dt: string, unit: BucketUnit): string {
  if (unit === 'year') return dt.slice(0, 4) + '-01-01';
  if (unit === 'month') return dt.slice(0, 7) + '-01';
  const d = new Date(dt.slice(0, 10) + 'T12:00:00');
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return localISO(d).slice(0, 10);
}

/** Averages per week, month or year, oldest first; `rs` is sorted by date (as filterReadings returns it). */
export function bucketAverages(rs: Reading[], unit: BucketUnit): Bucket[] {
  const out: Bucket[] = [];
  let key = '', group: Reading[] = [];
  const flush = () => { if (group.length) { const s = stats(group); out.push({ dt: key + 'T12:00', n: s.n, sys: s.sys!, dia: s.dia!, bpm: s.bpm }); } };
  for (const r of rs) {
    const k = bucketKey(r.dt, unit);
    if (k !== key) { flush(); key = k; group = []; }
    group.push(r);
  }
  flush();
  return out;
}

/** The same grouping for a single value (glucose, weight), one decimal; `ps` is sorted by date. */
export function bucketValues(ps: { dt: string; value: number }[], unit: BucketUnit): { dt: string; value: number }[] {
  const groups = new Map<string, number[]>();
  for (const p of ps) { const k = bucketKey(p.dt, unit), g = groups.get(k); if (g) g.push(p.value); else groups.set(k, [p.value]); }
  return [...groups].map(([k, g]) => ({ dt: k + 'T12:00', value: Math.round((10 * g.reduce((a, b) => a + b, 0)) / g.length) / 10 }));
}

/**
 * How a chart groups its points so it stays readable and fast: every reading up to 180 days,
 * weekly averages up to two years, monthly averages beyond.
 */
export function chartUnit(rs: { dt: string }[]): 'reading' | 'week' | 'month' {
  if (rs.length < 2) return 'reading';
  const days = (+new Date(rs[rs.length - 1].dt) - +new Date(rs[0].dt)) / 864e5;
  return days > 730 ? 'month' : days > 180 ? 'week' : 'reading';
}

/**
 * The same filters over the equally long period just before the current one ("the previous 30 days");
 * null for the whole history, which has nothing before it.
 */
export function previousWindow(records: Reading[], f: Filters, sc: Scheme, now = new Date()): Reading[] | null {
  const start = periodStart(f.periodo, now);
  if (!start) return null;
  const before = new Date(now); before.setDate(before.getDate() - +f.periodo);
  return filterReadings(records, f, sc, before).filter((r) => r.dt < start);
}

/**
 * Share of readings in the scheme's reference band (severity 0), as a whole percentage; null without readings.
 * Not a treatment target: that is individual and set by the doctor (SBC 2025, chapter 5).
 */
export function inReferenceShare(rs: Reading[], sc: Scheme): number | null {
  if (!rs.length) return null;
  return Math.round((100 * rs.filter((r) => classifyPA(sc, r.sys, r.dia).sev === 0).length) / rs.length);
}

export const byTurno = (rs: Reading[]) => TURNO_KEYS.map((k) => ({ k, ...stats(rs.filter((r) => turnoOf(r.dt) === k)) }));
export const byFeeling = (rs: Reading[]) =>
  FEELINGS.map((f) => ({ k: f, ...stats(rs.filter((r) => r.feelings.includes(f))) }))
    .filter((x) => x.n).sort((a, b) => b.sys! - a.sys!);

export const dash = (x: number | null | undefined) => (x == null ? '–' : x);
/** The individual readings of a series, '128/84 · 124/82 · 126/80'; empty for a single reading. */
export const seriesText = (r: Reading) => (r.series ?? []).map((m) => `${m.sys}/${m.dia}`).join(' · ');

/** Moves an entry from its list to `annulled` (spec §6.3); a dose gives back what it took from the stock. Unknown ids change nothing. */
export function annulIn(p: Profile, category: Category, id: string, reason: string, at: string): Profile {
  const key = ({ bp: 'records', glucose: 'glucose', anthro: 'anthro', medLog: 'medLogs' } as const)[category];
  const list = (p[key] ?? []) as Annulled['record'][];
  const record = list.find((r) => r.id === id);
  if (!record) return p;
  const base = category === 'medLog' ? returnDose(p, record as MedLog) : p;
  return { ...base, [key]: list.filter((r) => r.id !== id), annulled: [...(p.annulled ?? []), { category, record, at, reason: reason.trim().slice(0, 200) }] };
}
