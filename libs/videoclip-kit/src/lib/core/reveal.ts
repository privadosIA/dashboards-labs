/** Whether the person asked for no motion: the page then jumps instead of gliding. */
const still = (): boolean => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** What scrolls the page `el` is in: its nearest ancestor that scrolls (a shell with its own scrolling area), else the document. */
function scrollerOf(el: HTMLElement): HTMLElement {
  for (let node = el.parentElement; node; node = node.parentElement) {
    const overflow = getComputedStyle(node).overflowY;
    if ((overflow === 'auto' || overflow === 'scroll') && node.scrollHeight > node.clientHeight + 1) return node;
  }
  return (document.scrollingElement as HTMLElement | null) ?? document.documentElement;
}

/** The person is writing somewhere (a text field, a box, a combo, an editable area): the page must not move under their hands. */
function typing(): boolean {
  const at = document.activeElement;
  if (!(at instanceof HTMLElement)) return false;
  if (at instanceof HTMLTextAreaElement || at instanceof HTMLSelectElement) return true;
  if (at instanceof HTMLInputElement) return !['checkbox', 'radio', 'button', 'submit', 'file', 'range'].includes(at.type);
  return at.isContentEditable || at.getAttribute('role') === 'combobox';
}

/**
 * Takes the page to its very end, where the buttons that say what to do next are, unless it already is there or the person is writing (the check of the project ends while they type its name: the page stays). It does nothing where the browser cannot scroll (a test).
 */
export function revealBottom(el: HTMLElement | null | undefined): void {
  if (!el || typing()) return;
  const box = scrollerOf(el);
  const top = box.scrollHeight - box.clientHeight;
  if (typeof box.scrollTo !== 'function' || top - box.scrollTop <= 8) return;
  box.scrollTo({ top, behavior: still() ? 'auto' : 'smooth' });
}

/**
 * Shows the end of the page when a job ends (and `when` still holds at each pass), in three passes: a screen that is still changing size (a veil fading, a list drawing and moving) leaves each one short, so the later ones, once it has
 * settled more, finish the way.
 */
export function revealWhenSettled(el: () => HTMLElement | null | undefined, when: () => boolean = () => true): void {
  for (const wait of [300, 900, 1800]) setTimeout(() => when() && revealBottom(el()), wait);
}

/** Takes the page up to the start of `el` (the steps, after the person moved to another one), always, so the new step is seen from its top. */
export function revealTop(el: HTMLElement | null | undefined): void {
  if (!el || typeof el.scrollIntoView !== 'function') return;
  el.scrollIntoView({ block: 'start', behavior: still() ? 'auto' : 'smooth' });
}
