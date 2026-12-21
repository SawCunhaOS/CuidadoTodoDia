import { useRef, useState, type ChangeEvent } from 'react';
import { useI18n } from '@/shared/i18n';
import type { Format } from '@/shared/i18n/format';
import { Icon } from '@/shared/ui/Icon';

/*
 * Native date/time inputs render in the BROWSER's language, not the app's, so a pt-BR app
 * in an English Chrome would show MM/DD/YYYY and AM/PM. These fields show and accept the
 * app language's format and submit the neutral value ('YYYY-MM-DD' / 'HH:mm') in a hidden input.
 */
interface Props {
  id: string; name?: string; defaultValue?: string; required?: boolean; /** from the form; the field itself says when a date or time does not exist */ error?: string;
  autoComplete?: string; onChange?: (value: string) => void;
}

function useLocalField(p: Props, show: (f: Format, v: string) => string, parse: (f: Format, text: string) => string) {
  const { lang, f } = useI18n();
  const [value, setValue] = useState(p.defaultValue ?? '');
  const [text, setText] = useState(() => (value ? show(f, value) : ''));
  const [bad, setBad] = useState(false);
  const [seenLang, setSeenLang] = useState(lang);
  if (seenLang !== lang) { setSeenLang(lang); if (value) setText(show(f, value)); }

  const commit = (v: string, t: string) => {
    setValue(v); setText(t); setBad(false);
    if (v || !t) p.onChange?.(v);
  };
  return {
    f, value, text, bad, commit,
    /** typing: `mask` may append a separator when the user adds a character at the end */
    input: (e: ChangeEvent<HTMLInputElement>, mask?: (raw: string) => string) => {
      const el = e.target, grew = el.value.length > text.length && el.selectionStart === el.value.length;
      const t = grew && mask ? mask(el.value) : el.value;
      commit(parse(f, t), t);
    },
    blur: () => { if (value) setText(show(f, value)); else setBad(!!text); },
    /** under the field and tied to it, whatever the reason */
    message: (unreadable: string) => { const m = bad ? unreadable : p.error; return m && <p className="field__error" id={`${p.id}-msg`}>{m}</p>; },
    attrs: {
      type: 'text', id: p.id, required: p.required, autoComplete: p.autoComplete ?? 'off', spellCheck: false,
      'aria-invalid': !!p.error || bad || undefined, 'aria-describedby': p.error || bad ? `${p.id}-msg` : undefined,
    } as const,
  };
}

/** DD/MM/AAAA in pt-BR and es, MM/DD/YYYY in English; the calendar button opens the native picker. */
export function DateField(p: Props) {
  const { t } = useI18n();
  const d = useLocalField(p, (f, v) => f.date(v), (f, x) => f.parseDate(x));
  const picker = useRef<HTMLInputElement>(null);
  // after two digits of day or month, add the '/' (never removes one the user typed)
  const mask = (raw: string) => {
    const segs = raw.split('/');
    return segs.length < 3 && /^\d{2}$/.test(segs[segs.length - 1]) ? raw + '/' : raw;
  };
  return (
    <>
      <div className="datefield">
        <input {...d.attrs} inputMode="numeric" placeholder={t.fields.datePlaceholder} value={d.text} onChange={(e) => d.input(e, mask)} onBlur={d.blur} />
        <button className="btn datefield__btn" type="button" id={`${p.id}-cal`} aria-label={t.fields.calendar} onClick={() => { try { picker.current?.showPicker(); } catch { /* picker unavailable: typing still works */ } }}>
          <Icon name="calendar" />
        </button>
        <input ref={picker} className="datefield__picker" type="date" tabIndex={-1} aria-hidden="true" aria-labelledby={`${p.id}-cal`} value={d.value}
          onChange={(e) => d.commit(e.target.value, e.target.value ? d.f.date(e.target.value) : '')} />
        {p.name && <input type="hidden" name={p.name} value={d.value} />}
      </div>
      {d.message(t.fields.badDate)}
    </>
  );
}

/**
 * Date and time of an entry, "now" by default: one line with a Change button; the two fields stay in the form
 * (hidden inputs still submit) and open on Change or when one of them is invalid.
 */
export function WhenField({ prefix, defaultValue, errors }: { prefix: string; defaultValue: string; /** by field id */ errors: Record<string, string> }) {
  const { t, f } = useI18n();
  const [edit, setEdit] = useState(false);
  const open = edit || !!errors[`${prefix}Date`] || !!errors[`${prefix}Time`];
  return (
    <div className="when">
      <div className="when__line" hidden={open}>
        <span><span className="visually-hidden">{t.fields.when}: </span>{t.fields.now(f.dateTime(defaultValue))}</span>
        <button className="btn btn--text" type="button" onClick={() => setEdit(true)}>{t.fields.change}</button>
      </div>
      <div className="when__fields" hidden={!open}>
        <div className="field">
          <label htmlFor={`${prefix}Date`}>{t.form.date}</label>
          <DateField id={`${prefix}Date`} name="date" required defaultValue={defaultValue.slice(0, 10)} error={errors[`${prefix}Date`]} />
        </div>
        <div className="field">
          <label htmlFor={`${prefix}Time`}>{t.form.time}</label>
          <TimeField id={`${prefix}Time`} name="time" required defaultValue={defaultValue.slice(11, 16)} error={errors[`${prefix}Time`]} />
        </div>
      </div>
    </div>
  );
}

/** 24h (07:40) in pt-BR and es, 12h (7:40 AM) in English. */
export function TimeField(p: Props) {
  const { t } = useI18n();
  const d = useLocalField(p, (f, v) => f.time(v), (f, x) => f.parseTime(x));
  // 24h: after a valid two-digit hour, add the ':'
  const mask = (raw: string) => (!d.f.h12 && /^([01]\d|2[0-3])$/.test(raw) ? raw + ':' : raw);
  return (
    <>
      <input {...d.attrs} inputMode={d.f.h12 ? 'text' : 'numeric'} placeholder={t.fields.timePlaceholder} value={d.text} onChange={(e) => d.input(e, mask)} onBlur={d.blur} />
      {p.name && <input type="hidden" name={p.name} value={d.value} />}
      {d.message(t.fields.badTime)}
    </>
  );
}
