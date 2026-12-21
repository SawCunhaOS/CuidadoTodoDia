import { useState, type ReactNode } from 'react';
import { useStore } from '@/app/store';
import type { Sheet } from '@/app/sheet';
import { useSheet } from '@/app/useSheet';
import type { Turno } from '@/shared/lib/clinical';
import type { DayDose, DayShift } from '@/shared/lib/day';
import { medName } from '@/features/meds/lib/schedule';
import { classifyGlucose } from '@/shared/lib/glucose';
import { useI18n } from '@/shared/i18n';
import { Badge } from '@/shared/ui/Badge';
import { Icon, type IconName } from '@/shared/ui/Icon';

interface RowProps { icon: IconName; label: string; time?: string; value?: ReactNode; sub?: ReactNode; note?: string; fresh?: boolean; children?: ReactNode }

/** One line of a compartment. `time` sits by the label; the desktop grid, whose labels are in the margin, shows it under the value. */
function Row({ icon, label, time, value, sub, note, fresh, children }: RowProps) {
  return (
    <div className="shift__row" data-fresh={fresh || undefined}>
      <Icon name={icon} size={22} />
      <div className="shift__text">
        <span className="shift__label">{label}{time && <>, <span className="num">{time}</span></>}</span>
        {value != null && <strong className="shift__value num">{value}</strong>}
        {sub && <span className="shift__sub">{sub}{time && <span className="wide-only num" aria-hidden="true">, {time}</span>}{note && ` · ${note}`}</span>}
      </div>
      {children}
    </div>
  );
}

/**
 * The signature: the day as one pill organiser. Each shift is a compartment with its pressure, glucose and doses.
 * On phones only the current one is open and the others say what they hold; tablets show the three side by side;
 * the desktop lines them up as a grid (columns = shifts, rows = kinds), to compare the same thing across the day.
 */
export function DayOrganiser({ shifts, missed }: { shifts: DayShift[]; missed: DayDose[] }) {
  const { justSaved } = useStore();
  const { t, f } = useI18n(), T = t.today;
  const { open } = useSheet();
  const [unfolded, setUnfolded] = useState<Turno[]>([]);
  const hasMeds = shifts.some((s) => s.doses.length || s.extras.length);
  const late = new Set(missed.map((d) => d.id));

  const measure = (sheet: Sheet, label: string) => <button className="btn shift__btn" type="button" aria-haspopup="dialog" aria-label={label} onClick={() => open(sheet)}>{T.measure}</button>;
  const doseStatus = (d: DayDose) => (d.log?.status === 'taken' ? t.doses.takenAt(f.time(d.log.at.slice(11, 16))) : d.log ? t.doses.skippedLabel
    : late.has(d.id) ? T.doseMissed(f.time(d.time)) : f.time(d.time));

  /** What a folded shift holds, or still expects, in one line. */
  function summary(s: DayShift): string {
    const taken = s.doses.filter((d) => d.log?.status === 'taken').length + s.extras.length, open = s.doses.filter((d) => late.has(d.id)).length, ahead = s.doses.filter((d) => !d.log).length - open;
    return [
      s.reading ? `${s.reading.sys}/${s.reading.dia}` : s.reminder && T.bpAt(f.time(s.reminder)), s.glucose && `${s.glucose.value} mg/dL`,
      taken && T.taken(taken), open && T.missed(open), ahead && T.doses(ahead),
    ].filter(Boolean).join(' · ') || T.noRecord;
  }

  return (
    <section className="organiser" aria-label={T.day} data-meds={hasMeds || undefined}>
      <div className="organiser__labels" aria-hidden="true">
        <span><Icon name="heart" size={22} />{T.kinds.bp}</span>
        <span><Icon name="drop" size={22} />{T.kinds.glucose}</span>
        {hasMeds && <span><Icon name="pill" size={22} />{T.dosesRow}</span>}
      </div>
      {shifts.map((s) => {
        const { reading: bp, glucose: g, key } = s, id = `shift-${key}`, shown = s.current || unfolded.includes(key);
        const low = g && classifyGlucose(g.value, g.moment, undefined, 'adult'); // only the low-glucose mark, the same for everyone
        const count = (n: number) => (n > 1 ? T.turnCount(n) : undefined);
        return (
          <section key={key} className="shift" data-tone={key} data-current={s.current || undefined} data-open={shown} aria-labelledby={id}>
            <header className="shift__head">
              <h2 id={id}>{t.turnos[key]}</h2>
              {s.current && <span className="shift__now">{T.now}</span>}
              <span className="shift__range">{t.turnoRange[key]}</span>
              {!s.current && (
                <button className="shift__toggle" type="button" aria-expanded={shown} aria-labelledby={`${id} ${id}-sum`}
                  onClick={() => setUnfolded(shown ? unfolded.filter((k) => k !== key) : [...unfolded, key])}>
                  <span id={`${id}-sum`}>{summary(s)}</span><Icon name="down" />
                </button>
              )}
            </header>
            <div className="shift__body">
              {bp ? (
                <Row icon="heart" label={T.kinds.bp} time={f.time(bp.dt.slice(11, 16))} value={`${bp.sys}/${bp.dia}`} fresh={bp.id === justSaved}
                  sub={bp.bpm ? `${bp.bpm} ${t.history.cols.bpm}` : 'mmHg'} note={count(s.readings)} />
              ) : <Row icon="heart" label={T.kinds.bp} sub={s.reminder ? T.reminderAt(f.time(s.reminder)) : T.noRecord}>{s.current && measure('registrar=pressao', t.measure.startBp)}</Row>}
              {g ? (
                <Row icon="drop" label={T.glucoseAt[g.moment]} time={f.time(g.dt.slice(11, 16))} value={g.value} fresh={g.id === justSaved}
                  sub={<>mg/dL{T.moment[g.moment] && <span className="wide-only" aria-hidden="true"> {T.moment[g.moment]}</span>}</>} note={count(s.glucoses)}>
                  {low && (low.key === 'hypo1' || low.key === 'hypo2') && <Badge sev={low.sev!}>{t.glucose.cls[low.key]}</Badge>}
                </Row>
              ) : <Row icon="drop" label={T.kinds.glucose} sub={T.noRecord}>{s.current && measure('registrar=glicemia', t.glucose.start)}</Row>}
              {hasMeds && (
                <div className="shift__doses">
                  {s.doses.map((d) => (
                    // the whole line opens the day's doses, to log, skip or undo
                    <button key={d.id} className="shift__row shift__dose" type="button" aria-haspopup="dialog" data-missed={late.has(d.id) || undefined} data-fresh={d.id === justSaved || undefined} onClick={() => open('registrar=remedio')}>
                      <Icon name="pill" size={22} /><span className="shift__text"><span className="shift__label">{medName(d.med)}</span><span className="shift__sub">{doseStatus(d)}</span></span>
                    </button>
                  ))}
                  {s.extras.map((l) => <Row key={l.id} icon="pill" label={l.medName} sub={t.doses.extraAt(f.time(l.at.slice(11, 16)))} />)}
                  {!s.doses.length && !s.extras.length && <p className="wide-only shift__none">{T.noDose}</p>}
                </div>
              )}
            </div>
          </section>
        );
      })}
    </section>
  );
}
