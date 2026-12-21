import type { ReactNode } from 'react';
import { useStore } from '@/app/store';
import { useSheet } from '@/app/useSheet';
import { useBackup } from '@/features/exports/useBackup';
import { DoseActions } from '@/features/meds/DoseActions';
import { useDoseLog } from '@/features/meds/useDoseLog';
import { localISO } from '@/shared/lib/clinical';
import type { DayDose, Dose } from '@/shared/lib/day';
import { nextDose } from '@/shared/lib/meds';
import { useI18n } from '@/shared/i18n';
import { Icon, type IconName } from '@/shared/ui/Icon';

/** Doses with no log shown one by one; the rest are one tap away. */
const SHOWN = 3;
/** From this many minutes before its time, the next dose can be logged right here. */
const SOON = 30;

/** A quiet line under the doses: something to look after that is not due at an hour. */
interface Notice { id: string; icon: IconName; text: string; actions: ReactNode }

/** "What is left": doses with no log and their buttons, then the next one, then the notices. Nothing to say, nothing on screen. */
export function Todo({ missed }: { missed: DayDose[] }) {
  const { profile, now, say } = useStore();
  const { t, f } = useI18n(), T = t.todo;
  const { open } = useSheet();
  const { undo } = useDoseLog();
  const backup = useBackup();
  const nowISO = localISO(now), next = nextDose(profile.meds ?? [], profile.medLogs ?? [], now);

  const when = !next ? '' : next.days === 0 ? T.at(f.time(next.time)) : next.days === 1 ? T.tomorrow(f.time(next.time)) : T.onDay(f.date(next.date), f.time(next.time));
  const left = next && (next.minutes <= 0 ? T.now : T.inTime(next.minutes));
  // the card goes away with its dose: say what was saved and leave focus where the next one would be
  const logged = (id: string) => (text: string) => {
    say({ text, undo: () => undo(id) });
    requestAnimationFrame(() => (document.getElementById('todoTitle') ?? document.getElementById('pageTitle'))?.focus({ preventScroll: true }));
  };
  const card = (d: Dose, caption: string, actions = true) => (
    <li key={d.id}>
      <p id={`todo-${d.id}`}><span>{caption}</span><strong>{[d.med.name, d.med.strength].filter(Boolean).join(', ')}</strong>{d.med.dose && <span>{d.med.dose}</span>}</p>
      {actions && <DoseActions dose={d} nameId={`todo-${d.id}`} primary onLogged={logged(d.id)} />}
    </li>
  );

  const notices: Notice[] = [];
  if (backup.due) notices.push({
    id: 'backup', icon: 'download', text: backup.due.days === null ? t.backup.never : t.backup.ago(backup.due.days),
    actions: <><button className="btn btn--text" type="button" onClick={backup.save}>{t.backup.make}</button><button className="btn btn--text" type="button" onClick={backup.snooze}>{t.backup.later}</button></>,
  });
  if (!missed.length && !next && !notices.length) return null;

  return (
    <section className="todo" aria-labelledby="todoTitle">
      <h2 id="todoTitle" className="visually-hidden" tabIndex={-1}>{T.title}</h2>
      {missed.length > 0 ? (
        <>
          <ul className="todo__card">
            {missed.slice(0, SHOWN).map((d) => card(d, d.date === nowISO.slice(0, 10) ? T.missed(f.time(d.time)) : T.missedOn(f.time(d.time), f.date(d.date))))}
            {missed.length > SHOWN && <li><button className="btn btn--text" type="button" aria-haspopup="dialog" onClick={() => open('registrar=remedio')}>{T.more(missed.length - SHOWN)}</button></li>}
          </ul>
          {next && <p className="todo__next"><Icon name="pill" /><span>{T.next(when)}, <strong>{left}</strong></span></p>}
        </>
      ) : next && (
        // nothing pending: the next dose takes the place
        <ul className="todo__card">{card(next, `${T.next(when)}, ${left}`, next.minutes <= SOON)}</ul>
      )}
      {notices.length > 0 && (
        <ul className="todo__notices">
          {notices.map((n) => <li key={n.id}><Icon name={n.icon} /><p>{n.text}</p><span className="actions">{n.actions}</span></li>)}
        </ul>
      )}
    </section>
  );
}
