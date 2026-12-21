import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { SheetDialog } from '@/app/SheetDialog';
import { useSheet } from '@/app/useSheet';
import { AnthroHistory } from '@/features/anthro/AnthroHistory';
import { GlucoseHistory } from '@/features/glucose/GlucoseHistory';
import { HistoryFilters, activeFilters } from '@/features/history/HistoryFilters';
import { RECORD_TYPES, TYPE_KEY, asType, type RecordType } from '@/features/history/types';
import { useFilters } from '@/features/history/useFilters';
import { IntegritySection, useIntegrity } from '@/features/integrity/integrity';
import { MedsHistory } from '@/features/meds/MedsHistory';
import { PressureHistory } from '@/features/readings/PressureHistory';
import { DEFAULT_FILTERS, type Filters } from '@/shared/lib/readings';
import { useI18n } from '@/shared/i18n';
import { Icon } from '@/shared/ui/Icon';

/** Analysis, one kind of entry at a time (?tipo=...): the answer first, then the entries. Filters live in the URL. */
export function HistoryPage() {
  const { t } = useI18n(), H = t.history;
  const [params] = useSearchParams();
  const type = asType(params.get('tipo')), bp = type === 'pressao';
  const { filters, setFilters } = useFilters();
  const { sheet, open } = useSheet();
  const checks = useIntegrity();
  const periodo = filters.periodo, extra = bp ? activeFilters(filters) : 0;
  const typeSearch = (k: RecordType) => { const q = new URLSearchParams(params); if (k === 'pressao') q.delete('tipo'); else q.set('tipo', k); return q.toString(); };
  // closing the sheet goes Back to the address it was opened on, so its choice is written once the page is there again
  const chosen = useRef<Filters | null>(null);
  useEffect(() => {
    if (sheet || !chosen.current) return;
    const next = chosen.current;
    chosen.current = null;
    setFilters(next);
  });
  return (
    <div className="history" key={type}>
      <div className="page-head">
        <h1 id="pageTitle" tabIndex={-1}>{H.title}</h1>
        <p className="print-only">{H.period(periodo)}</p>
        <div className="history__tools">
          <button className="btn btn--round" type="button" aria-label={H.print} onClick={() => window.print()}><Icon name="print" /></button>
          <button className="btn history__sheet-btn" type="button" aria-haspopup="dialog" onClick={() => open('painel=filtros')}>
            <Icon name="filter" /><span className="visually-hidden">{H.filters.open}: </span>{H.short(periodo)}{extra > 0 && ` · ${extra}`}
          </button>
        </div>
      </div>
      <nav className="segments" aria-label={H.typesLabel}>
        {RECORD_TYPES.map((k) => <Link key={k} to={{ search: typeSearch(k) }} aria-current={k === type ? 'page' : undefined} replace preventScrollReset>{t.history.types[TYPE_KEY[k]]}</Link>)}
      </nav>
      <HistoryFilters filters={filters} all={bp} onChange={setFilters} />
      {bp && <PressureHistory filters={filters} onClearFilters={() => setFilters(DEFAULT_FILTERS)} checks={checks} />}
      {type === 'glicemia' && <GlucoseHistory periodo={periodo} checks={checks} />}
      {type === 'peso' && <AnthroHistory periodo={periodo} checks={checks} />}
      {type === 'remedios' && <MedsHistory periodo={periodo} checks={checks} />}
      <IntegritySection checks={checks} />
      <p className="print-only small">{t.report.footer}</p>
      <SheetDialog open={sheet === 'painel=filtros'} labelledBy="sheetTitle">
        {(close) => (
          <FilterSheet filters={filters} all={bp} onApply={(next) => { chosen.current = next; close(); }} />
        )}
      </SheetDialog>
    </div>
  );
}

/** The filters in the app: chosen together, applied by the button; closing without it changes nothing. */
function FilterSheet({ filters, all, onApply }: { filters: Filters; all: boolean; onApply: (f: Filters) => void }) {
  const { t } = useI18n(), F = t.history.filters;
  const [draft, setDraft] = useState(filters);
  return (
    <>
      <h2 id="sheetTitle" tabIndex={-1}>{F.open}</h2>
      <HistoryFilters filters={draft} all={all} onChange={setDraft} />
      <button className="btn btn--primary" type="button" onClick={() => onApply(draft)}>{F.apply}</button>
    </>
  );
}
