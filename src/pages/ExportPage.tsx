import { Link } from 'react-router';
import { ReportTabs } from '@/app/ReportTabs';
import { ExportPanel } from '@/features/exports/ExportPanel';
import { useFilteredRows, useFilters } from '@/features/history/useFilters';
import { useI18n } from '@/shared/i18n';

/** Reports, spreadsheet, share link and backup, all from the filtered set chosen in History. */
export function ExportPage() {
  const { t } = useI18n();
  const { filters, search } = useFilters();
  const rows = useFilteredRows(filters);
  const period = t.history.period(filters.periodo);
  return (
    <section className="stack" aria-labelledby="pageTitle">
      <ReportTabs />
      <div className="page-head">
        <h1 id="pageTitle" tabIndex={-1}>{t.exports.title}</h1>
        <p>
          {t.exports.summary(period, rows.length)}{' '}
          <Link className="btn btn--text" to={{ pathname: '/historico', search }}>{t.exports.adjust}</Link>
        </p>
      </div>
      <ExportPanel rows={rows} period={period} periodo={filters.periodo} />
    </section>
  );
}
