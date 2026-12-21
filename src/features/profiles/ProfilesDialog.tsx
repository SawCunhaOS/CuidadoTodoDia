import { useState, type SubmitEvent } from 'react';
import { ageOf } from '@/shared/lib/clinical';
import { field, unread } from '@/shared/lib/form';
import { useI18n } from '@/shared/i18n';
import { DateField } from '@/shared/ui/DateField';
import { Icon } from '@/shared/ui/Icon';
import { uid, type Profile } from '@/shared/lib/readings';

interface Props {
  profiles: Profile[];
  onChange: (id: string, patch: Partial<Profile>) => void; onDelete: (id: string) => void; onCreate: (p: Profile) => void;
  /** a new person was created and is now the active one */ onSaved: () => void;
}

/** Names, dates and health details save as each field is left; only the new-profile row is a form with a button. */
export function ProfilesDialog({ profiles, onChange, onDelete, onCreate, onSaved }: Props) {
  const { t } = useI18n();
  const [invalid, setInvalid] = useState<'npName' | 'npBirth' | null>(null);
  function create(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const fm = e.currentTarget, fd = new FormData(fm), name = field(fd, 'name').trim(), birth = field(fd, 'birth');
    const bad = !name ? 'npName' : unread(fm, 'npBirth', 'birth') || (birth && !ageOf(birth)) ? 'npBirth' : null;
    setInvalid(bad);
    if (bad) { document.getElementById(bad)?.focus(); return; }
    onCreate({ id: uid(), name, birth, records: [] });
    onSaved();
  }
  return (
    <>
      <h2 id="sheetTitle" tabIndex={-1}>{t.profiles.manage}</h2>
      <div className="stack" data-autosave>
        {profiles.map((p) => (
          <div className="profile-row" key={p.id}>
            <div className="field">
              <label htmlFor={`pn-${p.id}`}>{t.profiles.name}</label>
              <input type="text" id={`pn-${p.id}`} defaultValue={p.name} maxLength={40} onBlur={(e) => e.target.value.trim() && onChange(p.id, { name: e.target.value.trim() })} />
            </div>
            <div className="field">
              <label htmlFor={`pb-${p.id}`}>{t.profiles.birth}</label>
              <DateField id={`pb-${p.id}`} defaultValue={p.birth} onChange={(v) => (!v || ageOf(v)) && onChange(p.id, { birth: v })} />
            </div>
            <button className="btn btn--text" type="button" disabled={profiles.length < 2}
              onClick={() => confirm(t.profiles.confirmDelete(p.name, p.records.length)) && onDelete(p.id)}>{t.profiles.del}</button>
            <HealthDetails p={p} onChange={onChange} />
          </div>
        ))}
      </div>
      <form className="profile-row profile-row--new" onSubmit={create} noValidate>
        <div className="field"><label htmlFor="npName">{t.profiles.newProfile}</label><input type="text" id="npName" name="name" placeholder={t.profiles.placeholder} maxLength={40} required aria-invalid={invalid === 'npName' || undefined} aria-describedby={invalid === 'npName' ? 'npName-msg' : undefined} />{invalid === 'npName' && <p className="field__error" id="npName-msg">{t.welcome.errName}</p>}</div>
        <div className="field"><label htmlFor="npBirth">{t.profiles.birth}</label><DateField id="npBirth" name="birth" error={invalid === 'npBirth' ? t.fields.badBirth : undefined} /></div>
        <button className="btn" type="submit">{t.profiles.create}</button>
      </form>
    </>
  );
}

/** Optional details that later screens use: height (BMI), glucose mode and, from 60, the SBD clinical status. */
function HealthDetails({ p, onChange }: { p: Profile; onChange: Props['onChange'] }) {
  const { t } = useI18n(), P = t.profiles, age = ageOf(p.birth);
  return (
    <details className="profile-more">
      <summary>{P.more}<Icon name="down" /></summary>
      <div className="form-grid">
        <div className="field">
          <label htmlFor={`ph-${p.id}`}>{P.height}</label>
          <input type="number" inputMode="numeric" id={`ph-${p.id}`} min={50} max={250} defaultValue={p.heightCm ?? ''}
            onBlur={(e) => { const v = Number(e.target.value); onChange(p.id, { heightCm: Number.isInteger(v) && v >= 50 && v <= 250 ? v : undefined }); }} />
        </div>
        <div className="field span-2">
          <label htmlFor={`pd-${p.id}`}>{P.diabetes}</label>
          <select id={`pd-${p.id}`} value={p.diabetesMode ?? ''} onChange={(e) => onChange(p.id, { diabetesMode: (e.target.value || undefined) as Profile['diabetesMode'] })}>
            {Object.entries(P.diabetesOpt).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        {age && age.years >= 60 && p.diabetesMode === 'treatment' && (
          <div className="field span-3">
            <label htmlFor={`pe-${p.id}`}>{P.elderly}</label>
            <select id={`pe-${p.id}`} aria-describedby={`peh-${p.id}`} value={p.elderlyCare ?? ''} onChange={(e) => onChange(p.id, { elderlyCare: (e.target.value || undefined) as Profile['elderlyCare'] })}>
              {Object.entries(P.elderlyOpt).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <p className="help" id={`peh-${p.id}`}>{P.elderlyHelp}</p>
          </div>
        )}
      </div>
    </details>
  );
}
