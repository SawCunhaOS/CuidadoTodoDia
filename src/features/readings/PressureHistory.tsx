import { useStore } from '@/app/store';
import { EntryTable } from '@/features/history/EntryTable';
import { Figures } from '@/features/history/Figures';
import { BpmChart, PressureChart } from '@/features/history/HistoryCharts';
import { StatsRow } from '@/features/history/StatsRow';
import { SummaryTables } from '@/features/history/SummaryTables';
import { useFilteredRows, usePreviousRows } from '@/features/history/useFilters';
import type { Checks } from '@/features/integrity/integrity';
import { classifyBPM, classifyPA } from '@/shared/lib/clinical';
import { inReferenceShare, seriesText, stats, type Filters } from '@/shared/lib/readings';
import { useI18n } from '@/shared/i18n';
import { detailLabels } from '@/shared/i18n/labels';
import { Badge } from '@/shared/ui/Badge';
import { Fold } from '@/shared/ui/Fold';

/** Blood pressure of the period: the average and the share within the reference, the chart, then every reading. */
export function PressureHistory({ filters, onClearFilters, checks }: { filters: Filters; onClearFilters: () => void; checks: Checks }) {
  const { profile, scheme, age } = useStore();
  const { t } = useI18n(), H = t.history, R = t.records, c = R.cols;
  const rows = useFilteredRows(filters), previous = usePreviousRows(filters);
  const s = stats(rows), adult = !age || age.years >= 18, total = profile.records.length;
  // children need percentile tables, so no share is shown for them
  const share = !age || age.years >= 13 ? inReferenceShare(rows, scheme) : null, irregular = rows.filter((r) => r.irregular).length;
  return (
    <>
      {rows.length > 0 && (
        <div className="history__main">
          <div className="answer">
            <Figures items={[[t.report.kpiAvg, `${s.sys}/${s.dia}`], ...(share !== null ? [[H.stats.inRef, `${share}%`] as [string, string]] : [])]} />
            <PressureChart rows={rows} />
            {adult && <p className="help">{t.ref.homeShort}</p>}
            {irregular > 0 && <p className="help">{t.irregular.count(irregular)} {t.irregular.note}</p>}
          </div>
          <Fold id="moreNumbers" label={H.moreNumbers}>
            <StatsRow rows={rows} previous={previous} periodo={filters.periodo} />
            <BpmChart rows={rows} />
            <SummaryTables rows={rows} />
            {adult && <p className="help">{t.ref.homeNote}</p>}
          </Fold>
        </div>
      )}
      <EntryTable title={R.title} count={total ? R.count(rows.length, total) : undefined} category="bp" checks={checks} rows={[...rows].reverse()}
        empty={!total ? <><strong>{R.empty}</strong>{R.emptyHint}</> : <><strong>{R.filtered}</strong><button className="btn" type="button" onClick={onClearFilters}>{H.filters.clear}</button></>}
        columns={[
          { label: c.pa, kind: 'main', cell: (r) => `${r.sys}/${r.dia}` },
          { label: c.cls, kind: 'tag', cell: (r) => { const k = classifyPA(scheme, r.sys, r.dia); return <Badge sev={k.sev}>{t.classes[k.key]}</Badge>; } },
          { label: c.bpm, kind: 'more', cell: (r) => {
            const b = classifyBPM(scheme, r.bpm);
            return (b || r.irregular) && <>{r.bpm} {b && <Badge sev={b.sev}>{t.bpmClass[b.key]}</Badge>}{r.irregular && <> <span className="small">{t.irregular.short}</span></>}</>;
          } },
          { label: R.detailsShort, kind: 'more', cell: (r) => {
            const d = detailLabels(t, r);
            return [r.series && R.avgOf(r.series.length, seriesText(r)), d.arm && t.armDetail(d.arm), d.pos, r.med && r.med !== 'na' ? d.med : ''].filter(Boolean).join(', ');
          } },
          { label: R.notesShort, kind: 'more', cell: (r) => [detailLabels(t, r).feelings, r.note].filter(Boolean).join('. ') },
        ]} />
    </>
  );
}
