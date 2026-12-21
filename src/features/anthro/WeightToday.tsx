import { useStore } from '@/app/store';
import { bmiOf, whtrOf } from '@/shared/lib/anthro';
import { localISO } from '@/shared/lib/clinical';
import { useI18n } from '@/shared/i18n';

/** The last weighing in a neutral strip: weight, BMI and waist/height as numbers. Their references are in History. */
export function WeightToday() {
  const { profile, now } = useStore();
  const { t, f } = useI18n(), C = t.today.cards;
  const last = profile.anthro?.at(-1);
  if (!last) return null;
  const old = last.dt.slice(0, 10) !== localISO(now).slice(0, 10);
  const cells: [string, string][] = [[C.weight, `${f.number(last.weightKg)} kg`], [C.bmi, f.number(bmiOf(last.weightKg, last.heightCm))]];
  if (last.waistCm) cells.push([C.whtr, f.number(whtrOf(last.waistCm, last.heightCm))]);
  return (
    <section className="weight" aria-label={C.label}>
      <dl>{cells.map(([k, v]) => <div key={k}><dt>{k}</dt><dd className="num">{v}</dd></div>)}</dl>
      {old && <p className="help">{C.at(f.date(last.dt))}</p>}
    </section>
  );
}
