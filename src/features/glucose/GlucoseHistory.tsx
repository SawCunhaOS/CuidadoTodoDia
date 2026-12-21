import { useMemo } from 'react';
import { useStore } from '@/app/store';
import { EntryTable } from '@/features/history/EntryTable';
import { Figures } from '@/features/history/Figures';
import { ValueChart } from '@/features/history/HistoryCharts';
import type { Checks } from '@/features/integrity/integrity';
import { classifyGlucose, shareInRange, targetGroup } from '@/shared/lib/glucose';
import { periodStart } from '@/shared/lib/readings';
import { useI18n } from '@/shared/i18n';
import { Badge } from '@/shared/ui/Badge';

/** Glucose readings of the chosen period, newest first, with the reference that applies to this profile. */
export function GlucoseHistory({ periodo, checks }: { periodo: string; checks: Checks }) {
  const { profile, age, now } = useStore();
  const { t } = useI18n(), G = t.glucose;
  const min = periodStart(periodo, now), rows = useMemo(() => (profile.glucose ?? []).filter((g) => !min || g.dt >= min), [profile.glucose, min]);
  const points = useMemo(() => rows.map((g) => ({ dt: g.dt, value: g.value })), [rows]);
  const group = targetGroup(age?.years ?? null, profile.elderlyCare), pct = shareInRange(rows);
  const read = (g: (typeof rows)[number]) => classifyGlucose(g.value, g.moment, profile.diabetesMode, group);
  return (
    <>
      {rows.length > 0 && (
        <div className="history__main answer">
          <Figures items={[[t.report.kpiGluMean, `${Math.round(rows.reduce((a, g) => a + g.value, 0) / rows.length)} mg/dL`], [t.report.kpiGluRange, `${pct}%`]]} />
          <ValueChart points={points} title={G.value} />
          <p className="help">{profile.diabetesMode === 'treatment' ? G.source : `${G.monitoringNote} ${G.capillaryNote}`}</p>
        </div>
      )}
      <EntryTable title={G.history} category="glucose" checks={checks} rows={[...rows].reverse()} empty={G.empty}
        columns={[
          { label: G.cols.value, kind: 'main', cell: (g) => g.value },
          { label: G.cols.cls, kind: 'tag', cell: (g) => { const c = read(g); return c.sev !== null && <Badge sev={c.sev}>{G.cls[c.key]}</Badge>; } },
          { label: G.cols.moment, kind: 'more', cell: (g) => { const c = read(g); return [G.momentsShort[g.moment], c.range && G.target(c.range[0], c.range[1])].filter(Boolean).join(' · '); } },
          { label: G.cols.notes, kind: 'more', cell: (g) => [...g.tags.map((x) => G.tagLabels[x]), g.note].filter(Boolean).join(' · ') },
        ]} />
    </>
  );
}
