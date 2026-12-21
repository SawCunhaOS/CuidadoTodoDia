import type { I18n } from '@/shared/i18n';
import { localISO } from '@/shared/lib/clinical';
import { adherence, type Med } from '@/shared/lib/meds';
import { periodStart, type Profile } from '@/shared/lib/readings';

/** "Losartana, 50 mg, 1 comprimido", for files and confirmations */
export const medLabel = (m: Med) => [m.name, m.strength, m.dose].filter(Boolean).join(', ');

/** Keeps a number and its unit on the same line: "50 mg" never breaks in two. */
export const glue = (s: string) => s.replace(/(\d) (?=\S)/g, '$1\u00a0');
/** Name and strength, as shown on screen; the amount goes on a line of its own. */
export const medName = (m: Med) => glue([m.name, m.strength].filter(Boolean).join(', '));

/** "Seg, Qua · 08:00, 20:00 · até 20/12/2026", in the active language. */
export function medSchedule(m: Med, { t, f }: Pick<I18n, 't' | 'f'>): string {
  const M = t.meds;
  const when = m.freq === 'sos' ? M.sos : `${m.freq === 'weekdays' ? m.days.map(f.weekday).join(', ') : M.freqs.daily} · ${m.times.map(f.time).join(', ')}`;
  return [when, m.start && M.from(f.date(m.start)), m.end && M.until(f.date(m.end)), !m.active && M.paused].filter(Boolean).join(' · ');
}

/** Adherence over the period, counted from the first logged dose (before it nothing was being recorded); null without data. */
export function periodAdherence(p: Profile, periodo: string, now: Date) {
  const logs = p.medLogs ?? [];
  if (!p.meds?.length || !logs.length) return null;
  const first = logs[0].date, min = periodStart(periodo, now)?.slice(0, 10), iso = localISO(now);
  const a = adherence(p.meds, logs, min && min > first ? min : first, iso.slice(0, 10), iso.slice(11, 16));
  return a.pct === null ? null : { ...a, pct: a.pct };
}
