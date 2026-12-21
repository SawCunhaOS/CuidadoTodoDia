import { useStore } from '@/app/store';
import { AnthroForm } from '@/features/anthro/AnthroForm';
import { GlucoseForm } from '@/features/glucose/GlucoseForm';
import { TodayDoses } from '@/features/meds/TodayDoses';
import { ForWhom } from '@/features/profiles/ForWhom';
import { MeasureFlow } from '@/features/readings/MeasureFlow';
import { RegisterKinds } from '@/features/register/RegisterKinds';
import { useI18n } from '@/shared/i18n';
import { SheetDialog } from './SheetDialog';
import { useSheet } from './useSheet';

/** "Register" from any page: what to log, then its form. Saving closes the sheet and says so on the page behind it. */
export function RegisterHost() {
  const { saveReading, say } = useStore();
  const { t } = useI18n();
  const { sheet } = useSheet();
  const pick = sheet === 'registrar=tipo' || sheet === 'registrar=remedio';
  return (
    <SheetDialog open={!!sheet?.startsWith('registrar=')} labelledBy={pick ? 'sheetTitle' : 'formTitle'} className={sheet === 'registrar=pressao' ? 'sheet--full' : undefined}>
      {(close) => {
        const saved = (text: string, hypo = false) => { say({ text, hypo }); close({ saved: true }); };
        return (
          <>
            {pick && <div className="entry__head"><h2 id="sheetTitle" tabIndex={-1}>{sheet === 'registrar=tipo' ? t.nav.register : t.doses.title}</h2><ForWhom /></div>}
            {sheet === 'registrar=tipo' && <RegisterKinds />}
            {sheet === 'registrar=remedio' && <TodayDoses />}
            {sheet === 'registrar=pressao' && <MeasureFlow onSave={(r) => saved(saveReading(r))} onCancel={close} />}
            {sheet === 'registrar=glicemia' && <GlucoseForm onDone={saved} onCancel={close} />}
            {sheet === 'registrar=peso' && <AnthroForm onDone={saved} onCancel={close} />}
          </>
        );
      }}
    </SheetDialog>
  );
}
