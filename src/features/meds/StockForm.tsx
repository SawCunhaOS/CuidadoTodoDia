import { useState, type SubmitEvent } from 'react';
import { useStore } from '@/app/store';
import { ForWhom } from '@/features/profiles/ForWhom';
import { localISO } from '@/shared/lib/clinical';
import { decimal, field } from '@/shared/lib/form';
import type { Med } from '@/shared/lib/meds';
import { MAX_QTY, addStock, cleanStock, type Stock } from '@/shared/lib/stock';
import { useI18n } from '@/shared/i18n';
import { Icon } from '@/shared/ui/Icon';
import { stockText } from './lib/stockText';

interface Props { med: Med; /** `add`: bought more; `fix`: what there is now, and how it is counted */ mode: 'add' | 'fix'; onSaved: (message: string) => void; onCancel: () => void }

/** Counting one medicine: only what the person says they have, minus the doses they log. */
export function StockForm({ med, mode, onSaved, onCancel }: Props) {
  const { profile, now, changeProfile } = useStore();
  const i18n = useI18n(), { t, f } = i18n, S = t.stock, stock = med.stock;
  const [error, setError] = useState<{ id: string; msg: string } | null>(null);
  const text = (m: Med) => stockText(m, profile.medLogs ?? [], localISO(now), i18n);
  const setStock = (next: Stock | undefined) => changeProfile((p) => ({ ...p, meds: p.meds?.map(({ stock: _old, ...m }) => (m.id === med.id ? { ...m, ...(next ? { stock: next } : {}) } : { ...m, ...(_old ? { stock: _old } : {}) })) }));

  function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget), qty = decimal(field(fd, 'qty'));
    const fail = (id: string, msg: string) => { setError({ id, msg }); document.getElementById(id)?.focus(); };
    if (mode === 'add') {
      if (!(qty > 0 && qty <= MAX_QTY)) { fail('stQty', S.errAdd); return; }
      changeProfile((p) => addStock(p, med.id, qty));
      const after = addStock({ ...profile, meds: [med] }, med.id, qty).meds![0];
      onSaved(S.saved(med.name, text(after)));
      return;
    }
    const perDose = decimal(field(fd, 'perDose')), warnDays = decimal(field(fd, 'warnDays'));
    if (!(qty >= 0 && qty <= MAX_QTY)) { fail('stQty', S.errQty); return; }
    if (!(perDose >= 0.01 && perDose <= 100)) { fail('stDose', S.errDose); return; }
    if (!(Number.isInteger(warnDays) && warnDays >= 1 && warnDays <= 60)) { fail('stWarn', S.errWarn); return; }
    const next = cleanStock({ qty, perDose, warnDays })!;
    setStock(next);
    onSaved(S.saved(med.name, text({ ...med, stock: next })));
  }

  const input = (id: string, name: string, label: string, value?: string, hint?: string) => (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input type="text" inputMode="decimal" autoComplete="off" id={id} name={name} defaultValue={value} aria-invalid={error?.id === id || undefined} aria-describedby={error?.id === id ? 'stErr' : hint ? `${id}Hint` : undefined} />
      {hint && <p className="help" id={`${id}Hint`}>{hint}</p>}
      {error?.id === id && <p className="field__error" id="stErr">{error.msg}</p>}
    </div>
  );
  return (
    <form className="entry" onSubmit={submit} noValidate aria-labelledby="sheetTitle">
      <div className="entry__head"><h2 id="sheetTitle" tabIndex={-1}>{mode === 'add' ? S.boughtTitle(med.name) : S.fixTitle(med.name)}</h2><ForWhom /></div>
      {stock && <p>{text(med)}.</p>}
      {input('stQty', 'qty', mode === 'add' ? S.add : S.qty, mode === 'fix' && stock ? f.number(stock.qty).replace(/\.(?=\d{3})/g, '') : undefined)}
      {mode === 'fix' && input('stDose', 'perDose', S.perDose, f.number(stock?.perDose ?? 1), S.perDoseHint)}
      {mode === 'fix' && input('stWarn', 'warnDays', S.warnDays, String(stock?.warnDays ?? 7))}
      <p className="help">{S.hint}</p>
      {mode === 'fix' && stock && <button className="btn btn--text entry__guide" type="button" onClick={() => { setStock(undefined); onSaved(S.stopped(med.name)); }}>{S.stop}</button>}
      <div className="form-actions">
        <button className="btn btn--primary" type="submit"><Icon name="check" />{S.save}</button>
        <button className="btn" type="button" onClick={onCancel}>{t.measure.cancel}</button>
      </div>
    </form>
  );
}
