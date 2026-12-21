import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useStore } from '@/app/store';
import { useSheet } from '@/app/useSheet';
import { useBackup } from '@/features/exports/useBackup';
import { InstallButton } from '@/features/install/InstallButton';
import { useI18n } from '@/shared/i18n';
import { isPersisted } from '@/shared/lib/storage';
import { Icon } from '@/shared/ui/Icon';
import { LanguagePicker, ModeButton } from './Preferences';

/** Everything that is not daily use, each row with its current value: reminders, look, language, backup, install, about. */
export function SettingsPanel({ onWelcome }: { onWelcome: () => void }) {
  const { engine } = useStore();
  const { t, f } = useI18n(), S = t.settings;
  const { open } = useSheet();
  const { last, save } = useBackup();
  const [kept, setKept] = useState<boolean | null>(null);
  useEffect(() => { void isPersisted().then(setKept); }, []);
  const perm = 'Notification' in window ? Notification.permission : 'denied';

  return (
    <div className="settings">
      <h2 id="sheetTitle" tabIndex={-1}>{t.top.settingsAbout}</h2>
      <div className="rows">
        <button className="row" type="button" onClick={() => open('painel=lembretes')}>
          <Icon name="bell" /><span className="row__main">{t.top.reminders}</span>
          <span className="row__value">{perm === 'granted' ? S.on : perm === 'denied' ? S.blocked : S.off}</span><Icon name="chevron" size={18} />
        </button>
        <ModeButton state />
        <LanguagePicker labelled />
        <InstallButton />
        <button className="row" type="button" onClick={onWelcome}><Icon name="today" /><span className="row__main">{t.welcome.reopen}</span><Icon name="chevron" size={18} /></button>
      </div>
      <section className="settings__block" aria-labelledby="setBackup">
        <h3 id="setBackup">{S.backup}</h3>
        <p>{last ? S.lastBackup(f.date(last)) : S.noBackup}</p>
        {kept !== null && <p className="help">{kept ? S.kept : S.notKept}</p>}
        <div className="actions">
          <button className="btn" type="button" onClick={save}><Icon name="download" />{t.backup.make}</button>
          <Link className="btn btn--text" to="/exportar" replace>{S.moreExport}</Link>
        </div>
      </section>
      <section className="settings__block" aria-labelledby="setAbout">
        <h3 id="setAbout">{S.about}</h3>
        <p>{t.footer.disclaimer}</p>
        <p className="help">{t.footer.sources}</p>
        <p className="help">{t.footer.version(__APP_VERSION__)}. {t.footer.engine(engine)}</p>
        <a className="btn btn--text" href="https://github.com/SawCunhaOS/CuidadoTodoDia" target="_blank" rel="noopener noreferrer">{t.footer.code}</a>
      </section>
    </div>
  );
}
