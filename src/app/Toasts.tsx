import { useLocation, useNavigate } from 'react-router';
import { useStore } from '@/app/store';
import { focusSoon } from '@/shared/lib/focus';
import { useI18n } from '@/shared/i18n';
import { Icon } from '@/shared/ui/Icon';

/**
 * What was just saved and for whom, above the bar on any page. It never leaves on a timer (older readers need longer):
 * it goes when dismissed or on another page. The low-glucose warning stays until dismissed.
 */
export function Toasts() {
  const { flash, say, profile, state, reminderFor, dismissReminder, selectProfile } = useStore();
  const { t } = useI18n();
  const { pathname } = useLocation(), navigate = useNavigate();
  const shown = flash && flash.profileId === profile.id && (flash.hypo || flash.path === `#${pathname}`) ? flash : null;
  const undo = shown?.undo;
  return (
    <div className="toasts no-print">
      {reminderFor && (
        <div className="toast" role="status">
          <Icon name="bell" size={24} /><p>{t.reminders.forPerson(reminderFor.name)}</p>
          <button className="btn btn--text" type="button" onClick={() => { selectProfile(reminderFor.id); void navigate('/'); }}>{t.reminders.openPerson}</button>
          <button className="btn btn--round" type="button" aria-label={t.today.close} onClick={() => { dismissReminder(); focusSoon('pageTitle'); }}><Icon name="close" size={18} /></button>
        </div>
      )}
      {shown?.hypo && <p className="toast toast--alert" role="alert">{t.glucose.hypoAlert}</p>}
      <div aria-live="polite">
        {shown && (
          <div className="toast">
            <Icon name="check" size={24} />
            <p>{shown.text}{state.profiles.length > 1 && <> {t.profiles.forWhom(profile.name)}.</>}</p>
            {undo && <button className="btn btn--text" type="button" onClick={() => { undo(); say(null); focusSoon('todoTitle', 'pageTitle'); }}>{t.doses.undo}</button>}
            <button className="btn btn--round" type="button" aria-label={t.today.close} onClick={() => { say(null); focusSoon('pageTitle'); }}><Icon name="close" size={18} /></button>
          </div>
        )}
      </div>
    </div>
  );
}
