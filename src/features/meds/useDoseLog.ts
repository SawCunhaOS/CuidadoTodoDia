import { useStore } from '@/app/store';
import { localISO } from '@/shared/lib/clinical';
import type { Dose } from '@/shared/lib/day';
import type { Med, MedLog, SkipReason } from '@/shared/lib/meds';
import { uid } from '@/shared/lib/readings';
import { putDose } from '@/shared/lib/stock';
import { useI18n } from '@/shared/i18n';

/** Writes doses to the active profile: a scheduled dose has one entry, keyed by its date and time; undoing annuls it. The stock follows. */
export function useDoseLog() {
  const { changeProfile, annul, markSaved } = useStore();
  const { t } = useI18n();
  const put = (entry: MedLog) => {
    changeProfile((p) => putDose(p, entry));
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
