/** The addresses of the editors, where every element has to be in view: they take the whole width instead of the centred column the other pages keep. */
const EDITORS: readonly RegExp[] = [
  /^\/projects\/[^/]+\/editor(\/|$)/,
];

/** Whether an address (`?` and `#` ignored) is an editor. */
export function isEditorAddress(url: string): boolean {
  const path = url.split(/[?#]/)[0];
  return EDITORS.some((e) => e.test(path));
}

/** Whether a page takes the whole width. */
export function usesFullWidth(url: string): boolean {
  return isEditorAddress(url);
}
