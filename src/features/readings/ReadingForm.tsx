import { useEffect, useState, type KeyboardEvent, type SubmitEvent } from 'react';
import { useStore } from '@/app/store';
import { ARMS, FEELINGS, MEDS, POSITIONS, localISO } from '@/shared/lib/clinical';
import { field } from '@/shared/lib/form';
import { ForWhom } from '@/features/profiles/ForWhom';
import { useI18n } from '@/shared/i18n';
import { WhenField } from '@/shared/ui/DateField';
import { Icon } from '@/shared/ui/Icon';
import { cleanRecord, seriesAverage, seriesSpread, uid, validMeasure, type Measure, type Reading } from '@/shared/lib/readings';

export type MeasureCount = 1 | 3;
interface Props { count: MeasureCount; onCount: (n: MeasureCount) => void; onGuide: () => void; onSave: (r: Reading) => void; onCancel: () => void }
type Errors = Record<string, string>;

/** Focus after the render that shows the field (an error can unfold the date and time). */
const focusSoon = (id: string) => requestAnimationFrame(() => document.getElementById(id)?.focus());
/** Enter on the device's keyboard moves to the next value instead of sending the form half filled. */
const enterTo = (next: string) => (e: KeyboardEvent<HTMLInputElement>) => {
  if (e.key === 'Enter') { e.preventDefault(); document.getElementById(next)?.focus(); }
};

/** One minute between readings (SBC 2025, Quadro 3.1); the person may go on sooner. Vibrates at the end where it can. */
function Pause({ done, onDone }: { done: Measure[]; onDone: () => void }) {
  const { t } = useI18n(), M = t.measure;
  const [left, setLeft] = useState(60);
  useEffect(() => {
    if (left <= 0) { navigator.vibrate?.(200); onDone(); return; }
    const id = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(id);
  }, [left, onDone]);
  return (
    <div className="entry__pause">
      <p className="entry__count num" aria-hidden="true">{left}</p>
      <p aria-live="polite" className="visually-hidden">{left % 15 === 0 ? M.waitLeft(left) : ''}</p>
      <p className="entry__pause-title">{M.waitTitle}</p>
      <p className="help">{M.waitBody}</p>
      <DoneList done={done} />
      <button className="btn" type="button" onClick={onDone}>{M.skipWait}</button>
    </div>
  );
}

function DoneList({ done }: { done: Measure[] }) {
  const { t } = useI18n();
  if (!done.length) return null;
  return (
    <ol className="entry__done">
      {done.map((m, i) => <li key={i}>{t.measure.doneItem(i + 1)} <span className="num">{m.sys}/{m.dia}</span></li>)}
    </ol>
  );
}

/**
 * Blood pressure, one reading at a time: with three, a one-minute pause between them and the details on the last.
 * Saved readings are never edited, only annulled.
 */
