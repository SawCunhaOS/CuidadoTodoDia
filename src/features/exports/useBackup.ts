import { useSyncExternalStore } from 'react';
import { useStore } from '@/app/store';
import { useI18n } from '@/shared/i18n';
import { localISO } from '@/shared/lib/clinical';
import { backupBlob } from './lib/backup';
import { backupDue, backupLater, lastBackup, markBackup, snoozeBackup, subscribeBackup } from './lib/backupStatus';
import { backupName, download, today } from './lib/files';

/** The active profile's last backup on this device, whether to suggest one, and the one-tap download. */
export function useBackup() {
  const { profile, now, say } = useStore();
  const { t } = useI18n();
  const last = useSyncExternalStore(subscribeBackup, () => lastBackup(profile.id));
  const later = useSyncExternalStore(subscribeBackup, () => backupLater(profile.id));
  return {
    last, due: backupDue(profile, last, later, localISO(now)),
    /** the file left the app: downloaded, shared or sent to Drive */
    made: () => markBackup(profile.id, today()),
    snooze: () => snoozeBackup(profile.id, today()),
    save: () => {
      download(backupName(profile), backupBlob(profile));
      markBackup(profile.id, today());
      say({ text: t.backup.done });
    },
  };
}
