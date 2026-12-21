import { useStore } from '@/app/store';
import { localISO, turnDay } from '@/shared/lib/clinical';
import { dayDoses, missedDoses, type DayDose } from '@/shared/lib/day';
import { useI18n } from '@/shared/i18n';
import { DoseActions } from './DoseActions';
import { glue, medName } from './lib/schedule';
import { useDoseLog } from './useDoseLog';

/** The day's doses in time order, each marked taken or skipped, or undone; "when needed" medicines log an extra dose. */
export function TodayDoses() {
  const { profile, now } = useStore();
  const { t, f } = useI18n(), D = t.doses;
  const { extra, undo } = useDoseLog();
  const meds = (profile.meds ?? []).filter((m) => m.active), sos = meds.filter((m) => m.freq === 'sos');
  const nowISO = localISO(now), logs = profile.medLogs ?? [], all = dayDoses(meds, logs, nowISO), missed = new Set(missedDoses(all, nowISO));
  // what has no log comes first, with the filled button; what is still ahead stays quiet, so the wrong one is hard to tap
  const doses = [...missed, ...all.filter((d) => !missed.has(d))];
  const status = (d: DayDose) => (!d.log ? missed.has(d) && (d.date < nowISO.slice(0, 10) ? D.yesterday : t.today.noRecord)
    : d.log.status === 'taken' ? D.takenAt(f.time(d.log.at.slice(11, 16))) : [D.skippedLabel, d.log.reason && D.reasons[d.log.reason]].filter(Boolean).join(' · '));
  // a logged dose swaps its buttons for "Undo"; focus stays on the same dose
  const focusRow = (id: string) => requestAnimationFrame(() => document.getElementById(`dose-${id}`)?.focus());

  return (
    <>
      {!doses.length && !sos.length && <p className="empty">{D.none}</p>}
      <ul className="doses">
        {doses.map((d) => (
          <li key={d.id} id={`dose-${d.id}`} tabIndex={-1} data-quiet={(!d.log && !missed.has(d)) || undefined}>
            <p id={`name-${d.id}`}><span className="num">{f.time(d.time)}</span> <strong>{medName(d.med)}</strong><small>{[d.med.dose && glue(d.med.dose), status(d)].filter(Boolean).join(' · ')}</small></p>
            {d.log ? <button className="btn btn--text" type="button" onClick={() => { undo(d.id); focusRow(d.id); }}>{D.undo}</button>
              : <DoseActions dose={d} nameId={`name-${d.id}`} primary={missed.has(d)} quiet={!missed.has(d)} onLogged={() => focusRow(d.id)} />}
          </li>
        ))}
        {sos.map((m) => (
          <li key={m.id}>
            <p><strong>{medName(m)}</strong><small>{[m.dose && glue(m.dose), D.sos].filter(Boolean).join(' · ')}</small></p>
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
