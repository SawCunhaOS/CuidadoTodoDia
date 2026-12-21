import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useStore } from '@/app/store';
import { useSheet } from '@/app/useSheet';
import { useBackup } from '@/features/exports/useBackup';
import { DoseActions } from '@/features/meds/DoseActions';
import { glue, medName } from '@/features/meds/lib/schedule';
import { useDoseLog } from '@/features/meds/useDoseLog';
import { localISO } from '@/shared/lib/clinical';
import { focusSoon } from '@/shared/lib/focus';
import type { DayDose, Dose } from '@/shared/lib/day';
import { nextDose } from '@/shared/lib/meds';
import { EXPIRES_SOON, byExpiry, daysValid } from '@/shared/lib/prescriptions';
import { shiftDate } from '@/shared/lib/readings';
import { lowStock } from '@/shared/lib/stock';
import { openQuestions, visitSoon } from '@/shared/lib/visits';
import { useI18n } from '@/shared/i18n';
import { Icon, type IconName } from '@/shared/ui/Icon';

/** Doses with no log shown one by one; the rest are one tap away. */
const SHOWN = 3;
/** From this many minutes before its time, the next dose can be logged right here. */
const SOON = 30;

/** A quiet line under the doses: something to look after that is not due at an hour. */
interface Notice { id: string; icon: IconName; text: string; /** the end of the line; a short second one on phones */ extra?: string; to?: string; actions?: ReactNode }
const NOTICES = 3;

/** "What is left": doses with no log and their buttons, then the next one, then the notices (visit, stock, prescription, backup). Nothing to say, nothing on screen. */
export function Todo({ missed }: { missed: DayDose[] }) {
  const { profile, now, say } = useStore();
  const { t, f } = useI18n(), T = t.todo;
  const { open } = useSheet();
  const { undo } = useDoseLog();
  const backup = useBackup();
  const [allNotices, setAllNotices] = useState(false);
  const nowISO = localISO(now), next = nextDose(profile.meds ?? [], profile.medLogs ?? [], now);

  const when = !next ? '' : next.days === 0 ? T.at(f.time(next.time)) : next.days === 1 ? T.tomorrow(f.time(next.time)) : T.onDay(f.date(next.date), f.time(next.time));
  const left = next && (next.minutes <= 0 ? T.now : T.inTime(next.minutes));
  // the card goes away with its dose: say what was saved and leave focus where the next one would be
  const logged = (id: string) => (text: string) => {
    say({ text, undo: () => undo(id) });
    focusSoon('todoTitle', 'pageTitle');
  };
  const card = (d: Dose, caption: string, actions = true) => (
    <li key={d.id}>
      <p id={`todo-${d.id}`}><span>{caption}</span><strong>{medName(d.med)}</strong>{d.med.dose && <span>{glue(d.med.dose)}</span>}</p>
      {actions && <DoseActions dose={d} nameId={`todo-${d.id}`} primary onLogged={logged(d.id)} />}
    </li>
  );

  const today = nowISO.slice(0, 10), visit = visitSoon(profile.visits ?? [], nowISO), asks = openQuestions(profile.questions).length;
  const visitDay = (dt: string) => { const d = dt.slice(0, 10); return d === today ? T.today : d === shiftDate(today, 1) ? T.tomorrowDay : d === shiftDate(today, 7) ? f.date(d) : f.weekdayLong(d); };
  const notices: Notice[] = [
    ...(visit ? [{ id: 'visit', icon: 'calendar' as const, to: '/consultas', text: T.visit(visit.who, T.dayAt(visitDay(visit.dt), f.time(visit.dt.slice(11, 16)))), extra: asks ? T.questions(asks) : undefined }] : []),
    ...lowStock(profile.meds ?? [], profile.medLogs ?? [], nowISO).map(({ med, days }): Notice => ({
      id: `stock-${med.id}`, icon: 'pill', to: '/medicamentos', text: days !== null ? T.stockDays(med.name, days) : med.stock?.qty ? T.stockShort(med.name) : T.stockOut(med.name),
    })),
    ...byExpiry(profile.prescriptions ?? []).filter((x) => daysValid(x, today) <= EXPIRES_SOON).map((x): Notice => ({
      id: `rx-${x.id}`, icon: 'report', to: '/medicamentos', text: t.rx.notice(daysValid(x, today)), extra: (profile.meds ?? []).filter((m) => x.medIds.includes(m.id)).map((m) => m.name).join(', ') || undefined,
    })),
    ...(backup.due ? [{
      id: 'backup', icon: 'download' as const, text: backup.due.days === null ? t.backup.never : t.backup.ago(backup.due.days),
      actions: <><button className="btn btn--text" type="button" onClick={() => { backup.save(); focusSoon('todoTitle', 'pageTitle'); }}>{t.backup.make}</button><button className="btn btn--quiet" type="button" aria-label={t.backup.later} title={t.backup.later} onClick={() => { backup.snooze(); focusSoon('todoTitle', 'pageTitle'); }}><Icon name="close" size={18} /></button></>,
    }] : []),
  ];
  const rest = notices.length - NOTICES;
  if (!missed.length && !next && !notices.length) return null;

  return (
    <section className="todo" aria-labelledby="todoTitle">
      <h2 id="todoTitle" className="visually-hidden" tabIndex={-1}>{T.title}</h2>
      {missed.length > 0 ? (
        <>
          <ul className="todo__card">
            {missed.slice(0, SHOWN).map((d) => card(d, (d.date === nowISO.slice(0, 10) ? T.missed : T.missedYesterday)(f.time(d.time))))}
            {missed.length > SHOWN && <li><button className="btn btn--text" type="button" aria-haspopup="dialog" onClick={() => open('registrar=remedio')}>{T.more(missed.length - SHOWN)}</button></li>}
          </ul>
          {next && <p className="todo__next"><Icon name="pill" /><span>{T.next(when)}, <strong>{left}</strong></span></p>}
        </>
      ) : next && (
        // nothing pending: the next dose takes the place
        <ul className="todo__card">{card(next, `${T.next(when)}, ${left}`, next.minutes <= SOON)}</ul>
      )}
      {notices.length > 0 && (
        // a short phone shows one and says how many more; CSS picks, so nothing is built twice
        <ul className="todo__notices" data-all={allNotices || undefined}>
          {notices.map((n, i) => {
            const text = <span className="notice-line__text">{glue(n.text)}{n.extra && <span className="notice-line__extra"><span className="notice-line__dot"> · </span>{glue(n.extra)}</span>}</span>;
            const rank = i >= NOTICES ? 'extra' : i ? 'second' : undefined;
            return n.to ? <li key={n.id} id={`notice-${i}`} tabIndex={-1} data-rank={rank}><Link className="notice-line" to={n.to}><Icon name={n.icon} />{text}<Icon name="chevron" size={18} /></Link></li>
              : <li key={n.id} id={`notice-${i}`} tabIndex={-1} data-rank={rank} className="notice-line"><Icon name={n.icon} />{text}{n.actions}</li>;
          })}
          {!allNotices && notices.length > 1 && (
            <li className="todo__more" data-tall={rest > 0 || undefined}>
              <button className="btn btn--text" type="button" onClick={() => { setAllNotices(true); focusSoon('notice-1'); }}>
                <span className="on-short">{T.moreNotices(notices.length - 1)}</span>{rest > 0 && <span className="on-tall">{T.moreNotices(rest)}</span>}
              </button>
            </li>
          )}
        </ul>
      )}
    </section>
  );
}
