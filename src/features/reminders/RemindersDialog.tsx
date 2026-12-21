import { useState } from 'react';
import { TURNO_KEYS, type Turno } from '@/shared/lib/clinical';
import { useI18n } from '@/shared/i18n';
import { TimeField } from '@/shared/ui/DateField';
import { Icon } from '@/shared/ui/Icon';
import { installed, isIOS } from '@/features/install/InstallButton';
import { CalendarExport } from './CalendarExport';
import { reminderReach } from './lib/reach';

interface Props { reminders: Record<Turno, string>; onChange: (r: Record<Turno, string>) => void; }

type Perm = NotificationPermission | 'unsupported';

/** Permission first (nothing rings without it), then the three shift times, saved as typed; the calendar file folds below. */
export function RemindersDialog({ reminders, onChange }: Props) {
  const { t, f } = useI18n(), R = t.reminders;
  const [perm, setPerm] = useState<Perm>(() => ('Notification' in window ? Notification.permission : 'unsupported'));
  const [saved, setSaved] = useState('');
  const [reach] = useState(() => reminderReach({ notifications: 'Notification' in window, installed: installed(), ios: isIOS() }));

  function setTime(k: Turno, v: string) {
    if (!/^\d\d:\d\d$/.test(v) || v === reminders[k]) return;
    onChange({ ...reminders, [k]: v });
    setSaved(R.saved(t.turnos[k], f.time(v)));
  }

  return (
    <div className="stack" data-autosave>
      <h2 id="sheetTitle" tabIndex={-1}>{R.title}</h2>
      <div className="rem-status" data-on={perm === 'granted'} role="status">
        <Icon name="bell" />
        <p>
          <strong>{reach === 'installFirst' ? R.installFirstTitle : perm === 'granted' ? R.enabled : perm === 'unsupported' ? R.unsupported : perm === 'denied' ? R.blockedTitle : R.off}</strong>
          <span className="small">{reach === 'installFirst' ? R.reach.installFirst : perm === 'granted' ? R.reach[reach] : perm === 'unsupported' ? R.useCalendar : perm === 'denied' ? R.blocked : R.offHint}</span>
        </p>
        {perm === 'default' && reach !== 'installFirst' && (
          <button className="btn btn--primary" type="button" onClick={() => void Notification.requestPermission().then(setPerm)}>{R.enable}</button>
        )}
      </div>
      <fieldset className="rem-times">
        <legend>{R.times}</legend>
        {TURNO_KEYS.map((k) => (
          <div className="rem-time" key={k}>
            <label htmlFor={`rem-${k}`}>{t.turnos[k]}<span className="small muted">{t.turnoRange[k]}</span></label>
            <TimeField id={`rem-${k}`} defaultValue={reminders[k]} onChange={(v) => setTime(k, v)} />
          </div>
        ))}
        <p className="help" aria-live="polite">{saved || R.autosave}</p>
      </fieldset>
      <CalendarExport />
    </div>
  );
}
