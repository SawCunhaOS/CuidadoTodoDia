import { useStore } from '@/app/store';
import { ProfilePicker } from '@/features/profiles/ProfilePicker';
import { ProfilesDialog } from '@/features/profiles/ProfilesDialog';
import { RemindersDialog } from '@/features/reminders/RemindersDialog';
import { SettingsPanel } from '@/features/settings/SettingsPanel';
import { useI18n } from '@/shared/i18n';
import { Icon } from '@/shared/ui/Icon';
import { SheetDialog } from './SheetDialog';
import type { Sheet } from './sheet';
import { useSheet } from './useSheet';

const PANELS: Sheet[] = ['painel=perfis', 'painel=gerenciar', 'painel=lembretes', 'painel=ajustes'];

/** The sheets that are not entries: people, reminders and settings, from any page. */
export function PanelHost({ onWelcome }: { onWelcome: () => void }) {
  const store = useStore();
  const { t } = useI18n();
  const { sheet, from, open } = useSheet();
  return (
    <SheetDialog open={!!sheet && PANELS.includes(sheet)} labelledBy="sheetTitle">
      {(close) => (
        <>
          {from && <button className="btn btn--text sheet__back" type="button" onClick={() => open(from)}><Icon name="chevron" size={18} />{from === 'painel=ajustes' ? t.top.settingsAbout : t.profiles.switchTitle}</button>}
          {sheet === 'painel=perfis' && <ProfilePicker onDone={() => close()} />}
          {sheet === 'painel=gerenciar' && <ProfilesDialog profiles={store.state.profiles} onChange={store.patchProfile} onCreate={store.createProfile} onDelete={store.deleteProfile} onSaved={() => close({ saved: true })} />}
          {sheet === 'painel=lembretes' && <RemindersDialog reminders={store.state.reminders} onChange={store.setReminders} />}
          {sheet === 'painel=ajustes' && <SettingsPanel onWelcome={() => { close(); onWelcome(); }} />}
        </>
      )}
    </SheetDialog>
  );
}
