import { useStore } from '@/app/store';
import { localISO } from '@/shared/lib/clinical';
import type { Dose } from '@/shared/lib/day';
import { cleanMedLogs, type Med, type MedLog, type SkipReason } from '@/shared/lib/meds';
import { uid } from '@/shared/lib/readings';
import { useI18n } from '@/shared/i18n';

/** Writes doses to the active profile: a scheduled dose has one entry, keyed by its date and time; undoing annuls it. */
export function useDoseLog() {
  const { profile, patchProfile, annul, markSaved } = useStore();
  const { t } = useI18n();
  const put = (entry: MedLog) => {
    patchProfile(profile.id, { medLogs: cleanMedLogs([...(profile.medLogs ?? []).filter((l) => l.id !== entry.id), entry]) });
    markSaved(entry.id);
  };
  const scheduled = ({ id, med, date, time }: Dose) => ({ id, medId: med.id, medName: med.name, date, time });
  return {
    take: (d: Dose, at = localISO(new Date())) => put({ ...scheduled(d), status: 'taken', at }),
    skip: (d: Dose, reason?: SkipReason) => put({ ...scheduled(d), status: 'skipped', at: localISO(new Date()), ...(reason ? { reason } : {}) }),
    /** a dose of a "when needed" medicine, taken now */
    extra: (m: Med) => {
      const at = localISO(new Date());
      put({ id: uid(), medId: m.id, medName: m.name, date: at.slice(0, 10), time: '', status: 'extra', at });
    },
    undo: (id: string) => annul('medLog', id, t.integrity.undone),
  };
}