export function ReadingForm({ count, onCount, onGuide, onSave, onCancel }: Props) {
  const { profile } = useStore();
  const { t } = useI18n(), M = t.measure;
  const last = profile.records.at(-1);
  const [done, setDone] = useState<Measure[]>([]);
  const [pause, setPause] = useState(false);
  const [errs, setErrs] = useState<Errors>({});
  const [live, setLive] = useState<Measure | null>(null);
  const [more, setMore] = useState(false);
  const [extras, setExtras] = useState(0);
  const [startedAt] = useState(() => localISO(new Date()));
  const i = done.length, isLast = i >= count - 1;

  const readRow = (fd: FormData) => ({ sys: field(fd, 'sys'), dia: field(fd, 'dia'), bpm: field(fd, 'bpm') });
  const toMeasure = (m: ReturnType<typeof readRow>): Measure | null => {
    const x = { sys: Number(m.sys), dia: Number(m.dia), bpm: m.bpm ? Number(m.bpm) : null };
    return m.sys && m.dia && validMeasure(x) ? x : null;
  };
  function rowErrors(m: ReturnType<typeof readRow>): Errors {
    const e: Errors = {}, int = (s: string, lo: number, hi: number) => /^\d+$/.test(s) && +s >= lo && +s <= hi;
    if (!int(m.sys, 50, 300)) e.fSys = t.form.errSys;
    if (!int(m.dia, 30, 200)) e.fDia = t.form.errDia;
    else if (!e.fSys && +m.dia >= +m.sys) e.fDia = t.form.errOrder;
    if (m.bpm && !int(m.bpm, 25, 250)) e.fBpm = t.form.errBpm;
    return e;
  }
  const fail = (e: Errors) => { const k = Object.keys(e)[0]; setErrs(e); focusSoon(k === 'fArm' ? `arm-${ARMS[0]}` : k); };

  function submit(ev: SubmitEvent<HTMLFormElement>) {
    ev.preventDefault();
    const fd = new FormData(ev.currentTarget), row = readRow(fd), e = rowErrors(row);
    if (!isLast) {
      if (Object.keys(e).length) { fail(e); return; }
      setErrs({}); setLive(null); setDone([...done, toMeasure(row)!]); setPause(true);
      return;
    }
    const date = field(fd, 'date'), time = field(fd, 'time'), arm = field(fd, 'arm');
    if (!arm) e.fArm = M.errArm;
    if (!date) e.fDate = t.form.errDt;
    else if (!time) e.fTime = t.form.errDt;
    if (Object.keys(e).length) { fail(e); return; }
    const ms = [...done, toMeasure(row)!];
    onSave(cleanRecord({
      id: uid(), dt: `${date}T${time}`, ...ms[0], ...(ms.length > 1 ? { series: ms } : {}),
      irregular: fd.get('irregular') === 'on', arm, pos: field(fd, 'pos'), med: field(fd, 'med'),
      feelings: fd.getAll('feel').filter((f) => typeof f === 'string'), note: field(fd, 'note').trim(),
    }));
  }

  const keys = (name: string, opts: readonly string[], labels: Record<string, string>, checked?: string) => (
    <div className="keys">
      {opts.map((v) => (
        <span key={v} className="key">
          <input type="radio" name={name} id={`${name}-${v}`} value={v} defaultChecked={v === checked} />
          <label htmlFor={`${name}-${v}`}>{labels[v]}</label>
        </span>
      ))}
    </div>
  );
  const err = (id: string) => errs[id] && <p className="field__error" id={`${id}-err`}>{errs[id]}</p>;
  const inv = (id: string) => (errs[id] ? { 'aria-invalid': true, 'aria-describedby': `${id}-err` } : {});
  const num = (id: string, name: string, label: string, next?: string) => (
    <div className="field reading">
      <label htmlFor={id}>{label}</label>
      <input type="text" inputMode="numeric" pattern="[0-9]*" maxLength={3} autoComplete="off" id={id} name={name}
        enterKeyHint={next ? 'next' : 'done'} onKeyDown={next ? enterTo(next) : undefined} {...inv(id)} />
      {err(id)}
    </div>
  );
  const series = live ? [...done, live] : done;
  const average = count > 1 && isLast && live ? seriesAverage(series) : null;
  const spread = !!average && seriesSpread(series);
  // the spread note points to the notes, so they unfold with it
  const open = more || spread;

  return (
    <div className="entry">
      <div className="entry__head">
        <h2 id="formTitle" tabIndex={-1}>{M.startBp}</h2>
        <ForWhom />
        {count > 1 && <p className="entry__step">{M.step(Math.min(i + 1, count), count)}</p>}
        {i === 0 && <button className="btn btn--text entry__guide" type="button" onClick={onGuide}>{M.howTo}</button>}
      </div>

      {pause ? <Pause done={done} onDone={() => { setPause(false); focusSoon('fSys'); }} /> : (
        <form onSubmit={submit} noValidate aria-labelledby="formTitle" className="entry__form"
          onChange={(ev) => {
            const fd = new FormData(ev.currentTarget);
            if (count > 1) setLive(toMeasure(readRow(fd)));
            setExtras((field(fd, 'med') && field(fd, 'med') !== 'na' ? 1 : 0) + fd.getAll('feel').length + (field(fd, 'note').trim() ? 1 : 0));
          }}
          onInput={(ev) => {
            const id = (ev.target as HTMLElement).id;
            if (errs[id]) setErrs((e) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== id)));
          }}>
          {i === 0 && (
            <fieldset data-autosave>
              <legend>{M.countLabel}</legend>
              <div className="keys">
                {([3, 1] as const).map((n) => (
                  <span key={n} className="key">
                    <input type="radio" name="count" id={`count-${n}`} checked={count === n} onChange={() => onCount(n)} />
                    <label htmlFor={`count-${n}`}>{n === 3 ? M.three : M.one}</label>
                  </span>
                ))}
              </div>
              <p className="help">{count === 3 ? M.threeHint : M.oneHint}</p>
            </fieldset>
          )}

          <DoneList done={done} />
          <fieldset key={i}>
            <legend className="visually-hidden">{count > 1 ? M.step(i + 1, count) : M.startBp}</legend>
            <div className="entry__values">
              {num('fSys', 'sys', M.sys, 'fDia')}
              {num('fDia', 'dia', M.dia, 'fBpm')}
              {num('fBpm', 'bpm', M.pulse)}
            </div>
            <p className="help">{M.valuesHint}</p>
          </fieldset>

          {average && (
            <div className="series-avg" aria-live="polite">
              <strong className="num">{M.average(`${average.sys}/${average.dia}`)}</strong>
              {spread && <p className="help">{M.spread}</p>}
            </div>
          )}

          {isLast && (
            <>
              <label className="check">
                <input type="checkbox" name="irregular" />
                {t.irregular.label}
              </label>
              <fieldset aria-describedby={errs.fArm ? 'fArm-err' : undefined}>
                <legend>{t.form.arm}</legend>
                {keys('arm', ARMS, t.arm, last?.arm || undefined)}
                {err('fArm')}
                {!last && <p className="help">{M.bothArms}</p>}
              </fieldset>
              <fieldset><legend>{t.form.position}</legend>{keys('pos', POSITIONS, t.position, last?.pos || 'sitting')}</fieldset>
              <WhenField prefix="f" defaultValue={startedAt} invalid={errs.fDate ? 'fDate' : errs.fTime ? 'fTime' : undefined} />
              {err('fDate')}{err('fTime')}

              <button className="btn btn--text entry__more" type="button" aria-expanded={open} aria-controls="formMore" onClick={() => setMore(!open)}>
                {t.form.more(extras)}<Icon name="down" />
              </button>
              <div className="entry__extras" id="formMore" hidden={!open}>
                <fieldset><legend>{t.form.medication}</legend>{keys('med', MEDS, t.med, 'na')}</fieldset>
                <fieldset>
                  <legend>{t.form.feeling}</legend>
                  <div className="keys keys--chips">
                    {FEELINGS.map((f) => (
                      <span key={f} className="key">
                        <input type="checkbox" name="feel" id={`feel-${f}`} value={f} />
                        <label htmlFor={`feel-${f}`}>{t.feelings[f]}</label>
                      </span>
                    ))}
                  </div>
                </fieldset>
                <div className="field">
                  <label htmlFor="fNote">{t.form.notes}</label>
                  <textarea id="fNote" name="note" maxLength={500} placeholder={t.form.notesPlaceholder} />
                </div>
              </div>
            </>
          )}

          <div className="form-actions">
            <button className="btn btn--primary" type="submit">{isLast && <Icon name="check" />}{isLast ? t.form.save : M.nextReading}</button>
            <button className="btn" type="button" onClick={onCancel}>{M.cancel}</button>
          </div>
        </form>
      )}
    </div>
  );
}
