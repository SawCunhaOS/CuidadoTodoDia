import { useMemo } from 'react';
import { useStore } from '@/app/store';
import { EntryTable } from '@/features/history/EntryTable';
import { Figures } from '@/features/history/Figures';
import { ValueChart } from '@/features/history/HistoryCharts';
import type { Checks } from '@/features/integrity/integrity';
import { adequateWeight, bmiOf, classifyBmi, classifyWhtr, whtrOf } from '@/shared/lib/anthro';
import { periodStart } from '@/shared/lib/readings';
import { useI18n } from '@/shared/i18n';
import { Badge } from '@/shared/ui/Badge';

/** Weight entries of the chosen period with BMI, the SISVAN reference for the age and the change since the previous entry. */
export function AnthroHistory({ periodo, checks }: { periodo: string; checks: Checks }) {
  const { profile, age, now } = useStore();
  const { t, f } = useI18n(), A = t.anthro;
  const all = profile.anthro ?? [], last = all.at(-1), prev = all.at(-2);
  const min = periodStart(periodo, now), years = age?.years ?? null, rows = useMemo(() => (profile.anthro ?? []).filter((a) => !min || a.dt >= min), [profile.anthro, min]);
  const points = useMemo(() => rows.map((a) => ({ dt: a.dt, value: a.weightKg })), [rows]);
  const range = last && adequateWeight(last.heightCm, years), diff = last && prev ? Math.round((last.weightKg - prev.weightKg) * 10) / 10 : null;
  const signed = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + f.number(Math.abs(n));
  return (
    <>
      {last && (
        <div className="history__main answer">
          <Figures items={[[t.report.kpiLastWeight, `${f.number(last.weightKg)} kg`], [A.bmi, f.number(bmiOf(last.weightKg, last.heightCm))]]} />
          <ValueChart points={points} title={A.weight} />
          {diff !== null && <p>{A.diff(signed(diff), f.date(prev!.dt))}</p>}
          {range && <p>{A.adequate(f.number(range[0]), f.number(range[1]))}</p>}
          <p className="help">{years !== null && years < 20 ? A.under20 : `${A.scheme[years !== null && years >= 60 ? 'elderly' : 'adult']}. ${A.note}`} {A.source}</p>
        </div>
      )}
      <EntryTable title={A.history} category="anthro" checks={checks} rows={[...rows].reverse()} empty={A.empty}
        columns={[
          { label: A.cols.weight, kind: 'main', cell: (a) => `${f.number(a.weightKg)} kg` },
          { label: A.cols.cls, kind: 'tag', cell: (a) => { const c = classifyBmi(bmiOf(a.weightKg, a.heightCm), years); return c && <Badge sev={c.sev}>{A.cls[c.key]}</Badge>; } },
          { label: A.cols.bmi, kind: 'more', cell: (a) => f.number(bmiOf(a.weightKg, a.heightCm)) },
          { label: A.cols.waist, kind: 'more', cell: (a) => {
            if (!a.waistCm) return null;
            const w = whtrOf(a.waistCm, a.heightCm), c = classifyWhtr(w);
            return <>{f.number(w)} <Badge sev={c.sev}>{A.whtrCls[c.key]}</Badge></>;
          } },
          { label: t.form.notes, kind: 'more', cell: (a) => a.note },
        ]} />
    </>
  );
}
