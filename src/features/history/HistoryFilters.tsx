import { useId } from 'react';
import { useStore } from '@/app/store';
import { FEELINGS, TURNO_KEYS } from '@/shared/lib/clinical';
import { useI18n } from '@/shared/i18n';
import { DEFAULT_FILTERS, type Filters } from '@/shared/lib/readings';

const PERIODS = ['1', '7', '15', '30', '90', '365', '730', '1825', '3650', 'all'];

/** Period only: the filter every kind of entry and the report share. */
export function PeriodSelect({ value, onChange }: { value: string; onChange: (p: string) => void }) {
  const { t } = useI18n(), id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{t.history.filters.period}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        {PERIODS.map((p) => <option key={p} value={p}>{p === 'all' ? t.history.filters.everything : t.history.period(p)}</option>)}
      </select>
    </div>
  );
}

/** How many filters besides the period are narrowing the blood pressure list. */
export const activeFilters = (f: Filters) => [f.turno, f.sentimento, f.faixa, f.busca].filter(Boolean).length;

/**
 * Period and, for blood pressure (`all`), shift, feeling, pressure band (from the age scheme) and text; all combinable
 * and controlled by the caller: on one line on desktop, in a sheet in the app.
 */
export function HistoryFilters({ filters, all, onChange }: { filters: Filters; all: boolean; onChange: (f: Filters) => void }) {
  const { scheme } = useStore();
  const { t } = useI18n(), L = t.history.filters, id = useId();
  const set = (k: keyof Filters) => (e: { target: { value: string } }) => onChange({ ...filters, [k]: e.target.value });
  return (
    <form className="filters" data-autosave onSubmit={(e) => e.preventDefault()} onReset={(e) => { e.preventDefault(); onChange(DEFAULT_FILTERS); }}>
      <PeriodSelect value={filters.periodo} onChange={(periodo) => onChange({ ...filters, periodo })} />
      {all && (
        <>
          <div className="field">
            <label htmlFor={`${id}t`}>{L.shift}</label>
            <select id={`${id}t`} value={filters.turno} onChange={set('turno')}>
              <option value="">{L.all}</option>{TURNO_KEYS.map((k) => <option key={k} value={k}>{t.turnos[k]}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor={`${id}f`}>{L.feeling}</label>
            <select id={`${id}f`} value={filters.sentimento} onChange={set('sentimento')}>
              <option value="">{L.all}</option>{FEELINGS.map((f) => <option key={f} value={f}>{t.feelings[f]}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor={`${id}b`}>{L.band}</label>
            <select id={`${id}b`} value={filters.faixa} onChange={set('faixa')}>
              <option value="">{L.allBands}</option>{scheme.classes.map((c) => <option key={c.key} value={c.key}>{t.classes[c.key]}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor={`${id}s`}>{L.search}</label>
            <input type="search" id={`${id}s`} autoComplete="off" value={filters.busca} onChange={set('busca')} />
          </div>
          <button className="btn btn--text" type="reset">{L.clear}</button>
        </>
      )}
    </form>
  );
}
