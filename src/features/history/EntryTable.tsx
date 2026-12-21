import { useState, type ReactNode } from 'react';
import { useStore } from '@/app/store';
import { IntegrityBadge, useAnnul, type Checks } from '@/features/integrity/integrity';
import { localISO, turnoOf } from '@/shared/lib/clinical';
import type { Category } from '@/shared/lib/integrity';
import { shiftDate } from '@/shared/lib/readings';
import { useI18n } from '@/shared/i18n';
import { Icon } from '@/shared/ui/Icon';

/** `main`: the value; `text`: the main thing when it is a name; `tag`: a badge; `more`: unfolds in the app, a column on desktop. */
export interface EntryColumn<T> { label: string; kind: 'main' | 'text' | 'tag' | 'more'; cell: (row: T) => ReactNode }
export interface Entry { id: string; dt: string; hash?: string }
interface Props<T extends Entry> {
  title: string; count?: string; category: Category; checks: Checks;
  /** newest first */ rows: T[]; columns: EntryColumn<T>[]; empty: ReactNode;
}

const STEP = 30;
/** Rows kept in the page beyond what the screen shows, so the printout does not shrink with it. */
const ON_PAPER = 200;

/**
 * Entries of one kind, newest first, grouped by day (a day with a single entry carries its date in the row): rows that unfold in the app, a dense table on desktop, always a table
 * on paper. One markup, with the roles written out, since CSS turns the table into a grid on small screens.
 */
export function EntryTable<T extends Entry>({ title, count, category, checks, rows, columns, empty }: Props<T>) {
  const { now } = useStore();
  const { t, f } = useI18n(), R = t.records;
  const annul = useAnnul();
  const [limit, setLimit] = useState(STEP);
  const [open, setOpen] = useState<string | null>(null);
  const today = localISO(now).slice(0, 10);
  const dayName = (day: string) => {
    const name = f.longDay(new Date(day + 'T12:00:00')), dated = day.slice(0, 4) === today.slice(0, 4) ? name : `${name}, ${day.slice(0, 4)}`;
    return day === today ? R.today(dated) : day === shiftDate(today, -1) ? R.yesterday(dated) : dated;
  };
  const days: { day: string; from: number; rows: T[] }[] = [];
  rows.slice(0, Math.max(limit, ON_PAPER)).forEach((r, i) => {
    const day = r.dt.slice(0, 10);
    if (days.at(-1)?.day !== day) days.push({ day, from: i, rows: [] });
    days.at(-1)!.rows.push(r);
  });
  const more = () => {
    const next = rows[limit];
    setLimit(limit + STEP);
    requestAnimationFrame(() => (document.getElementById(`open-${next.id}`) ?? document.getElementById('entriesTitle'))?.focus());
  };
  const span = columns.length + 4;

  return (
    <section className="entries" aria-labelledby="entriesTitle">
      <div className="section-head"><h2 id="entriesTitle" tabIndex={-1}>{title}</h2>{count && <p>{count}</p>}</div>
      {!rows.length ? <div className="empty">{empty}</div> : (
        <table role="table" aria-labelledby="entriesTitle">
          <thead role="rowgroup">
            <tr role="row">
              <th role="columnheader"><span className="visually-hidden">{t.history.cols.shift}</span></th><th role="columnheader">{t.form.time}</th>
              {columns.map((c) => <th role="columnheader" key={c.label}>{c.label}</th>)}
              <th role="columnheader">{t.report.integrityLabel}</th><th role="columnheader" className="no-print"><span className="visually-hidden">{R.cols.actions}</span></th>
            </tr>
          </thead>
          {days.map(({ day, from, rows: list }) => (
            <tbody role="rowgroup" key={day}>
              <tr role="row" className={from < limit ? 'entries__day' : 'entries__day entries__late'} data-single={list.length === 1 || undefined}><th role="rowheader" scope="rowgroup" colSpan={span}>{dayName(day)}</th></tr>
              {list.map((r, i) => {
                const shown = open === r.id, turno = turnoOf(r.dt), time = f.time(r.dt.slice(11, 16));
                return (
                  <tr role="row" key={r.id} className={from + i < limit ? 'entries__row' : 'entries__row entries__late'} data-open={shown}>
                    <td role="cell"><span className="swatch" data-tone={turno} /><span className="visually-hidden">{t.turnos[turno]}</span></td>
                    <td role="cell" data-kind="time">{list.length === 1 && <span className="entries__date" aria-hidden="true">{r.dt.slice(0, 4) === today.slice(0, 4) ? f.dayShort(r.dt) : f.date(r.dt)}</span>}{time}</td>
                    {columns.map((c) => {
                      const value = c.cell(r);
                      return <td role="cell" key={c.label} data-kind={c.kind === 'text' ? 'main' : c.kind} data-text={c.kind === 'text' || undefined} data-l={c.label} data-none={!value || undefined}>{value || (c.kind === 'more' && '–')}</td>;
                    })}
                    <td role="cell" data-kind="more" data-l={t.report.integrityLabel} data-none={!checks || undefined}><IntegrityBadge checks={checks} category={category} id={r.id} hash={r.hash} /></td>
                    <td role="cell" data-kind="act"><button className="btn btn--text" type="button" onClick={() => annul(category, r.id)}>{t.integrity.annul}</button></td>
                    <td role="cell" data-kind="open">
                      <button id={`open-${r.id}`} className="entries__open" type="button" aria-expanded={shown} aria-label={R.details(time)} onClick={() => setOpen(shown ? null : r.id)}><Icon name="chevron" size={18} /></button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          ))}
        </table>
      )}
      {rows.length > limit && (
        <p className="entries__more">{R.showing(limit, rows.length)}<button className="btn" type="button" onClick={more}>{R.showMore(Math.min(STEP, rows.length - limit))}</button></p>
      )}
    </section>
  );
}
