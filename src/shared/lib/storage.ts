import type { Turno } from './clinical';
import { cleanProfile, isObject, text, uid, type Profile } from './readings';

export interface AppState { profiles: Profile[]; activeId: string; reminders: Record<Turno, string> }
/** localStorage (the fallback) holds about 5 million characters per site; warn well before that. */
const NEAR_FULL = 4_000_000;
export interface Snapshot { state: AppState; storageOk: boolean; nearFull: boolean }

const KEY = 'cuidado:state';
const HHMM = /^\d\d:\d\d$/;

export function newState(profileName: string): AppState {
  const p: Profile = { id: uid(), name: profileName, birth: '', records: [] };
  return { profiles: [p], activeId: p.id, reminders: { manha: '08:00', tarde: '14:00', noite: '20:00' } };
}

/** Where the data lives: IndexedDB (no practical size limit), or localStorage when the browser refuses IndexedDB. */
export type Engine = 'indexeddb' | 'localstorage';
export interface Boot { raw: unknown; engine: Engine }

const DB = 'CuidadoTodoDiaDB', STORE = 'kv', STATE = 'state';
let db: IDBDatabase | null = null;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error ?? new Error('indexedDB'));
    r.onblocked = () => reject(new Error('indexedDB blocked'));
  });
}

/** Resolves when the transaction is committed, so a later failure is never reported as saved. */
function put(value: unknown): Promise<void> {
  return new Promise((resolve, reject) => {
    if (!db) { reject(new Error('no db')); return; }
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(value, STATE);
    tx.oncomplete = () => resolve();
    tx.onerror = tx.onabort = () => reject(tx.error ?? new Error('indexedDB write'));
  });
}

/** The fallback engine's copy, when IndexedDB is unavailable. */
function fromLocal(): unknown {
  try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; }
}

/** Reads the saved state before the first render; nothing saved yet means a fresh start. */
export async function boot(): Promise<Boot> {
  try {
    db = await openDb();
    const saved = await new Promise<unknown>((resolve, reject) => {
      const r = db!.transaction(STORE).objectStore(STORE).get(STATE);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error ?? new Error('indexedDB read'));
    });
    return { raw: saved ?? null, engine: 'indexeddb' };
  } catch {
    db = null;
    return { raw: fromLocal(), engine: 'localstorage' };
  }
}

/** Saved state, sanitised like any untrusted input; a fresh state when absent or corrupt. */
export function restore(s: unknown, profileName: string): AppState {
  const fresh = newState(profileName);
  if (!isObject(s) || !Array.isArray(s.profiles)) return fresh;
  const profiles = s.profiles.map((p) => cleanProfile(p)).filter((p): p is Profile => !!p);
  if (!profiles.length) return fresh;
  const r = isObject(s.reminders) ? s.reminders : {};
  const time = (k: Turno) => (HHMM.test(text(r[k])) ? text(r[k]) : fresh.reminders[k]);
  return {
    profiles,
    activeId: profiles.some((p) => p.id === s.activeId) ? text(s.activeId) : profiles[0].id,
    reminders: { manha: time('manha'), tarde: time('tarde'), noite: time('noite') },
  };
}

/**
 * External store for useSyncExternalStore: every update persists (unless read-only, `engine` null)
 * and records whether the browser accepted it. IndexedDB writes are asynchronous; a failure flips `storageOk`.
 */
export function createAppStore(initial: AppState, engine: Engine | null) {
  let snapshot: Snapshot = { state: initial, storageOk: true, nearFull: false };
  const listeners = new Set<() => void>();
  const emit = (next: Snapshot) => { snapshot = next; listeners.forEach((l) => l()); };
  return {
    subscribe: (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
    getSnapshot: () => snapshot,
    update: (fn: (s: AppState) => AppState) => {
      const state = fn(snapshot.state);
      let storageOk = true, nearFull = false;
      if (engine === 'indexeddb') {
        put(state).then(
          () => { if (!snapshot.storageOk && snapshot.state === state) emit({ ...snapshot, storageOk: true }); },
          () => { if (snapshot.state === state) emit({ ...snapshot, storageOk: false }); },
        );
      } else if (engine === 'localstorage') {
        const json = JSON.stringify(state);
        nearFull = json.length > NEAR_FULL;
        try { localStorage.setItem(KEY, json); } catch { storageOk = false; }
      }
      emit({ state, storageOk, nearFull });
    },
  };
}

let persistAsked = false;
/** Whether the browser agreed to keep this site's data when it runs out of space; null when it cannot say. */
export async function isPersisted(): Promise<boolean | null> {
  try { return await navigator.storage.persisted(); } catch { return null; }
}
/** Asks for that protection, once per visit and only when there is something to protect (called after a save). */
export async function askPersist(): Promise<void> {
  if (persistAsked) return;
  persistAsked = true;
  try { if (await isPersisted() === false) await navigator.storage.persist(); } catch { /* optional: older browsers have no such API */ }
}
