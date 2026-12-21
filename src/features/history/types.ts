/** One history per kind of entry; the key travels in the URL (?tipo=...), the label comes from i18n. */
export const RECORD_TYPES = ['pressao', 'glicemia', 'peso', 'remedios'] as const;
export type RecordType = (typeof RECORD_TYPES)[number];
export const TYPE_KEY = { pressao: 'bp', glicemia: 'glucose', peso: 'weight', remedios: 'meds' } as const;
export const asType = (x: string | null): RecordType => (RECORD_TYPES as readonly string[]).includes(x ?? '') ? (x as RecordType) : 'pressao';
