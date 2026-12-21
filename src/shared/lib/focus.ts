/** Focus after the next render, on the first of these ids still on the page: what was focused may be gone with the action. */
export const focusSoon = (...ids: string[]) => requestAnimationFrame(() => {
  for (const id of ids) { const el = document.getElementById(id); if (el) { el.focus({ preventScroll: true }); return; } }
});
