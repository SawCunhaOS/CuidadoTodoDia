import { useId, useState, type SubmitEvent } from 'react';
import { localISO } from '@/shared/lib/clinical';
import { asksWhen, takenAt, type Dose } from '@/shared/lib/day';
import { field } from '@/shared/lib/form';
import { SKIP_REASONS, type SkipReason } from '@/shared/lib/meds';
import { useI18n } from '@/shared/i18n';
import { TimeField } from '@/shared/ui/DateField';
import { Icon } from '@/shared/ui/Icon';
import { useDoseLog } from './useDoseLog';

type Step = 'pick' | 'when' | 'other' | 'skip';

/**
 * "Taken" and "Skipped" for one dose. Taken on time (up to 30 minutes late) is one tap; later, the app asks when,
 * so the log holds the hour it was taken and not the hour it was noted. It only records: no advice either way.
 */
export function DoseActions({ dose, nameId, primary, quiet, onLogged }: { dose: Dose; /** the element that names the dose */ nameId: string; primary?: boolean; /** still ahead: the second button is only a link */ quiet?: boolean; onLogged?: (text: string) => void }) {
  const { t, f } = useI18n(), D = t.doses;
  const { take, skip } = useDoseLog();
  const [step, setStep] = useState<Step>('pick');
  const [error, setError] = useState('');
  const id = useId(); // the same dose can be on the page and in the sheet over it
  const focusSoon = (el: string) => requestAnimationFrame(() => document.getElementById(el)?.focus());
  const go = (s: Step, el: string) => { setStep(s); setError(''); focusSoon(el); };

  function taken(at = localISO(new Date())) {
    take(dose, at);
    onLogged?.(D.logged(dose.med.name, f.time(at.slice(11, 16))));
  }
  function submitTime(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const typed = field(new FormData(e.currentTarget), 'at'), at = takenAt(dose, typed, localISO(new Date()));
    if (at) taken(at); else { setError(typed ? D.errWhen : t.fields.badTime); focusSoon(`${id}-time`); }
  }
  function submitSkip(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    skip(dose, (field(new FormData(e.currentTarget), 'reason') || undefined) as SkipReason | undefined);
    onLogged?.(D.loggedSkip(dose.med.name));
  }
  const cancel = <button className="btn btn--text" type="button" onClick={() => go('pick', `${id}-take`)}>{t.measure.cancel}</button>;

  if (step === 'pick') return (
    <div className="dose-actions">
      <button id={`${id}-take`} className={primary ? 'btn btn--primary' : 'btn'} type="button" aria-describedby={nameId}
        onClick={() => { if (asksWhen(dose, localISO(new Date()))) go('when', id); else taken(); }}>{primary && <Icon name="check" />}{D.taken}</button>
      <button className={quiet ? 'btn btn--text' : 'btn'} type="button" aria-describedby={nameId} onClick={() => go('skip', `${id}-reason`)}>{D.skipped}</button>
    </div>
  );
  if (step === 'skip') return (
    <form className="dose-form" data-hold onSubmit={submitSkip}>
      <div className="field">
        <label htmlFor={`${id}-reason`}>{D.reason}</label>
        <select id={`${id}-reason`} name="reason" defaultValue="">
          <option value="">{D.noReason}</option>
          {SKIP_REASONS.map((r) => <option key={r} value={r}>{D.reasons[r]}</option>)}
        </select>
      </div>
      <div className="actions"><button className="btn btn--primary" type="submit">{D.confirmSkip}</button>{cancel}</div>
    </form>
  );
  return (
    <form className="dose-form" data-hold onSubmit={submitTime} noValidate>
      <p className="dose-form__title" id={id} tabIndex={-1}>{D.when}</p>
      <div className="actions">
        <button className="btn" type="button" onClick={() => taken(`${dose.date}T${dose.time}`)}>{D.onTime(f.time(dose.time))}</button>
        <button className="btn" type="button" onClick={() => taken()}>{D.rightNow(f.time(localISO(new Date()).slice(11, 16)))}</button>
        <button className="btn" type="button" aria-expanded={step === 'other'} onClick={() => go('other', `${id}-time`)}>{D.otherTime}</button>
        {step === 'when' && cancel}
      </div>
      {step === 'other' && (
        <>
          <div className="field dose-form__time">
            <label htmlFor={`${id}-time`}>{D.otherLabel}</label>
            <TimeField id={`${id}-time`} name="at" error={error || undefined} />
          </div>
          <div className="actions"><button className="btn btn--primary" type="submit">{D.saveTime}</button>{cancel}</div>
        </>
      )}
    </form>
  );
}
