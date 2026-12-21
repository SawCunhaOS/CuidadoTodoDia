import type { Profile } from '@/shared/lib/readings';

/* What this device knows about its backups, per profile, kept apart from the profile itself: a restored copy
   must not bring along the date of a backup made somewhere else. */
const LAST = 'cuidado:backup:', LATER = 'cuidado:backup-later:';
const EVERY = 30, SNOOZE = 7, ENOUGH = 10;

const daysBetween = (from: string, to: string) => Math.round((+new Date(to.slice(0, 10) + 'T12:00:00') - +new Date(from.slice(0, 10) + 'T12:00:00')) / 864e5);

/**
 * Whether to suggest a backup, with the days since the last one (null = never): from 10 entries on, when it was more
 * than 30 days ago, or never and the first entry is that old. "Not now" silences it for 7 days.
 */
export function backupDue(p: Profile, last: string | null, later: string | null, today: string): { days: number | null } | null {
  const dates = [...p.records, ...(p.glucose ?? []), ...(p.anthro ?? [])].map((r) => r.dt).concat((p.medLogs ?? []).map((l) => l.date));
  if (dates.length < ENOUGH || (later && daysBetween(later, today) < SNOOZE)) return null;
  const days = daysBetween(last ?? dates.reduce((a, b) => (a < b ? a : b)), today);
  return days > EVERY ? { days: last ? days : null } : null;
}

const listeners = new Set<() => void>();
export const subscribeBackup = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
const read = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* only a hint */ } listeners.forEach((l) => l()); };

export const lastBackup = (profileId: string) => read(LAST + profileId);
export const backupLater = (profileId: string) => read(LATER + profileId);
export const markBackup = (profileId: string, today: string) => write(LAST + profileId, today);
export const snoozeBackup = (profileId: string, today: string) => write(LATER + profileId, today);
