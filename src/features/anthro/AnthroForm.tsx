import { useState, type SubmitEvent } from 'react';
import { useStore } from '@/app/store';
import { localISO } from '@/shared/lib/clinical';
import { field } from '@/shared/lib/form';
import { bmiOf, cleanAnthro } from '@/shared/lib/anthro';
import { uid } from '@/shared/lib/readings';
import { useI18n } from '@/shared/i18n';
import { ForWhom } from '@/features/profiles/ForWhom';
import { WhenField } from '@/shared/ui/DateField';
import { Icon } from '@/shared/ui/Icon';

interface Props { onDone: (message: string) => void; onCancel: () => void }

const num = (s: string) => (s.trim() ? Number(s.trim().replace(',', '.')) : NaN);

/** Weight, height (filled from the last entry, editable: older adults lose height) and an optional waist. */
export function AnthroForm({ onDone, onCancel }: Props) {
  const { profile, patchProfile, markSaved } = useStore();
  const { t, f } = useI18n(), A = t.anthro;
  const [error, setError] = useState<{ id: string; msg: string } | null>(null);
  const [now] = useState(() => localISO(new Date()));
  const lastHeight = profile.anthro?.at(-1)?.heightCm ?? profile.heightCm;

  function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget), date = field(fd, 'date'), time = field(fd, 'time');
    const w = num(field(fd, 'weight')), h = num(field(fd, 'height')), waistText = field(fd, 'waist'), waist = num(waistText);
    const err = !(w >= 2 && w <= 400) ? { id: 'aWeight', msg: A.errWeight }
      : !(Number.isInteger(h) && h >= 50 && h <= 250) ? { id: 'aHeight', msg: A.errHeight }
      : waistText.trim() && !(waist >= 30 && waist <= 250) ? { id: 'aWaist', msg: A.errWaist }
      : !date || !time ? { id: !date ? 'aDate' : 'aTime', msg: t.form.errDt } : null;
    const a = err ? null : cleanAnthro({ id: uid(), dt: `${date}T${time}`, weightKg: w, heightCm: h, waistCm: waist, note: field(fd, 'note').trim() });
    if (!a) { setError(err); requestAnimationFrame(() => document.getElementById(err?.id ?? 'aWeight')?.focus()); return; }
    setError(null);
    patchProfile(profile.id, { heightCm: a.heightCm, anthro: [...(profile.anthro ?? []), a].sort((x, y) => x.dt.localeCompare(y.dt)) });
    markSaved(a.id);
    onDone(A.saved(f.number(bmiOf(a.weightKg, a.heightCm))));
  }

  const err = (id: string) => error?.id === id && <p className="field__error" id={`${id}-err`}>{error.msg}</p>;
  const inv = (id: string) => (error?.id === id ? { 'aria-invalid': true, 'aria-describedby': `${id}-err` } : {});

  return (
    <form onSubmit={submit} noValidate className="entry"
      onInput={(ev) => { if (error?.id === (ev.target as HTMLElement).id) setError(null); }}>
      <div className="entry__head"><h2 id="formTitle" tabIndex={-1}>{A.title}</h2><ForWhom /></div>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="aWeight">{A.weight}</label>
          <input id="aWeight" name="weight" type="text" inputMode="decimal" autoComplete="off" required {...inv('aWeight')} />
          {err('aWeight')}
        </div>
        <div className="field">
          <label htmlFor="aHeight">{A.height}</label>
          <input id="aHeight" name="height" type="text" inputMode="numeric" autoComplete="off" required defaultValue={lastHeight ?? ''} aria-describedby={error?.id === 'aHeight' ? 'aHeight-err' : lastHeight ? 'aHeightHint' : undefined} aria-invalid={error?.id === 'aHeight' || undefined} />
          {err('aHeight')}
        </div>
        <div className="field">
          <label htmlFor="aWaist">{A.waist}</label>
          <input id="aWaist" name="waist" type="text" inputMode="decimal" autoComplete="off" placeholder={A.optional} {...inv('aWaist')} />
          {err('aWaist')}
        </div>
        {lastHeight && <p className="help span-3" id="aHeightHint">{A.heightHint}</p>}
        <div className="span-3">
          <WhenField prefix="a" defaultValue={now} invalid={error?.id === 'aDate' || error?.id === 'aTime' ? error.id : undefined} />
          {(error?.id === 'aDate' || error?.id === 'aTime') && err(error.id)}
        </div>
        <div className="field span-3">
          <label htmlFor="aNote">{t.form.notes}</label>
          <textarea id="aNote" name="note" maxLength={200} />
        </div>
      </div>
      <p className="help">{A.note}</p>
      <div className="form-actions">
        <button className="btn btn--primary" type="submit"><Icon name="check" />{A.save}</button>
        <button className="btn" type="button" onClick={onCancel}>{A.cancel}</button>
      </div>
    </form>
  );
}
