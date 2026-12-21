import { useId } from 'react';
import { useStore } from '@/app/store';
import { LANGS, useI18n, type Lang } from '@/shared/i18n';
import { Icon } from '@/shared/ui/Icon';

/** Light or dark: the button names the mode it switches to, or (`state`) the row shows the current one. */
export function ModeButton({ state }: { state?: boolean }) {
  const { mode, toggleMode } = useStore();
  const { t } = useI18n(), dark = mode === 'dark';
  return (
    <button className="row" type="button" aria-pressed={state ? dark : undefined} onClick={toggleMode}>
      <Icon name={dark ? 'sun' : 'moon'} />
      <span className="row__main">{state ? t.top.dark : dark ? t.top.light : t.top.dark}</span>
      {state && <span className="row__value">{dark ? t.settings.on : t.settings.off}</span>}
    </button>
  );
}

/** The native select stays on top of the row (transparent), so it opens the platform's own list. */
export function LanguagePicker({ labelled }: { labelled?: boolean }) {
  const { t, lang, setLang } = useI18n(), id = useId();
  return (
    <span className="row row--select">
      <Icon name="globe" />
      <label className={labelled ? 'row__main' : 'visually-hidden'} htmlFor={id}>{t.top.language}</label>
      <span className={labelled ? 'row__value' : 'row__main'} aria-hidden="true">{LANGS[lang].langName}</span>
      <select id={id} value={lang} onChange={(e) => setLang(e.target.value as Lang)}>
        {(Object.keys(LANGS) as Lang[]).map((l) => <option key={l} value={l} lang={LANGS[l].locale}>{LANGS[l].langName}</option>)}
      </select>
    </span>
  );
}
