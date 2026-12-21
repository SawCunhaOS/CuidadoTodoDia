import { useStore } from '@/app/store';
import { ageText, useI18n } from '@/shared/i18n';
import { Icon } from '@/shared/ui/Icon';
import { useSheet } from './useSheet';

/** Who is on screen, always by name: logging for the wrong person is the worst mistake here. One line in the app, a card in the sidebar. */
export function AppBar() {
  const { profile, age, readOnly } = useStore();
  const { t } = useI18n();
  const { open } = useSheet();
  const who = (
    <>
      <span className="avatar" aria-hidden="true">{[...profile.name.trim()][0]?.toUpperCase()}</span>
      <span className="who__name">{profile.name}<small>{age ? ageText(t, age) : t.top.ageUnknown}</small></span>
    </>
  );
  return (
    <div className="appbar">
      {readOnly ? <p className="who">{who}</p> : (
        <>
          <button className="who" type="button" aria-haspopup="dialog" aria-label={t.top.switchProfile(profile.name)} onClick={() => open('painel=perfis')}>
            {who}<Icon name="down" size={18} />
          </button>
          <button className="appbar__settings" type="button" aria-haspopup="dialog" onClick={() => open('painel=ajustes')}><Icon name="settings" size={22} />{t.top.settings}</button>
        </>
      )}
    </div>
  );
}
