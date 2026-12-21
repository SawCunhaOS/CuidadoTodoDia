import { useStore } from '@/app/store';
import { localISO, turnDay } from '@/shared/lib/clinical';
import { dayDoses, type DayDose } from '@/shared/lib/day';
import { useI18n } from '@/shared/i18n';
import { DoseActions } from './DoseActions';
import { medLabel } from './lib/schedule';
import { useDoseLog } from './useDoseLog';

/** The day's doses in time order, each marked taken or skipped, or undone; "when needed" medicines log an extra dose. */
export function TodayDoses() {
  const { profile, now } = useStore();
  const { t, f } = useI18n(), D = t.doses;
  const { extra, undo } = useDoseLog();
  const meds = (profile.meds ?? []).filter((m) => m.active), sos = meds.filter((m) => m.freq === 'sos');
  const nowISO = localISO(now), logs = profile.medLogs ?? [], doses = dayDoses(meds, logs, nowISO);
  const status = ({ log, lastNight }: DayDose) => (!log ? lastNight && D.lastNight
    : log.status === 'taken' ? D.takenAt(f.time(log.at.slice(11, 16))) : [D.skippedLabel, log.reason && D.reasons[log.reason]].filter(Boolean).join(' · '));
  // a logged dose swaps its buttons for "Undo"; focus stays on the same dose
  const focusRow = (id: string) => requestAnimationFrame(() => document.getElementById(`dose-${id}`)?.focus());

  return (
    <>
      {!doses.length && !sos.length && <p className="empty">{D.none}</p>}
      <ul className="doses">
        {doses.map((d) => (
          <li key={d.id} id={`dose-${d.id}`} tabIndex={-1}>
            <p id={`name-${d.id}`}><span className="num">{f.time(d.time)}</span> <strong>{medLabel(d.med)}</strong>{status(d) && <small>{status(d)}</small>}</p>
            {d.log ? <button className="btn btn--text" type="button" onClick={() => { undo(d.id); focusRow(d.id); }}>{D.undo}</button>
              : <DoseActions dose={d} nameId={`name-${d.id}`} onLogged={() => focusRow(d.id)} />}
          </li>
        ))}
        {sos.map((m) => (
          <li key={m.id}>
            <p><strong>{medLabel(m)}</strong><small>{D.sos}</small></p>
            <button className="btn" type="button" onClick={() => extra(m)}>{D.extra}</button>
            {logs.filter((l) => l.medId === m.id && l.status === 'extra' && turnDay(l.at) === turnDay(nowISO)).map((l) => (
              <p key={l.id} className="doses__extra">{D.extraAt(f.time(l.at.slice(11, 16)))} <button className="btn btn--text" type="button" onClick={() => undo(l.id)}>{D.undo}</button></p>
            ))}
          </li>
        ))}
      </ul>
      <p className="help">{D.warning}</p>
    </>
  );
}
