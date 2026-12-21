import { createContext, use, useState, type ReactNode } from 'react';
import type { Age, RefLine, Scheme } from '@/shared/lib/clinical';
import { makeFormat, type Format } from './format';
import { ptBR, type Messages } from './messages/pt-BR';

/** Picker labels. Only pt-BR ships in the main bundle; en and es load on demand (loadLang). */
export const LANGS = {
  'pt-BR': { locale: 'pt-BR', langName: 'Português' },
  en: { locale: 'en-US', langName: 'English' },
  es: { locale: 'es', langName: 'Español' },
} as const;
export type Lang = keyof typeof LANGS;
const dicts: Partial<Record<Lang, Messages>> = { 'pt-BR': ptBR };

/** Loads a dictionary once; must resolve before makeI18n(lang). */
export async function loadLang(lang: Lang): Promise<Lang> {
  dicts[lang] ??= lang === 'en' ? (await import('./messages/en')).en : (await import('./messages/es')).es;
  return lang;
}
/** What non-React code (PDF, CSV, WhatsApp) needs to speak the user's language. */
export interface I18n { lang: Lang; t: Messages; f: Format }

const KEY = 'cuidado:lang';
const isLang = (x: string | null): x is Lang => !!x && x in LANGS;

/** Saved choice, else the browser's language (pt → pt-BR, es → es), else English. */
export function initialLang(): Lang {
  let saved: string | null = null;
  try { saved = localStorage.getItem(KEY); } catch { /* storage blocked */ }
  if (isLang(saved)) return saved;
  const nav = (navigator.language || 'en').toLowerCase();
  return nav.startsWith('pt') ? 'pt-BR' : nav.startsWith('es') ? 'es' : 'en';
}

export function makeI18n(lang: Lang): I18n {
  const t = dicts[lang];
  if (!t) throw new Error(`dictionary ${lang} not loaded: await loadLang first`);
  return { lang, t, f: makeFormat(t.locale) };
}

function applyToDocument({ t }: I18n) {
  document.documentElement.lang = t.locale;
  document.title = t.meta.title;
  document.querySelector('meta[name="description"]')?.setAttribute('content', t.meta.description);
}

const I18nContext = createContext<(I18n & { setLang: (l: Lang) => void }) | null>(null);

/** `lang` must already be loaded (main.tsx awaits loadLang before the first render). */
export function I18nProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  const [i18n, setI18n] = useState(() => { const v = makeI18n(lang); applyToDocument(v); return v; });
  const setLang = (next: Lang) => {
    loadLang(next).then(() => {
      const v = makeI18n(next);
      try { localStorage.setItem(KEY, next); } catch { /* preference only */ }
      applyToDocument(v);
      setI18n(v);
    }).catch(() => { /* offline before that language was ever cached: keep the current one */ });
  };
  return <I18nContext value={{ ...i18n, setLang }}>{children}</I18nContext>;
}

export function useI18n() {
  const v = use(I18nContext);
  if (!v) throw new Error('useI18n must be used inside <I18nProvider>');
  return v;
}

/* Clinical text in the active language */
export function ageText(t: Messages, age: Age | null): string {
  if (!age) return '';
  if (age.years >= 1) return t.age.years(age.years);
  if (age.months >= 1) return t.age.months(age.months);
  return t.age.days(age.days);
}

export function schemeText(t: Messages, sc: Scheme) {
  const s = t.schemes[sc.key];
  return sc.ped
    ? { name: s.name, expected: `${sc.ped.sys[0]}–${sc.ped.sys[1]} / ${sc.ped.dia[0]}–${sc.ped.dia[1]} mmHg`, notes: [t.ref.pedNote] }
    : s;
}

export function refLabel(t: Messages, r: RefLine): string {
  const axis = r.axis === 'sys' ? t.refLine.sys : t.refLine.dia;
  if (r.kind === 'target') return `${t.refLine.target} ${axis} ${r.v}`;
  if (r.kind === 'max') return `${axis} ${t.refLine.max} ${r.v}`;
  return `${axis} ${r.v}`;
}

/** The dashed lines of the pressure chart in words: "sistólica 130 (meta) e 140, diastólica 80 e 90". */
export function refLegend(t: Messages, refs: RefLine[]): string {
  const { sys, dia } = t.history.charts, words = (axis: RefLine['axis']) => refs.filter((r) => r.axis === axis)
    .map((r) => (r.kind ? `${r.v} (${r.kind === 'target' ? t.refLine.target.toLowerCase() : t.refLine.max})` : String(r.v))).join(` ${t.and} `);
  return ([['sys', sys], ['dia', dia]] as const).filter(([axis]) => words(axis)).map(([axis, name]) => `${name.toLowerCase()} ${words(axis)}`).join(', ');
}
