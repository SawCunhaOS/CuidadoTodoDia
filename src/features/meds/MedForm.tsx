import { useState, type SubmitEvent } from 'react';
import { useStore } from '@/app/store';
import { ForWhom } from '@/features/profiles/ForWhom';
import { field, unread } from '@/shared/lib/form';
import { useI18n } from '@/shared/i18n';
import { MED_FORMS, MED_INSTRUCTIONS, MED_PURPOSES, cleanMeds, type Med } from '@/shared/lib/meds';
import { uid } from '@/shared/lib/readings';
import { withoutMed } from '@/shared/lib/stock';
import { DateField, TimeField } from '@/shared/ui/DateField';
import { medLabel } from './lib/schedule';
import { Icon } from '@/shared/ui/Icon';

const SLOTS = [0, 1, 2, 3];
const DAYS = [1, 2, 3, 4, 5, 6, 0];

interface Props { med: Med | null; onSaved: (message: string) => void; onCancel: () => void }

/** One medicine, typed from the prescription, in three groups: what, when and how. `med` null = a new one. */
export function MedForm({ med, onSaved, onCancel }: Props) {
  const { profile, patchProfile, changeProfile } = useStore();
  const { t, f } = useI18n(), M = t.meds;
  const meds = profile.meds ?? [];
  const [error, setError] = useState<{ id: string; msg: string } | null>(null);
  const [freq, setFreq] = useState<Med['freq']>(med?.freq ?? 'daily');
  const save = (next: unknown[]) => patchProfile(profile.id, { meds: cleanMeds(next) });

  function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget), name = field(fd, 'medName').trim();
    const times = SLOTS.map((i) => field(fd, `medTime${i}`)).filter(Boolean), days = fd.getAll('medDay').map(Number);
    const start = field(fd, 'medStart'), end = field(fd, 'medEnd'), form = e.currentTarget;
    // text that is not an hour or a date would vanish with a "saved": it stops here, at its own field
    const badTime = SLOTS.map((i) => `medTime${i}`).find((k) => unread(form, k, k)), badDate = ['medStart', 'medEnd'].find((k) => unread(form, k, k));
    const err = !name ? { id: 'medName', msg: M.errName }
      : freq === 'weekdays' && !days.length ? { id: `medDay-${DAYS[0]}`, msg: M.errDays }
      : badTime ? { id: badTime, msg: t.fields.badTime }
      : freq !== 'sos' && !times.length ? { id: 'medTime0', msg: M.errTimes }
      : badDate ? { id: badDate, msg: t.fields.badDate }
      : start && end && end < start ? { id: 'medEnd', msg: M.errEnd } : null;
    if (err) { setError(err); document.getElementById(err.id)?.focus(); return; }
    const next = {
      id: med?.id ?? uid(), name, strength: field(fd, 'medStrength'), dose: field(fd, 'medDose'), form: field(fd, 'medForm'),
      freq, times, days, start, end,
      instructions: fd.getAll('medInstr'), purpose: field(fd, 'medPurpose'), active: fd.get('medActive') === 'on', stock: med?.stock,
    };
    save(med ? meds.map((m) => (m.id === med.id ? next : m)) : [...meds, next]);
    onSaved(M.saved(name));
  }

  const errorOf = (id: string) => (error?.id === id ? error.msg : undefined);
  return (
    <form className="meds-form" onSubmit={submit} noValidate aria-labelledby="sheetTitle">
      <div className="entry__head"><h2 id="sheetTitle" tabIndex={-1}>{med ? M.editTitle(med.name) : M.addNew}</h2><ForWhom /></div>
      <fieldset className="meds-form__group">
      <legend>{M.groupWhat}</legend>
      <div className="form-grid">
        <div className="field span-2">
          <label htmlFor="medName">{M.nameLabel}</label>
          <input type="text" id="medName" name="medName" list="medNames" maxLength={60} placeholder={M.namePlaceholder} defaultValue={med?.name} aria-invalid={!!errorOf('medName') || undefined} aria-describedby={errorOf('medName') && 'medName-msg'} />
          {errorOf('medName') && <p className="field__error" id="medName-msg">{M.errName}</p>}
          <datalist id="medNames">{[...new Set(meds.map((m) => m.name))].map((n) => <option key={n} value={n} />)}</datalist>
        </div>
        <div className="field">
          <label htmlFor="medStrength">{M.strength}</label>
          <input type="text" id="medStrength" name="medStrength" maxLength={30} placeholder={M.strengthPlaceholder} defaultValue={med?.strength} />
        </div>
        <div className="field">
          <label htmlFor="medForm">{M.form}</label>
          <select id="medForm" name="medForm" defaultValue={med?.form ?? ''}>
            {(['', ...MED_FORMS] as const).map((k) => <option key={k} value={k}>{M.forms[k]}</option>)}
          </select>
        </div>
        <div className="field span-2">
          <label htmlFor="medDose">{M.dose}</label>
          <input type="text" id="medDose" name="medDose" maxLength={30} placeholder={M.dosePlaceholder} defaultValue={med?.dose} />
        </div>
      </div>
      </fieldset>
      <fieldset className="meds-form__group">
      <legend>{M.groupWhen}</legend>
      <fieldset>
        <legend className="small">{M.freq}</legend>
        <div className="keys">
          {(['daily', 'weekdays', 'sos'] as const).map((k) => (
            <span className="key" key={k}>
              <input type="radio" name="medFreq" id={`medFreq-${k}`} checked={freq === k} onChange={() => setFreq(k)} />
              <label htmlFor={`medFreq-${k}`}>{M.freqs[k]}</label>
            </span>
          ))}
        </div>
      </fieldset>
      {freq === 'weekdays' && (
        <fieldset aria-describedby={errorOf('medDay-1') && 'medDay-msg'}>
          <legend className="small">{M.days}</legend>
          <div className="keys keys--chips">
            {DAYS.map((d) => (
              <span className="key" key={d}>
                <input type="checkbox" name="medDay" id={`medDay-${d}`} value={d} defaultChecked={med?.days.includes(d)} />
                <label htmlFor={`medDay-${d}`}>{f.weekday(d)}</label>
              </span>
            ))}
          </div>
          {errorOf('medDay-1') && <p className="field__error" id="medDay-msg">{M.errDays}</p>}
        </fieldset>
      )}
      {freq !== 'sos' && (
        <fieldset>
          <legend className="small">{M.times}</legend>
          <div className="form-grid form-grid--times">
            {SLOTS.map((i) => (
              <div className="field" key={i}>
                <label className="visually-hidden" htmlFor={`medTime${i}`}>{M.time(i + 1)}</label>
                <TimeField id={`medTime${i}`} name={`medTime${i}`} defaultValue={med?.times[i]} error={errorOf(`medTime${i}`)} />
              </div>
            ))}
          </div>
        </fieldset>
      )}
      <div className="form-grid">
        <div className="field span-2"><label htmlFor="medStart">{M.start}</label><DateField id="medStart" name="medStart" defaultValue={med?.start} error={errorOf('medStart')} /></div>
        <div className="field span-2"><label htmlFor="medEnd">{M.end}</label><DateField id="medEnd" name="medEnd" defaultValue={med?.end} error={errorOf('medEnd')} /></div>
      </div>
      </fieldset>
      <fieldset className="meds-form__group">
      <legend>{M.groupHow}</legend>
      <fieldset>
        <legend className="small">{M.instructions}</legend>
        <div className="keys keys--chips">
          {MED_INSTRUCTIONS.map((k) => (
            <span className="key" key={k}>
              <input type="checkbox" name="medInstr" id={`medInstr-${k}`} value={k} defaultChecked={med?.instructions.includes(k)} />
              <label htmlFor={`medInstr-${k}`}>{M.instr[k]}</label>
            </span>
          ))}
        </div>
      </fieldset>
      <div className="form-grid">
        <div className="field span-2">
          <label htmlFor="medPurpose">{M.purpose}</label>
          <select id="medPurpose" name="medPurpose" defaultValue={med?.purpose ?? ''}>
            {(['', ...MED_PURPOSES] as const).map((k) => <option key={k} value={k}>{M.purposes[k]}</option>)}
          </select>
        </div>
        <label className="check span-2"><input type="checkbox" name="medActive" defaultChecked={med ? med.active : true} /> {M.active}</label>
      </div>
      </fieldset>
      {med && <button className="btn btn--text meds-form__del" type="button" onClick={() => { if (confirm(M.confirmDel(medLabel(med)))) { changeProfile((p) => withoutMed(p, med.id)); onSaved(M.removed(med.name)); } }}>{M.del}</button>}
      <div className="form-actions">
        <button className="btn btn--primary" type="submit"><Icon name="check" />{med ? M.saveEdit : M.add}</button>
        <button className="btn" type="button" onClick={onCancel}>{t.measure.cancel}</button>
      </div>
    </form>
  );
}
