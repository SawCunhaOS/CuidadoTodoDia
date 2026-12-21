import { compressToEncodedURIComponent, compressToUint8Array, decompressFromEncodedURIComponent, decompressFromUint8Array } from 'lz-string';
import { sha256 } from '@/shared/lib/integrity';
import { cleanProfile, isObject, periodStart, type Profile, type Reading } from '@/shared/lib/readings';

/* Read-only link: the period's data travel compressed in the URL and open on the report page. */
export const REPORT_ROUTE = '/relatorio';

/** Without ids and signatures: the link is a copy for reading, and 64-character hashes would not fit in a URL. */
const bare = <T extends { id: string }>(xs: T[]) => xs.map(({ id: _id, hash: _h, prevHash: _p, signedAt: _s, ...x }: T & { hash?: string; prevHash?: string; signedAt?: string }) => x);

/** Number of entries a link for this period would carry (URLs get too long past a few thousand). */
export function shareSize(p: Profile, rs: Reading[], periodo: string, withMeds: boolean, now = new Date()) {
  const min = periodStart(periodo, now) ?? '';
  return rs.length + (p.glucose ?? []).filter((g) => g.dt >= min).length + (p.anthro ?? []).filter((a) => a.dt >= min).length
    + (withMeds ? (p.medLogs ?? []).filter((l) => l.date >= min.slice(0, 10)).length : 0);
}

/**
 * The link and its bundle code (first 8 hex digits of the SHA-256 of what it carries), so the person and whoever
 * opens it can tell they are looking at the same package. Medicines go only when asked (LGPD); stock, prescriptions,
 * appointments and questions never go.
 */
export async function shareURL(p: Profile, rs: Reading[], periodo: string, withMeds: boolean, now = new Date(), password = '') {
  const min = periodStart(periodo, now) ?? '';
  const data = {
    n: p.name, b: p.birth, h: p.heightCm, dm: p.diabetesMode, ec: p.elderlyCare,
    r: bare(rs), g: bare((p.glucose ?? []).filter((g) => g.dt >= min)), a: bare((p.anthro ?? []).filter((a) => a.dt >= min)),
    ...(withMeds && p.meds?.length ? { m: p.meds.map(({ stock: _k, ...m }) => m), l: (p.medLogs ?? []).filter((l) => l.date >= min.slice(0, 10)).map(({ hash: _h, prevHash: _p, signedAt: _s, used: _u, ...l }) => l) } : {}),
  };
  const json = JSON.stringify(data);
  const q = password ? `e=${await seal(json, password)}` : `d=${compressToEncodedURIComponent(json)}`;
  return { url: `${location.origin}${location.pathname}#${REPORT_ROUTE}?${q}`, bundle: (await sha256(json)).slice(0, 8) };
}

/* Password link: LZ-compressed, then AES-GCM with a PBKDF2 key, as base64url(salt 16 | iv 12 | ciphertext).
   It lives after the '#', so it never reaches the server; anyone with the link can still try passwords offline,
   which the iteration count only slows down: hence the minimum length. */
export const PASSWORD_MIN = 8;
const ITERATIONS = 600_000; // OWASP 2023, PBKDF2-HMAC-SHA256

async function keyFor(password: string, salt: Uint8Array<ArrayBuffer>) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
const toB64u = (b: Uint8Array) => { let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const fromB64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function seal(json: string, password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyFor(password, salt), new Uint8Array(compressToUint8Array(json))));
  const out = new Uint8Array(28 + data.length);
  out.set(salt); out.set(iv, 16); out.set(data, 28);
  return toB64u(out);
}

/** A hash parameter of the report route, or null. Not URLSearchParams: it would turn the '+' of the LZ-String alphabet into spaces. */
function param(hash: string, key: 'd' | 'e') {
  const [path, query = ''] = hash.replace(/^#/, '').split('?');
  return path === REPORT_ROUTE ? query.match(new RegExp(`(?:^|&)${key}=([^&]+)`))?.[1] ?? null : null;
}

/** The JSON of a password link once opened; the page loads one link per visit. */
let unlocked: string | null = null;

/** Whether this hash is a password link still waiting for its password. */
export const isLocked = (hash: string) => !!param(hash, 'e') && !unlocked;

/** Opens a password link; false for a wrong password or a damaged link (AES-GCM refuses both). */
export async function unlockShare(hash: string, password: string): Promise<boolean> {
  try {
    const b = fromB64u(param(hash, 'e') ?? '');
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(16, 28) }, await keyFor(password, b.slice(0, 16)), b.slice(28));
    unlocked = decompressFromUint8Array(new Uint8Array(plain)) || null;
    return !!unlocked;
  } catch { return false; }
}

/** The JSON a share hash carries, or null. */
export function shareJSON(hash: string): string | null {
  if (param(hash, 'e')) return unlocked;
  const d = param(hash, 'd');
  return d ? decompressFromEncodedURIComponent(d) || null : null;
}

/** Reads the shared profile from a hash such as '#/relatorio?d=...'; null when absent or damaged. */
export function parseShare(hash: string, fallbackName = 'Cuidado Todo Dia'): Profile | null {
  try {
    const data: unknown = JSON.parse(shareJSON(hash) ?? 'null');
    if (!isObject(data)) return null;
    return cleanProfile({ id: 'share', name: data.n, birth: data.b, heightCm: data.h, diabetesMode: data.dm, elderlyCare: data.ec, records: data.r, glucose: data.g, anthro: data.a, meds: data.m, medLogs: data.l }, fallbackName);
  } catch { return null; }
}
