import { ageOf } from '@/shared/lib/clinical';
import { cleanProfile, isObject, type Profile } from '@/shared/lib/readings';

/* Backup: the whole active profile, birth date included */
export function backupBlob(p: Profile): Blob {
  return new Blob([JSON.stringify({ app: 'Cuidado Todo Dia', version: 1, exportedAt: new Date().toISOString(), profile: { id: p.id, name: p.name, birth: p.birth, records: p.records, mrpa: p.mrpa, meds: p.meds, heightCm: p.heightCm, diabetesMode: p.diabetesMode, elderlyCare: p.elderlyCare, glucose: p.glucose, anthro: p.anthro, medLogs: p.medLogs, annulled: p.annulled, prescriptions: p.prescriptions, visits: p.visits, questions: p.questions } }, null, 2)], { type: 'application/json' });
}

/** Throws when the file is not a Cuidado Todo Dia backup. The profile keeps its id: the integrity chain is tied to it. */
export function parseBackup(json: string, fallbackName: string): Profile {
  const data: unknown = JSON.parse(json);
  const p = isObject(data) ? cleanProfile(data.profile, fallbackName) : null;
  if (!p) throw new Error('formato');
  return { ...p, birth: ageOf(p.birth) ? p.birth : '' };
}
