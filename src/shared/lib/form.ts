/** A text field from FormData; a File (never expected here) reads as empty. */
export function field(fd: FormData, name: string): string {
  const v = fd.get(name);
  return typeof v === 'string' ? v : '';
}
/** A typed number, with comma or point; NaN when empty. */
export const decimal = (s: string) => (s.trim() ? Number(s.trim().replace(',', '.')) : NaN);
