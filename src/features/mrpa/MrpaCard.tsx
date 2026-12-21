import { useMemo, useState } from 'react';
import { useStore } from '@/app/store';
import { MRPA, localISO, type MrpaDays } from '@/shared/lib/clinical';
import { mrpaReport } from '@/shared/lib/mrpa';
import { useI18n } from '@/shared/i18n';
import { download } from '@/features/exports/lib/files';

/**
 * MRPA asked for by the doctor: start it (day 0 = today), follow the days, download the report.
 * Hidden under 13: children need percentile tables, not this protocol.
 */
export function MrpaCard() {
  const { profile, age, now, readOnly, patchProfile } = useStore();
  const i18n = useI18n(), { t, f } = i18n, R = t.mrpa;
  const [choosing, setChoosing] = useState(false);
  const [days, setDays] = useState<MrpaDays>(5);
  const [busy, setBusy] = useState(false);
  const plan = profile.mrpa;
  const rep = useMemo(() => (plan ? mrpaReport(profile.records, plan, now) : null), [profile.records, plan, now]);
  if (readOnly || (age && age.years < 13)) return null;

  async function report() {
    if (!rep) return;
    setBusy(true);
    try {
      const { mrpaPdfBlob } = await import('./lib/mrpaPdf');
      download(`cuidado-todo-dia-mrpa-${rep.days[0].date}.pdf`, await mrpaPdfBlob(profile, rep, i18n));
    } finally { setBusy(false); }
  }

  return (
    <article className="refcard" aria-labelledby="mrpaTitle">
      <h3 id="mrpaTitle">{R.title}</h3>
      {!plan && !choosing && (
        <>
          <p className="small muted">{R.intro}</p>
          <button className="btn" type="button" onClick={() => setChoosing(true)}>{R.start}</button>
        </>
      )}
      {!plan && choosing && (
        <form data-hold onSubmit={(e) => { e.preventDefault(); patchProfile(profile.id, { mrpa: { start: localISO(now).slice(0, 10), days } }); setChoosing(false); }}>
          <fieldset>
            <legend className="small">{R.days}</legend>
            <div className="keys">
              {([4, 5, 6] as const).map((n) => (
                <span className="key" key={n}>
                  <input type="radio" name="mrpaDays" id={`mrpa-${n}`} checked={days === n} onChange={() => setDays(n)} />
                  <label htmlFor={`mrpa-${n}`}>{R.daysN(n)}</label>
                </span>
              ))}
            </div>
          </fieldset>
          <p className="small">{R.beforeStart(f.date(localISO(now).slice(0, 10)))}</p>
          <div className="form-actions">
            <button className="btn btn--primary" type="submit">{R.confirm}</button>
            <button className="btn btn--text" type="button" onClick={() => setChoosing(false)}>{R.cancel}</button>
          </div>
        </form>
      )}
      {plan && rep && (
        <>
          <p className="small muted">{rep.finished ? R.finished : rep.today ? R.progress(rep.today, plan.days) : R.beforeStart(f.date(plan.start))}</p>
          {!rep.finished && rep.today > 0 && (() => {
            const d = rep.days[rep.today - 1], ok = (ms: { excluded: boolean }[]) => ms.filter((m) => !m.excluded).length;
            return (
              <dl className="refcard__grid">
                <div><dt>{R.period.manha}</dt><dd className="num">{R.count(ok(d.manha), MRPA.perSession)}</dd></div>
                <div><dt>{R.period.noite}</dt><dd className="num">{R.count(ok(d.noite), MRPA.perSession)}</dd></div>
              </dl>
            );
          })()}
          <p className="small">{R.valid(rep.valid, rep.minValid)}</p>
          {!rep.finished && (
            <ul className="checklist small">
              {R.steps.map((s) => <li key={s}>{s}</li>)}
              <li>{R.useThree}</li>
            </ul>
          )}
          <div className="form-actions">
            <button className="btn btn--primary" type="button" disabled={busy} aria-busy={busy} onClick={() => void report()}>{busy ? R.reportBusy : R.report}</button>
            <button className="btn btn--text" type="button" onClick={() => { if (confirm(R.confirmStop)) patchProfile(profile.id, { mrpa: undefined }); }}>{R.stop}</button>
          </div>
        </>
      )}
      <p className="help">{R.source}</p>
    </article>
  );
}
