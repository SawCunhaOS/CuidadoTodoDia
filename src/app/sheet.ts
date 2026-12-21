/*
 * Which sheet is open lives in the URL query, on top of any page: Back closes it, a shortcut opens it, a reload keeps it.
 * A sheet is written as in the URL: 'registrar=pressao', 'painel=ajustes', 'remedio=<id>'. One at a time.
 */
export const REGISTER_KINDS = ['pressao', 'glicemia', 'peso', 'remedio'] as const;
export type RegisterKind = (typeof REGISTER_KINDS)[number];
/** `tipo` asks what to log; `gerenciar` edits the profiles; `filtros` belongs to History. */
export type Sheet = `registrar=${RegisterKind | 'tipo'}` | `painel=${'perfis' | 'gerenciar' | 'lembretes' | 'ajustes' | 'filtros'}` | `remedio=${string}`;

const VALUES: Record<string, readonly string[] | null> = {
  registrar: ['tipo', ...REGISTER_KINDS],
  painel: ['perfis', 'gerenciar', 'lembretes', 'ajustes', 'filtros'],
  /** 'novo' or the id of a medicine */
  remedio: null,
};

/** The open sheet, or null; an unknown value is ignored. */
export function readSheet(search: string): Sheet | null {
  const q = new URLSearchParams(search);
  for (const [key, values] of Object.entries(VALUES)) {
    const v = q.get(key);
    if (v && (!values || values.includes(v))) return `${key}=${v}` as Sheet;
  }
  return null;
}

/** The same query with another sheet open (null = none); everything else, such as filters, stays. */
export function withSheet(search: string, sheet: Sheet | null): string {
  const q = new URLSearchParams(search);
  for (const key of Object.keys(VALUES)) q.delete(key);
  if (sheet) { const i = sheet.indexOf('='); q.set(sheet.slice(0, i), sheet.slice(i + 1)); }
  const s = q.toString();
  return s ? '?' + s : '';
}
