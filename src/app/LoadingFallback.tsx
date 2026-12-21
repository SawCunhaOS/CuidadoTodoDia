import { useI18n } from '@/shared/i18n';

/** Shown while a lazy route's code is still on its way. */
export function LoadingFallback() {
  const { t } = useI18n();
  return <p className="loading">{t.loading}</p>;
}
