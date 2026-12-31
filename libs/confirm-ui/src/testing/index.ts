// jsdom has no top layer: a `<dialog>` is opened by an attribute. Importing this file in a spec installs that, so the modal opens and closes as it does in a browser.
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

/**
 * For the specs of a component that deletes through the confirmation: finds the modal in the document and presses its button, so a spec that used to click a delete straight through adds one line.
 *
 * ```ts
 * button.click();
 * await answerConfirm('yes');
 * ```
 */
export async function answerConfirm(answer: 'yes' | 'no', options: { option?: boolean; typed?: string } = {}): Promise<void> {
  // The modal is built on the next render of the application: give it a second at most (a loaded machine runs the whole suite at once).
  for (let i = 0; i < 200 && !document.querySelector('[data-testid="confirm-modal"]'); i++) await new Promise((r) => setTimeout(r, 5));
  const modal = document.querySelector('[data-testid="confirm-modal"]');
  if (!modal) throw new Error('answerConfirm: no confirmation is open');
  if (options.option !== undefined) {
    const box = modal.querySelector<HTMLInputElement>('[data-testid="confirm-option"]');
    if (!box) throw new Error('answerConfirm: the confirmation has no optional box');
    box.checked = options.option;
    box.dispatchEvent(new Event('change', { bubbles: true }));
  }
  if (options.typed !== undefined) {
    const input = modal.querySelector<HTMLInputElement>('[data-testid="confirm-typed"]');
    if (!input) throw new Error('answerConfirm: the confirmation does not ask for a phrase');
    input.value = options.typed;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    // the button is enabled by the next render
    await new Promise((r) => setTimeout(r, 20));
  }
  modal.querySelector<HTMLButtonElement>(`[data-testid="confirm-${answer}"]`)!.click();
  // The result reaches the asker through a microtask and the close event.
  await new Promise((r) => setTimeout(r, 0));
}

/** Whether a confirmation is open now. */
export function confirmIsOpen(): boolean {
  return document.querySelector('[data-testid="confirm-modal"]') !== null;
}

/**
 * A stand-in for `ConfirmService` in a spec that does not need the modal: it answers at once, as the person would, and remembers what was asked.
 *
 * ```ts
 * const ask = fakeConfirm(true);
 * TestBed.configureTestingModule({ providers: [{ provide: ConfirmService, useValue: ask.service }] });
 * expect(ask.requests[0].question).toContain('Delete');
 * ```
 */
export function fakeConfirm(answer: boolean | { confirmed: boolean; option: boolean } | (() => boolean | { confirmed: boolean; option: boolean })): {
  service: { ask: (request: unknown) => Promise<{ confirmed: boolean; option: boolean }> };
  requests: Array<Record<string, unknown>>;
} {
  const requests: Array<Record<string, unknown>> = [];
  const service = {
    ask: (request: unknown): Promise<{ confirmed: boolean; option: boolean }> => {
      requests.push(request as Record<string, unknown>);
      const value = typeof answer === 'function' ? answer() : answer;
      return Promise.resolve(typeof value === 'boolean' ? { confirmed: value, option: false } : value);
    },
  };
  return { service, requests };
}

/** Lets the answer of a `fakeConfirm` reach the component that asked (it comes through a promise): `button.click(); await settleConfirm();`. */
export async function settleConfirm(): Promise<void> {
  await new Promise((r) => setTimeout(r, 0));
}
