import { useState, type SubmitEvent } from 'react';
import { useStore } from '@/app/store';
import { ageOf } from '@/shared/lib/clinical';
import { useI18n } from '@/shared/i18n';
import { DateField } from '@/shared/ui/DateField';

/** Without a birth date the app falls back to Adult 18–64 (SBC 2025); this asks for it in place. */
export function BirthBanner() {
  const { profile, readOnly, patchProfile } = useStore();
  const { t } = useI18n();
  const [invalid, setInvalid] = useState(false);
  if (readOnly || profile.birth) return null;

  function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const input = e.currentTarget.elements.namedItem('birth') as HTMLInputElement;
    if (!ageOf(input.value)) { setInvalid(true); document.getElementById('birthQuick')?.focus(); return; }
    patchProfile(profile.id, { birth: input.value });
  }
  return (
    <form className="notice" onSubmit={submit} noValidate>
      <p>{t.birth.banner}</p>
      <div className="field">
        <label htmlFor="birthQuick">{t.birth.label}</label>
        <DateField id="birthQuick" name="birth" autoComplete="bday" required error={invalid ? t.fields.badBirth : undefined} />
      </div>
      <button className="btn" type="submit">{t.birth.save}</button>
    </form>
  );
}
