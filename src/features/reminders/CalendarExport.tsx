import { useState } from 'react';
import { useStore } from '@/app/store';
import { TURNO_KEYS, localISO } from '@/shared/lib/clinical';
import { mrpaReport } from '@/shared/lib/mrpa';
import { useI18n } from '@/shared/i18n';
import { download } from '@/features/exports/lib/files';
import { googleLink, icsText, type IcsEvent } from './lib/ics';
import { medLabel } from '@/features/meds/lib/schedule';
import { Icon } from '@/shared/ui/Icon';

/**
 * Measuring and medicine times as a calendar file, so the phone rings with the app closed.
 * During an MRPA only morning and evening go in, for the days left. Medicine names stay out unless asked.
 */
export function CalendarExport() {
  const { profile, state, now } = useStore();
  const { t, f } = useI18n(), C = t.calendar;
  const [names, setNames] = useState(false);
  const [done, setDone] = useState(false);

  // with more than one profile each event says whose it is; the UID already keeps one person's file from replacing another's
  const many = state.profiles.length > 1, who = (title: string) => (many ? C.forWhom(profile.name, title) : title);

  function events(): IcsEvent[] {
    const start = localISO(now).slice(0, 10), id = profile.id, checklist = t.measure.guide.join('\n');
    const rep = profile.mrpa ? mrpaReport(profile.records, profile.mrpa, now) : null;
    const mrpa = rep && !rep.finished ? rep : null;
    const from = mrpa ? Math.max(mrpa.today - 1, 0) : 0, left = mrpa ? mrpa.plan.days - from : 0;
    const evs: IcsEvent[] = TURNO_KEYS.filter((k) => !mrpa || k !== 'tarde').map((k) => ({
      uid: `${id}-${k}@cuidadotododia`, time: state.reminders[k], start: mrpa ? mrpa.days[from].date : start, count: mrpa ? left : undefined,
      title: who(mrpa ? C.mrpa(t.turnos[k]) : C.measure(t.turnos[k])), description: checklist,
    }));
    for (const m of profile.meds ?? []) {
      const from = m.start && m.start > start ? m.start : start;
      if (!m.active || m.freq === 'sos' || (m.end && m.end < from)) continue;
      for (const time of m.times) {
        evs.push({ uid: `${id}-${m.id}-${time.replace(':', '')}@cuidadotododia`, time, start: from,
          byDay: m.freq === 'weekdays' ? m.days : undefined, until: m.end,
          title: who(names ? C.med(medLabel(m)) : C.medGeneric), description: C.medBody });
      }
    }
    return evs;
  }
  function build() {
    download(`cuidado-todo-dia-agenda-${localISO(now).slice(0, 10)}.ics`, new Blob([icsText(events())], { type: 'text/calendar;charset=utf-8' }));
    setDone(true);
  }

  return (
    <details className="rem-calendar">
      <summary>{C.title}<Icon name="down" /></summary>
      <div className="stack">
        <p className="small">{C.body}</p>
        <p className="small muted">{C.privacy}</p>
        {many && <p className="small">{C.perProfile}</p>}
        {!!profile.meds?.length && (
          <label className="check"><input type="checkbox" checked={names} onChange={(e) => setNames(e.target.checked)} /> {C.showNames}</label>
        )}
        <div><button className="btn" type="button" onClick={build}>{C.download}</button></div>
        <p className="help" aria-live="polite">{done ? C.done : ''}</p>
        <details>
          <summary className="small">{C.google}<Icon name="down" /></summary>
          <p className="small muted">{C.googleHint}</p>
          <ul className="small">
            {events().map((e) => (
              <li key={e.uid}><a href={googleLink(e)} target="_blank" rel="noopener noreferrer">{e.title} · {f.time(e.time)}</a></li>
            ))}
          </ul>
        </details>
      </div>
    </details>
  );
}
