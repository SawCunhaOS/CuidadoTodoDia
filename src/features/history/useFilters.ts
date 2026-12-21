import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useStore } from '@/app/store';
import { localISO } from '@/shared/lib/clinical';
import { DEFAULT_FILTERS, filterReadings, previousWindow, type Filters } from '@/shared/lib/readings';

const KEYS = Object.keys(DEFAULT_FILTERS) as (keyof Filters)[];

/**
 * Filters live in the URL query, so a view can be bookmarked and survives a reload. On a shared link they stay in
 * memory: writing the query again would re-encode the data it carries and break the link on reload.
 */
export function useFilters() {
  const [params, setParams] = useSearchParams();
  const { scheme, readOnly } = useStore();
  const [local, setLocal] = useState<Filters>(DEFAULT_FILTERS);
  const filters = { ...(readOnly ? local : DEFAULT_FILTERS) };
  for (const k of KEYS) { const v = params.get(k); if (v) filters[k] = v; }
  // a band from another age scheme (after switching profile) is ignored rather than emptying the list
  if (filters.faixa && !scheme.classes.some((c) => c.key === filters.faixa)) filters.faixa = '';

  const setFilters = (next: Filters) => (readOnly ? setLocal(next) : setParams((prev) => {
    const q = new URLSearchParams(prev);
    for (const k of KEYS) if (next[k] && next[k] !== DEFAULT_FILTERS[k]) q.set(k, next[k]); else q.delete(k);
    return q;
  }, { replace: true, preventScrollReset: true }));

  /** Query string with only the filters, to carry them between History, Report and Export. */
  const search = new URLSearchParams(KEYS.filter((k) => filters[k] !== DEFAULT_FILTERS[k]).map((k) => [k, filters[k]])).toString();
  return { filters, setFilters, search: search ? '?' + search : '' };
}

/** The active profile's readings under the current filters; stable until data, filters or the day change. */
export function useFilteredRows(filters: Filters) {
  const { profile, scheme, now } = useStore();
  const filterKey = JSON.stringify(filters), dayKey = localISO(now).slice(0, 10);
  return useMemo(
    () => filterReadings(profile.records, JSON.parse(filterKey) as Filters, scheme, new Date(dayKey + 'T12:00:00')),
    [profile.records, filterKey, scheme, dayKey],
  );
}

/** The same filters over the equally long period before (null for the whole history), for the comparison. */
export function usePreviousRows(filters: Filters) {
  const { profile, scheme, now } = useStore();
  const filterKey = JSON.stringify(filters), dayKey = localISO(now).slice(0, 10);
  return useMemo(
    () => previousWindow(profile.records, JSON.parse(filterKey) as Filters, scheme, new Date(dayKey + 'T12:00:00')),
    [profile.records, filterKey, scheme, dayKey],
  );
}
