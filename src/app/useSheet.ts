import { useLocation, useNavigate } from 'react-router';
import { readSheet, withSheet, type Sheet } from './sheet';

interface SheetState { sheet?: true; from?: Sheet }

/** History entry already being left: whoever asks to close it again (browser and app at once) is ignored. */
let leaving: string | null = null;
/** The sheet is on screen (again), so closing it may be asked. */
export const stayInSheet = () => { leaving = null; };

/** Opens and closes the sheet kept in the URL (see sheet.ts). Closing goes Back when the app opened it, so history never piles up. */
export function useSheet() {
  const location = useLocation(), navigate = useNavigate();
  const sheet = readSheet(location.search), state = (location.state ?? {}) as SheetState;
  const at = (s: Sheet | null) => ({ pathname: location.pathname, search: withSheet(location.search, s) });

  return {
    sheet,
    /** the sheet this one was opened from, to offer a way back to it */
    from: state.from,
    /** from inside a sheet, the new one takes its place: a single Back leaves both */
    open: (next: Sheet) => {
      if (sheet) void navigate(at(next), { replace: true, preventScrollReset: true, state: { ...state, from: state.from === next ? undefined : sheet } });
      else void navigate(at(next), { preventScrollReset: true, state: { sheet: true } satisfies SheetState });
    },
    close: () => {
      if (!sheet || leaving === location.key) return;
      leaving = location.key;
      if (state.sheet) void navigate(-1);
      else void navigate(at(null), { replace: true, preventScrollReset: true });
    },
  };
}
