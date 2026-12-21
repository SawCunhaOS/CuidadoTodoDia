import { NavLink } from 'react-router';
import { useStore } from '@/app/store';
import { useFilters } from '@/features/history/useFilters';
import { useI18n } from '@/shared/i18n';
import { REPORT_TABS } from './navItems';

/** Segments at the top of the pages the app reaches through Report; the desktop sidebar already lists them. */
export function ReportTabs() {
  const { readOnly } = useStore();
  const { t } = useI18n(), R = t.report.tabs;
  const { search } = useFilters();
  if (readOnly) return null;
  return (
    <nav className="segments segments--app no-print" aria-label={R.title}>
      {REPORT_TABS.map(({ to, label }) => <NavLink key={to} to={{ pathname: to, search }} replace>{R[label]}</NavLink>)}
    </nav>
  );
}
