import { Fragment } from 'react';
import { NavLink, useLocation } from 'react-router';
import { useFilters } from '@/features/history/useFilters';
import { useI18n } from '@/shared/i18n';
import { Icon } from '@/shared/ui/Icon';
import { NAV_ITEMS, REGISTER_AFTER } from './navItems';
import { useSheet } from './useSheet';

/** The sections: a bottom bar in the app, with Register in thumb reach at its centre; a list in the desktop sidebar. */
export function NavBar() {
  const { t } = useI18n();
  const { pathname } = useLocation();
  const { search } = useFilters();
  const { open } = useSheet();
  return (
    <nav className="nav" aria-label={t.nav.sections}>
      {NAV_ITEMS.map(({ to, label, icon, filters, within }, i) => (
        <Fragment key={to}>
          {i === REGISTER_AFTER && (
            <button className="nav__register" type="button" aria-haspopup="dialog" onClick={() => open('registrar=tipo')}>
              <span className="nav__plus"><Icon name="plus" size={28} /></span><span>{t.nav.register}</span>
            </button>
          )}
          <NavLink to={{ pathname: to, search: filters ? search : '' }} end={to === '/'} data-within={within}
            data-holds={NAV_ITEMS.some((x) => x.within === to && x.to === pathname) || undefined}>
            <Icon name={icon} size={24} /><span>{t.nav[label]}</span>
          </NavLink>
        </Fragment>
      ))}
    </nav>
  );
}
