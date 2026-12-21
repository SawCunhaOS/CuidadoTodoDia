import { useState, type SubmitEvent } from 'react';
import { useStore } from '@/app/store';
import { localISO } from '@/shared/lib/clinical';
import { field } from '@/shared/lib/form';
import { classifyGlucose, cleanGlucose, GLUCOSE_TAGS, MOMENTS, targetGroup } from '@/shared/lib/glucose';
import { uid } from '@/shared/lib/readings';
import { ForWhom } from '@/features/profiles/ForWhom';
import { useI18n } from '@/shared/i18n';
import { WhenField } from '@/shared/ui/DateField';
import { Icon } from '@/shared/ui/Icon';

interface Props { onDone: (message: string, hypo: boolean) => void; onCancel: () => void }

/* "Normal" stays valid in saved data; the form leaves it out, since no mark already means nothing to note */
const TAGS = GLUCOSE_TAGS.filter((g) => g !== 'normal');

/**
 * One fingerstick reading. The moment decides how it is read, so it has no default: a reading saved as
 * "fasting" by accident would be compared with the wrong reference.
 */
export function GlucoseForm({ onDone, onCancel }: Props) {
  const { profile, age, patchProfile, markSaved } = useStore();
  const { t } = useI18n(), G = t.glucose;
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [more, setMore] = useState(false);
  const [now] = useState(() => localISO(new Date()));

  function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget), date = field(fd, 'date'), time = field(fd, 'time'), value = field(fd, 'value').trim();
    const er: Record<string, string> = {};
    if (!/^\d+$/.test(value) || +value < 20 || +value > 600) er.gValue = G.errValue;
    if (!field(fd, 'moment')) er.gMoment = G.errMoment;
    if (!date) er.gDate = t.form.errDt;
    else if (!time) er.gTime = t.form.errDt;
    else if (`${date}T${time}` > localISO(new Date())) er.gDate = t.form.errFuture;
    const g = Object.keys(er).length ? null : cleanGlucose({
      id: uid(), dt: `${date}T${time}`, value: Number(value), moment: field(fd, 'moment'), tags: fd.getAll('gtag'), note: field(fd, 'note').trim(),
    });
    if (!g) {
      const first = Object.keys(er)[0] ?? 'gValue';
      setErrs(Object.keys(er).length ? er : { gValue: G.errValue });
      requestAnimationFrame(() => document.getElementById(first === 'gMoment' ? `gm-${MOMENTS[0]}` : first)?.focus());
      return;
    }
    patchProfile(profile.id, { glucose: [...(profile.glucose ?? []), g].sort((a, b) => a.dt.localeCompare(b.dt)) });
    markSaved(g.id);
    const c = classifyGlucose(g.value, g.moment, profile.diabetesMode, targetGroup(age?.years ?? null, profile.elderlyCare));
    onDone([G.saved(g.value), G.cls[c.key]].filter(Boolean).join(' '), c.key === 'hypo1' || c.key === 'hypo2');
  }

  const err = (id: string) => errs[id] && <p className="field__error" id={`${id}-err`}>{errs[id]}</p>;
  return (
    <div className="entry">
      <div className="entry__head">
        <h2 id="formTitle" tabIndex={-1}>{G.start}</h2>
        <ForWhom />
      </div>
      <form onSubmit={submit} noValidate aria-labelledby="formTitle" className="entry__form"
        onInput={(ev) => {
          const el = ev.target as HTMLInputElement, id = el.name === 'moment' ? 'gMoment' : el.id;
          if (errs[id]) setErrs((e) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== id)));
        }}>
        <div className="field reading entry__single">
          <label htmlFor="gValue">{G.value}</label>
          <input id="gValue" name="value" type="text" inputMode="numeric" pattern="[0-9]*" maxLength={3} autoComplete="off" required enterKeyHint="done"
            aria-invalid={errs.gValue ? true : undefined} aria-describedby={errs.gValue ? 'gValue-err' : undefined} />
          {err('gValue')}
        </div>
        <fieldset aria-describedby={errs.gMoment ? 'gMoment-err' : undefined}>
          <legend>{G.moment}</legend>
          <div className="keys">
            {MOMENTS.map((m) => (
              <span className="key" key={m}>
                <input type="radio" name="moment" id={`gm-${m}`} value={m} />
                <label htmlFor={`gm-${m}`}>{G.moments[m]}</label>
              </span>
            ))}
          </div>
          {err('gMoment')}
        </fieldset>
        <WhenField prefix="g" defaultValue={now} errors={errs} />

        <button className="btn btn--text entry__more" type="button" aria-expanded={more} aria-controls="gMore" onClick={() => setMore(!more)}>
          {t.form.more(0)}<Icon name="down" />
        </button>
        <div className="entry__extras" id="gMore" hidden={!more}>
          <fieldset>
            <legend>{G.tags}</legend>
            <div className="keys keys--chips">
              {TAGS.map((g) => (
                <span className="key" key={g}>
                  <input type="checkbox" name="gtag" id={`gt-${g}`} value={g} />
                  <label htmlFor={`gt-${g}`}>{G.tagLabels[g]}</label>
                </span>
              ))}
            </div>
          </fieldset>
          <div className="field">
            <label htmlFor="gNote">{t.form.notes}</label>
            <textarea id="gNote" name="note" maxLength={200} />
          </div>
        </div>

        <details className="entry__note">
          <summary>{G.noteShort}<Icon name="down" /></summary>
          <p className="help">{profile.diabetesMode === 'treatment' ? G.source : `${G.monitoringNote} ${G.capillaryNote}`}</p>
        </details>
        <div className="form-actions">
          <button className="btn btn--primary" type="submit"><Icon name="check" />{G.save}</button>
          <button className="btn" type="button" onClick={onCancel}>{G.cancel}</button>
        </div>
      </form>
    </div>
  );
}
