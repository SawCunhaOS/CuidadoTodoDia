/** A text field from FormData; a File (never expected here) reads as empty. */
export function field(fd: FormData, name: string): string {
  const v = fd.get(name);
  return typeof v === 'string' ? v : '';
}
/** A date or time field with text that is not a date or a time: its value would be lost without a word. */
export function unread(form: HTMLFormElement, id: string, name: string): boolean {
  const el = form.querySelector<HTMLInputElement>(`#${id}`); // not elements[id]: the hidden twin may carry the same name
  return !!el?.value.trim() && !field(new FormData(form), name);
}
