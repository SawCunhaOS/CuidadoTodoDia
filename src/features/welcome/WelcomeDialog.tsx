import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import { useStore } from '@/app/store';
import { ageOf } from '@/shared/lib/clinical';
import { unread } from '@/shared/lib/form';
import type { Profile } from '@/shared/lib/readings';
import { useI18n } from '@/shared/i18n';
import { DateField } from '@/shared/ui/DateField';

const KEY = 'cuidado:welcome';

/** First visit: shown once, to a browser with no readings yet; never on a read-only shared link. */
export function shouldWelcome(readOnly: boolean): boolean {
  if (readOnly) return false;
  try { return !localStorage.getItem(KEY); } catch { return false; }
}
export function markWelcomed() { try { localStorage.setItem(KEY, '1'); } catch { /* preference only */ } }

/** What the app does in four short steps, then the profile: only the name is required, every other field is optional. */
export function WelcomeDialog({ onClose }: { onClose: () => void }) {
  const { profile, patchProfile } = useStore();
  const { t } = useI18n();
  const W = t.welcome, n = W.steps.length;
  const [i, setI] = useState(0);
  const P = t.profiles;
  const [name, setName] = useState(profile.name === P.defaultName ? '' : profile.name);
  const [birth, setBirth] = useState(profile.birth);
  const [height, setHeight] = useState(profile.heightCm ? String(profile.heightCm) : '');
  const [diabetes, setDiabetes] = useState<NonNullable<Profile['diabetesMode']> | ''>(profile.diabetesMode ?? '');
  const [elderly, setElderly] = useState<NonNullable<Profile['elderlyCare']> | ''>(profile.elderlyCare ?? '');
  const [invalid, setInvalid] = useState<'welcomeName' | 'welcomeBirth' | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    title.current?.focus();
  }, [i]);

  const last = i === n - 1;
  const age = ageOf(birth), h = Number(height), elderlyAsked = !!age && age.years >= 60 && diabetes === 'treatment';
  const finish = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const bad = !name.trim() ? 'welcomeName' : unread(e.currentTarget, 'welcomeBirth', 'birth') || (birth && !age) ? 'welcomeBirth' : null;
    setInvalid(bad);
    if (bad) { document.getElementById(bad)?.focus(); return; }
    patchProfile(profile.id, {
      name: name.trim(), birth,
      heightCm: Number.isInteger(h) && h >= 50 && h <= 250 ? h : undefined,
      diabetesMode: diabetes || undefined,
      elderlyCare: elderlyAsked ? elderly || undefined : undefined,
    });
    onClose();
  };
  return (
    <div className="welcome">
      <p className="welcome__step muted">{W.step(i + 1, n)}</p>
      {i === 0 && <img className="welcome__icon" src="./icon.svg" alt="" width="64" height="64" />}
      <h2 id="dlgWelcomeTitle" ref={title} tabIndex={-1}>{W.steps[i].title}</h2>
      {i === 0 && <p className="welcome__slogan">{t.slogan}</p>}
      <p>{W.steps[i].body}</p>
      {last && (
        <form id="welcomeForm" className="stack" onSubmit={finish} noValidate>
          <div className="field">
            <label htmlFor="welcomeName">{P.name}</label>
            <input type="text" id="welcomeName" name="name" autoComplete="name" maxLength={40} required placeholder={P.placeholder}
              value={name} onChange={(e) => { setName(e.target.value); setInvalid(null); }} aria-invalid={invalid === 'welcomeName' || undefined} aria-describedby="welcomeNameErr" />
            <p className="field__error" id="welcomeNameErr" aria-live="polite">{invalid === 'welcomeName' && W.errName}</p>
          </div>
          <div className="field">
            <label htmlFor="welcomeBirth">{W.optional(t.birth.label)}</label>
            <DateField id="welcomeBirth" name="birth" autoComplete="bday" defaultValue={profile.birth} onChange={setBirth} error={invalid === 'welcomeBirth' ? t.fields.badBirth : undefined} />
            <p className="help">{W.birthHint}</p>
          </div>
          <div className="field">
            <label htmlFor="welcomeHeight">{W.optional(P.height)}</label>
            <input type="number" inputMode="numeric" id="welcomeHeight" min={50} max={250} value={height} onChange={(e) => setHeight(e.target.value)} aria-describedby="welcomeHeightHelp" />
            <p className="help" id="welcomeHeightHelp">{W.heightHint}</p>
          </div>
          <div className="field">
            <label htmlFor="welcomeDiabetes">{W.optional(P.diabetes)}</label>
            <select id="welcomeDiabetes" value={diabetes} onChange={(e) => setDiabetes(e.target.value as typeof diabetes)}>
              {Object.entries(P.diabetesOpt).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          {elderlyAsked && (
            <div className="field">
              <label htmlFor="welcomeElderly">{W.optional(P.elderly)}</label>
              <select id="welcomeElderly" aria-describedby="welcomeElderlyHelp" value={elderly} onChange={(e) => setElderly(e.target.value as typeof elderly)}>
                {Object.entries(P.elderlyOpt).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <p className="help" id="welcomeElderlyHelp">{P.elderlyHelp}</p>
            </div>
          )}
          <p className="help">{W.disclaimer}</p>
        </form>
      )}
      <ol className="welcome__dots" aria-hidden="true">
        {W.steps.map((s, k) => <li key={s.title} data-on={k === i} />)}
      </ol>
      <div className="dialog-actions">
        {i > 0 && <button className="btn" type="button" onClick={() => setI(i - 1)}>{W.back}</button>}
        {last
          // keys: "Next" must not turn into the submit button in the middle of its own click
          ? <button key="start" className="btn btn--primary" type="submit" form="welcomeForm">{W.start}</button>
          : <button key="next" className="btn btn--primary" type="button" onClick={() => setI(i + 1)}>{W.next}</button>}
      </div>
    </div>
  );
}
