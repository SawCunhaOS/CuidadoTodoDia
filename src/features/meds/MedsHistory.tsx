import { useStore } from '@/app/store';
import { EntryTable } from '@/features/history/EntryTable';
import { Figures } from '@/features/history/Figures';
import type { Checks } from '@/features/integrity/integrity';
import { periodStart } from '@/shared/lib/readings';
import { useI18n } from '@/shared/i18n';
import { Badge } from '@/shared/ui/Badge';
import { glue, medName, medSchedule, periodAdherence } from './lib/schedule';

/** Medicines of the profile, adherence for the period and every logged dose, newest first. */
export function MedsHistory({ periodo, checks }: { periodo: string; checks: Checks }) {
  const { profile, now } = useStore();
  const i18n = useI18n(), { t, f } = i18n, H = t.history, D = t.doses;
  const meds = profile.meds ?? [], min = periodStart(periodo, now)?.slice(0, 10) ?? '';
  const a = periodAdherence(profile, periodo, now);
  // by the scheduled time; an extra dose has only the time it was taken
  const rows = (profile.medLogs ?? []).filter((l) => l.date >= min).map((l) => ({ ...l, dt: l.time ? `${l.date}T${l.time}` : l.at })).sort((x, y) => y.dt.localeCompare(x.dt));
  return (
    <>
      <div className="history__main">
        {a && <><Figures items={[[t.report.kpiAdherence, `${a.pct}%`], [t.report.kpiDoses, `${a.taken} / ${a.expected}`]]} /><p className="help">{D.adherenceNote}</p></>}
        {!meds.length ? <p className="empty">{t.meds.empty}</p> : (
          <ul className="doses">{meds.map((m) => <li key={m.id}><p><strong>{medName(m)}</strong><small>{[m.dose && glue(m.dose), medSchedule(m, i18n)].filter(Boolean).join(' · ')}</small></p></li>)}</ul>
        )}
      </div>
      <EntryTable title={H.medLogs} category="medLog" checks={checks} rows={rows} empty={H.medLogsEmpty}
        columns={[
          { label: H.medCols.med, kind: 'text', cell: (l) => l.medName },
          { label: H.medCols.status, kind: 'tag', cell: (l) => <Badge sev={l.status === 'skipped' ? 2 : 0}>{H.medStatus[l.status]}</Badge> },
          { label: D.reason, kind: 'more', cell: (l) => l.reason && D.reasons[l.reason] },
          { label: H.takenAt, kind: 'more', cell: (l) => l.status === 'taken' && f.dateTime(l.at) },
        ]} />
    </>
  );
}
