import { useState, type SubmitEvent } from 'react';
import { useStore } from '@/app/store';
import { medName } from '@/features/meds/lib/schedule';
import { ForWhom } from '@/features/profiles/ForWhom';
import { localISO } from '@/shared/lib/clinical';
import { field } from '@/shared/lib/form';
import { cleanPrescriptions, type Prescription } from '@/shared/lib/prescriptions';
import { uid } from '@/shared/lib/readings';
import { useI18n } from '@/shared/i18n';
import { DateField } from '@/shared/ui/DateField';
import { Icon } from '@/shared/ui/Icon';

const COMMON = [30, 180, 365];
interface Props { /** null = a new one */ from: Prescription | null; /** a new prescription for the same medicines; the old one leaves the list */ renew: boolean; onSaved: (message: string) => void; onCancel: () => void }

/** Date and validity as they are on the paper. The validity starts unmarked: guessing it would give a wrong date with confidence. */
export function PrescriptionForm({ from, renew, onSaved, onCancel }: Props) {
  const { profile, now, changeProfile } = useStore();
  const { t } = useI18n(), X = t.rx;
  const kept = renew ? null : from; // renewing keeps the medicines and the note, never the date or the validity
  const [days, setDays] = useState<string>(!kept ? '' : COMMON.includes(kept.validDays) ? String(kept.validDays) : 'other');
  const [error, setError] = useState<{ id: string; msg: string } | null>(null);
  const meds = profile.meds ?? [];

  function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget), issued = field(fd, 'issued'), typed = field(fd, 'otherDays').trim(), validDays = days === 'other' ? Number(typed || NaN) : Number(days);
    const err = !issued ? { id: 'rxIssued', msg: X.errIssued } : issued > localISO(now).slice(0, 10) ? { id: 'rxIssued', msg: X.errFuture } : !days ? { id: 'rx-30', msg: X.errValid }
      : !Number.isInteger(validDays) || validDays < 1 || validDays > 730 ? { id: 'rxOther', msg: X.errDays } : null;
    if (err) { setError(err); document.getElementById(err.id)?.focus(); return; }
    const next = { id: kept?.id ?? uid(), issued, validDays, medIds: fd.getAll('rxMed'), note: field(fd, 'note') };
    changeProfile((p) => ({ ...p, prescriptions: cleanPrescriptions([next, ...(p.prescriptions ?? []).filter((r) => r.id !== from?.id)], (p.meds ?? []).map((m) => m.id)) }));
    onSaved(renew ? X.renewed : X.saved);
  }
  const err = (...ids: string[]) => error && ids.includes(error.id) && <p className="field__error" id="rxErr">{error.msg}</p>;

  return (
    <form className="entry" onSubmit={submit} noValidate aria-labelledby="sheetTitle">
      <div className="entry__head"><h2 id="sheetTitle" tabIndex={-1}>{renew ? X.renewTitle : from ? X.editTitle : X.newTitle}</h2><ForWhom /></div>
      <div className="field">
        <label htmlFor="rxIssued">{X.issued}</label>
        <DateField id="rxIssued" name="issued" defaultValue={kept?.issued ?? (renew ? localISO(now).slice(0, 10) : undefined)} error={error?.id === 'rxIssued' ? error.msg : undefined} />
      </div>
      <fieldset aria-describedby={error?.id === 'rx-30' ? 'rxErr' : 'rxHelp'}>
        <legend>{X.valid}</legend>
        <div className="keys">
          {[...COMMON.map(String), 'other'].map((d) => (
            <span className="key" key={d}>
              <input type="radio" name="valid" id={`rx-${d}`} checked={days === d} onChange={() => { setDays(d); setError(null); }} />
              <label htmlFor={`rx-${d}`}>{d === 'other' ? X.other : X.days(+d)}</label>
            </span>
          ))}
        </div>
        {err('rx-30')}
        <p className="help" id="rxHelp">{X.validHelp}</p>
      </fieldset>
      {days === 'other' && (
        <div className="field entry__single">
          <label htmlFor="rxOther">{X.otherLabel}</label>
          <input type="text" inputMode="numeric" maxLength={3} autoComplete="off" id="rxOther" name="otherDays" defaultValue={kept?.validDays} aria-invalid={error?.id === 'rxOther' || undefined} aria-describedby={error?.id === 'rxOther' ? 'rxErr' : undefined} />
          {err('rxOther')}
        </div>
      )}
      <fieldset>
        <legend>{X.meds}</legend>
        {meds.length ? meds.map((m) => <label className="check" key={m.id}><input type="checkbox" name="rxMed" value={m.id} defaultChecked={from?.medIds.includes(m.id)} /><span>{medName(m)}{m.dose && <small>{m.dose}</small>}</span></label>) : <p className="help">{X.noMeds}</p>}
      </fieldset>
      <div className="field">
        <label htmlFor="rxNote">{X.note}</label>
        <textarea id="rxNote" name="note" maxLength={200} defaultValue={from?.note} />
      </div>
      <div className="form-actions">
        <button className="btn btn--primary" type="submit"><Icon name="check" />{X.save}</button>
        <button className="btn" type="button" onClick={onCancel}>{t.measure.cancel}</button>
      </div>
    </form>
  );
}
