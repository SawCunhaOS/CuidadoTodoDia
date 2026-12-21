import { useStore } from '@/app/store';
import { SheetDialog } from '@/app/SheetDialog';
import { useSheet } from '@/app/useSheet';
import { MedForm } from '@/features/meds/MedForm';
import { medLabel, medSchedule } from '@/features/meds/lib/schedule';
import { useI18n } from '@/shared/i18n';
import { Icon } from '@/shared/ui/Icon';

/** Medicines as their own page: the list from the prescription; a tap opens one to edit, in a sheet (?remedio=<id> or novo). */
export function MedsPage() {
  const { profile, say } = useStore();
  const i18n = useI18n(), { t } = i18n, M = t.meds;
  const { sheet, open } = useSheet();
  const meds = profile.meds ?? [];
  const id = sheet?.startsWith('remedio=') ? sheet.slice('remedio='.length) : null, editing = meds.find((m) => m.id === id) ?? null;
  return (
    <section className="meds-page" aria-labelledby="pageTitle">
      <h1 id="pageTitle" tabIndex={-1}>{M.page}</h1>
      {meds.length ? (
        <ul className="meds rows">
          {meds.map((m) => (
            <li key={m.id} data-paused={!m.active || undefined}>
              <button className="row" type="button" aria-haspopup="dialog" onClick={() => open(`remedio=${m.id}`)}>
                <Icon name="pill" size={24} />
                <span className="row__main"><strong>{medLabel(m)}</strong><small>{medSchedule(m, i18n)}</small></span>
                <span className="row__value">{M.edit}</span><Icon name="chevron" size={18} />
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="empty">{M.empty}</p>}
      <button className="btn btn--primary meds-page__add" type="button" aria-haspopup="dialog" onClick={() => open('remedio=novo')}><Icon name="plus" />{M.addNew}</button>
      <p className="help">{M.warning}</p>
      {/* an id that is not in the list (another person's, an old link) opens nothing */}
      <SheetDialog open={id === 'novo' || !!editing} labelledBy="sheetTitle">
        {(close) => <MedForm med={editing} onSaved={(text) => { say({ text }); close({ saved: true }); }} onCancel={close} />}
      </SheetDialog>
    </section>
  );
}
