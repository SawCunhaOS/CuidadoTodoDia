import type { I18n } from '@/shared/i18n';
import type { Med, MedLog } from '@/shared/lib/meds';
import { daysLeft } from '@/shared/lib/stock';

/** "Restam 12 comprimidos, para cerca de 6 dias"; empty when the medicine is not counted. */
export function stockText(m: Med, logs: MedLog[], nowISO: string, { t, f }: Pick<I18n, 't' | 'f'>): string {
  if (!m.stock) return '';
  const S = t.stock, { qty, perDose } = m.stock;
  if (!qty) return S.out;
  const left = S.left(f.number(qty), qty, S.unit(m.form, qty)), days = daysLeft(m, logs, nowISO);
  return qty < perDose ? `${left}, ${S.short}` : days === null ? left : `${left}, ${S.forDays(days)}`;
}
