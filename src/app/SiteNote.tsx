import { useStore } from '@/app/store';
import { useI18n } from '@/shared/i18n';

/** The medical caveat in one line, at the end of every page; on desktop it is the whole footer. A shared link also lists the sources, since it has no Settings. */
export function SiteNote() {
  const { readOnly } = useStore();
  const { t } = useI18n();
  return (
    <footer className="site-note no-print">
      <p>{t.footer.short} <span className="wide-only">{t.footer.version(__APP_VERSION__)}.</span></p>
      {readOnly && <p>{t.footer.sources}</p>}
    </footer>
  );
}
