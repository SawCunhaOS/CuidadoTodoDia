import type { Messages } from '@/shared/i18n/messages/pt-BR';
import type { IconName } from '@/shared/ui/Icon';

export interface NavItem {
  to: string; label: keyof Messages['nav']; icon: IconName;
  /** carries the period and the filters along */ filters?: true;
  /** the app bar has room for four: there, this page is a segment inside the one named here (see REPORT_TABS) */ within?: string;
}

/** The only list of destinations. Order is the same in the bottom bar (app) and the sidebar (desktop). */
export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'today', icon: 'today' },
  { to: '/medicamentos', label: 'meds', icon: 'pill' },
  { to: '/historico', label: 'history', icon: 'history', filters: true },
  { to: '/consultas', label: 'visits', icon: 'calendar', within: '/relatorio' },
  { to: '/relatorio', label: 'report', icon: 'report', filters: true },
  { to: '/exportar', label: 'export', icon: 'export', filters: true, within: '/relatorio' },
];
/** The app bar puts Register, the main action, after this many destinations. */
export const REGISTER_AFTER = 2;

/** Pages reached through Report in the app, as segments at its top. */
export const REPORT_TABS: { to: string; label: keyof Messages['report']['tabs'] }[] = [
  { to: '/relatorio', label: 'report' },
  { to: '/consultas', label: 'visits' },
  { to: '/exportar', label: 'export' },
];
