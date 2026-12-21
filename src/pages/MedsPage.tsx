import { useStore } from '@/app/store';
import { SheetDialog } from '@/app/SheetDialog';
import { sheetItem } from '@/app/sheet';
import { useSheet } from '@/app/useSheet';
import { MedForm } from '@/features/meds/MedForm';
import { StockForm } from '@/features/meds/StockForm';
import { glue, medName, medSchedule } from '@/features/meds/lib/schedule';
import { stockText } from '@/features/meds/lib/stockText';
import { Prescriptions } from '@/features/prescriptions/Prescriptions';
import { localISO } from '@/shared/lib/clinical';
import { MAX_MEDS } from '@/shared/lib/meds';
import { useI18n } from '@/shared/i18n';
import { Icon } from '@/shared/ui/Icon';

/** Medicines as their own page: the list from the prescription, what is left of each, and the prescriptions. A tap opens one to edit, in a sheet. */
export function MedsPage() {
  const { profile, now, say } = useStore();
  const i18n = useI18n(), { t } = i18n, M = t.meds, S = t.stock;
  const { sheet, open } = useSheet();
  const meds = profile.meds ?? [], full = meds.length >= MAX_MEDS;
  const find = (id: string | null) => meds.find((m) => m.id === id) ?? null;
  const item = sheetItem(sheet, 'remedio'), editing = find(item), bought = find(sheetItem(sheet, 'comprei')), counting = find(sheetItem(sheet, 'estoque')), stocked = bought ?? counting;
  return (
    <div className="meds-page">
      <section className="care" aria-labelledby="pageTitle">
        <h1 id="pageTitle" tabIndex={-1}>{M.page}</h1>
        {meds.length ? (
          <ul className="meds rows">
            {meds.map((m) => (
              <li key={m.id} data-paused={!m.active || undefined}>
                <button className="row" type="button" aria-haspopup="dialog" onClick={() => open(`remedio=${m.id}`)}>
                  <Icon name="pill" size={24} />
                  <span className="row__main"><strong>{medName(m)}</strong>{m.dose && <small>{glue(m.dose)}</small>}<small>{medSchedule(m, i18n)}</small></span>
                  <span className="row__value">{M.edit}</span><Icon name="chevron" size={18} />
                </button>
                <div className="meds__stock">
                  {m.stock ? (
                    <>
                      <p data-out={!m.stock.qty || undefined}>{stockText(m, profile.medLogs ?? [], localISO(now), i18n)}</p>
                      <button className="btn" type="button" aria-haspopup="dialog" aria-label={S.boughtTitle(m.name)} onClick={() => open(`comprei=${m.id}`)}>{S.bought}</button>
                      <button className="btn btn--text" type="button" aria-haspopup="dialog" aria-label={`${S.fix}: ${m.name}`} onClick={() => open(`estoque=${m.id}`)}>{S.fix}</button>
                    </>
                  ) : <button className="btn btn--text" type="button" aria-haspopup="dialog" aria-label={`${S.control}: ${m.name}`} onClick={() => open(`estoque=${m.id}`)}>{S.control}</button>}
                </div>
              </li>
            ))}
          </ul>
        ) : <p className="empty">{M.empty}</p>}
        {full ? <p className="help">{M.full}</p> : <button className="btn btn--primary care__add" type="button" aria-haspopup="dialog" onClick={() => open('remedio=novo')}><Icon name="plus" />{M.addNew}</button>}
        {meds.some((m) => m.stock) && <p className="help">{S.hint}</p>}
        <p className="help">{M.warning}</p>
      </section>
      <Prescriptions />
      {/* an id that is not in the list (another person's, an old link) opens nothing */}
      <SheetDialog open={(item === 'novo' && !full) || !!editing} labelledBy="sheetTitle">
        {(close) => <MedForm med={editing} onSaved={(text) => { say({ text }); close({ saved: true }); }} onCancel={close} />}
      </SheetDialog>
      <SheetDialog open={!!stocked && (!bought || !!bought.stock)} labelledBy="sheetTitle">
        {(close) => <StockForm med={stocked!} mode={bought ? 'add' : 'fix'} onSaved={(text) => { say({ text }); close({ saved: true }); }} onCancel={close} />}
      </SheetDialog>
    </div>
  );
}
