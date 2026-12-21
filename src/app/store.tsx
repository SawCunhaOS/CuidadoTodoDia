import { createContext, use, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { ageOf, classifyPA, localISO, schemeFor, type Age, type Scheme, type Turno } from '@/shared/lib/clinical';
import type { Category } from '@/shared/lib/integrity';
import { annulIn } from '@/shared/lib/readings';
import { needsSigning, signProfile } from '@/shared/lib/signing';
import { useI18n } from '@/shared/i18n';
import type { Profile, Reading } from '@/shared/lib/readings';
import { askPersist, createAppStore, newState, restore, type AppState, type Boot, type Engine } from '@/shared/lib/storage';
import { parseShare } from '@/features/exports/lib/share';

export type Mode = 'light' | 'dark';
/** What was just saved, said on the page it happened on; `hypo` stays until dismissed. */
export interface Flash { text: string; hypo?: boolean; undo?: () => void }

/* the system bar matches the top of the app: --color-paper in each mode (also in index.html) */
const BAR: Record<Mode, string> = { light: '#faf7ef', dark: '#080f0c' };
/** An open dialog, or a form marked data-hold, belongs to the person on screen: nobody else may take their place. */
const formOpen = () => !!document.querySelector('dialog[open], [data-hold]');

interface Store {
  state: AppState; profile: Profile; age: Age | null; scheme: Scheme;
  readOnly: boolean; engine: Engine; storageOk: boolean; nearFull: boolean; now: Date; mode: Mode; justSaved: string | null;
  flash: (Flash & { path: string; profileId: string }) | null;
  /** the person a tapped reminder was for, while a form of someone else is open */
  reminderFor: Profile | null;
  toggleMode: () => void; say: (f: Flash | null) => void; dismissReminder: () => void;
  selectProfile: (id: string) => void; patchProfile: (id: string, patch: Partial<Profile>) => void;
  /** changes the active profile from its latest state, all at once (a dose and its stock) */ changeProfile: (fn: (p: Profile) => Profile) => void;
  createProfile: (p: Profile) => void; deleteProfile: (id: string) => void; restoreProfile: (p: Profile) => string;
  saveReading: (r: Reading) => string;
  /** marks an entry as just saved, so Today can show where it landed */
  markSaved: (id: string) => void;
  /** takes an entry out of every list and average, keeping it (and its signature) with the reason */
  annul: (category: Category, id: string, reason: string) => void;
  setReminders: (r: Record<Turno, string>) => void;
}

const StoreContext = createContext<Store | null>(null);

export function useStore(): Store {
  const s = use(StoreContext);
  if (!s) throw new Error('useStore must be used inside <StoreProvider>');
  return s;
}

const currentMode = (): Mode => (document.documentElement.dataset.mode === 'dark' ? 'dark' : 'light');

export function StoreProvider({ boot, children }: { boot: Boot; children: ReactNode }) {
  // a share link opens a read-only copy that is never written to this browser's storage
  const { t } = useI18n();
  const [shared] = useState(() => parseShare(location.hash, t.exports.sharedName));
  const readOnly = !!shared;
  const [appStore] = useState(() => createAppStore(shared ? { ...newState(t.profiles.defaultName), profiles: [shared], activeId: shared.id } : restore(boot.raw, t.profiles.defaultName), shared ? null : boot.engine));
  const { state, storageOk, nearFull } = useSyncExternalStore(appStore.subscribe, appStore.getSnapshot);
  const setState = appStore.update;
  const [now, setNow] = useState(() => new Date());
  const [mode, setMode] = useState<Mode>(currentMode);
  const [justSaved, setJustSaved] = useState<string | null>(null);
  const [flash, setFlash] = useState<Store['flash']>(null);
  const [waiting, setWaiting] = useState<string | null>(null);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);

  // a tapped reminder opens the app on the person it was for: ?perfil= on a fresh start, a message when already open.
  // With a form open, the switch waits for the person to accept it: a reading must never land on someone else
  useEffect(() => {
    if (shared) return;
    const pick = (id: unknown) => setState((s) => (s.profiles.some((p) => p.id === id) ? { ...s, activeId: id as string } : s));
    const url = new URL(location.href), id = url.searchParams.get('perfil');
    if (id) { pick(id); url.searchParams.delete('perfil'); history.replaceState(history.state, '', url); } // the router keeps its position in that state
    const onMsg = (e: MessageEvent) => {
      if (!(e.data && typeof e.data === 'object' && 'profile' in e.data)) return;
      const id = (e.data as { profile: unknown }).profile;
      if (formOpen()) setWaiting(typeof id === 'string' ? id : null); else pick(id);
    };
    navigator.serviceWorker?.addEventListener('message', onMsg);
    return () => navigator.serviceWorker?.removeEventListener('message', onMsg);
  }, [shared, setState]);

  const profile = state.profiles.find((p) => p.id === state.activeId) ?? state.profiles[0];
  const age = ageOf(profile.birth, now);
  const scheme = schemeFor(age);

  // signs new entries in the background; one pass at a time so the chain never forks
  const signing = useRef(false);
  const [signPass, setSignPass] = useState(0);
  useEffect(() => {
    if (readOnly || signing.current || !needsSigning(profile)) return;
    signing.current = true;
    const pid = profile.id;
    void signProfile(profile, new Date().toISOString())
      .then((apply) => setState((s) => ({ ...s, profiles: s.profiles.map((p) => (p.id === pid ? apply(p) : p)) })))
      .finally(() => { signing.current = false; setSignPass((n) => n + 1); });
  }, [profile, readOnly, signPass, setState]);
  const setRecords = (id: string, fn: (rs: Reading[]) => Reading[]) =>
    setState((s) => ({ ...s, profiles: s.profiles.map((p) => (p.id === id ? { ...p, records: fn(p.records) } : p)) }));

  const store: Store = {
    state, profile, age, scheme, readOnly, engine: boot.engine, storageOk, nearFull, now, mode, justSaved, flash,
    reminderFor: state.profiles.find((p) => p.id === waiting && p.id !== profile.id) ?? null,

    toggleMode() {
      const next: Mode = currentMode() === 'dark' ? 'light' : 'dark';
      // set synchronously so charts read the new tokens on the next render
      document.documentElement.dataset.mode = next;
      try { localStorage.setItem('cuidado:mode', next); } catch { /* preference only */ }
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BAR[next]);
      setMode(next);
    },
    say: (f) => setFlash(f && { ...f, path: location.hash.split('?')[0], profileId: profile.id }),
    dismissReminder: () => setWaiting(null),

    selectProfile: (id) => { setWaiting(null); setState((s) => ({ ...s, activeId: id })); },
    patchProfile: (id, patch) => setState((s) => ({ ...s, profiles: s.profiles.map((p) => (p.id === id ? { ...p, ...patch } : p)) })),
    changeProfile: (fn) => setState((s) => ({ ...s, profiles: s.profiles.map((p) => (p.id === profile.id ? fn(p) : p)) })),
    createProfile: (p) => setState((s) => ({ ...s, activeId: p.id, profiles: [...s.profiles, p] })),
    deleteProfile: (id) => setState((s) => {
      const profiles = s.profiles.filter((p) => p.id !== id);
      return { ...s, profiles, activeId: s.activeId === id ? profiles[0].id : s.activeId };
    }),
    restoreProfile(p) {
      // the backup replaces the whole profile, id included: the integrity chain is tied to it
      const existing = state.profiles.find((x) => x.id === p.id) ?? state.profiles.find((x) => x.name === p.name);
      if (existing) {
        if (!confirm(t.exports.restoreConfirm(p.name, existing.records.length, p.records.length))) return t.exports.restoreCancelled;
        setState((s) => ({ ...s, activeId: p.id, profiles: s.profiles.map((x) => (x.id === existing.id ? { ...p, birth: p.birth || x.birth } : x)) }));
      } else {
        setState((s) => ({ ...s, activeId: p.id, profiles: [...s.profiles, p] }));
      }
      return t.exports.restored(p.records.length, p.name);
    },

    markSaved: (id) => { setJustSaved(id); setNow(new Date()); void askPersist(); },
    saveReading(r) {
      setRecords(profile.id, (rs) => [...rs, r]);
      store.markSaved(r.id);
      return t.form.saved(`${r.sys}/${r.dia}`, t.classes[classifyPA(scheme, r.sys, r.dia).key]);
    },
    annul(category, id, reason) {
      setState((s) => ({ ...s, profiles: s.profiles.map((p) => (p.id === profile.id ? annulIn(p, category, id, reason, localISO(new Date())) : p)) }));
    },

    setReminders: (reminders) => setState((s) => ({ ...s, reminders })),
  };

  return <StoreContext value={store}>{children}</StoreContext>;
}
