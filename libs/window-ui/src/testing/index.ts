// jsdom has no top layer: a `<dialog>` is opened by an attribute. Importing this file in a spec installs that, so a window opens and closes as it does in a browser (and `close` is sent, which a stand-in often forgets).
if (typeof HTMLDialogElement !== 'undefined' && typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent)) {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement): void {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement): void {
    if (!this.hasAttribute('open')) return;
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
}

/** The windows that are open now (their dialogs), the last one drawn last. */
export function openWindows(): HTMLDialogElement[] {
  return Array.from(document.querySelectorAll<HTMLDialogElement>('lab-window dialog')).filter((d) => d.hasAttribute('open'));
}

/** Whether a window is open now (the one with that `data-testid`, or any). */
export function windowIsOpen(testid?: string): boolean {
  return openWindows().some((d) => testid === undefined || d.getAttribute('data-testid') === testid);
}

/** Closes the last window as the person would: with its ×, with Esc, or with a press on the dark area. */
export async function closeWindow(how: 'button' | 'escape' | 'backdrop' = 'button'): Promise<void> {
  const dialog = openWindows().at(-1);
  if (!dialog) throw new Error('closeWindow: no window is open');
  if (how === 'button') dialog.querySelector<HTMLButtonElement>('header button:last-of-type')!.click();
  else if (how === 'escape') dialog.close();
  else {
    dialog.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX: -10, clientY: -10 }));
    dialog.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: -10, clientY: -10 }));
  }
  await new Promise((r) => setTimeout(r, 0));
}

/** Closes every window that is open and takes its host out of the page, so one spec leaves nothing to the next. */
export function closeAllWindows(): void {
  for (const dialog of openWindows()) dialog.close();
  document.querySelectorAll('lab-window-host').forEach((host) => host.remove());
}
