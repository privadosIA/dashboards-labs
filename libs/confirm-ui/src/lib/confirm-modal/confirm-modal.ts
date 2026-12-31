import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, output, signal, viewChild } from '@angular/core';

import type { ConfirmRequest, ConfirmResult } from '../confirm.model';
import { CONFIRM_UI_LANG } from '../provide-confirm-ui';
import { confirmTexts } from '../texts';

/**
 * The confirmation modal: a native `<dialog>` opened with `showModal()`, so it is in the top layer and comes out above anything, another dialog (native or Material) included. It is built by `ConfirmService`; use
 * the service or the directive, not this component. The message is composed here from the facts of the request, so it has the same shape in every deletion: a question that names the thing, what else goes, what stays, and
 * whether it can be undone. Cancel has the focus when it opens, so Enter does not delete.
 */
@Component({
  selector: 'lab-confirm-modal',
  templateUrl: './confirm-modal.html',
  styleUrl: './confirm-modal.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmModal implements AfterViewInit {
  readonly request = input.required<ConfirmRequest>();
  /** The person answered (or closed it): `confirmed` only on an explicit yes. */
  readonly closed = output<ConfirmResult>();

  protected readonly t = confirmTexts(inject(CONFIRM_UI_LANG));
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  protected readonly option = signal(false);
  /** What the person typed, when the request asks for a phrase. */
  protected readonly typedValue = signal('');
  /** The button works: no phrase was asked, or the one typed is exactly it. */
  protected readonly typedOk = computed(() => {
    const phrase = this.request().typed;
    return phrase === undefined || this.typedValue() === phrase;
  });
  private answer: boolean | null = null;
  private finished = false;
  /** A press began on the dark area: only then may the click that follows close the modal (a drag that ends over it does not). */
  private pressedOutside = false;

  protected readonly question = computed(() => {
    const r = this.request();
    return r.question ?? (r.thing ? this.t.deleteQuestion(r.thing) : this.t.genericQuestion);
  });
  protected readonly confirmLabel = computed(() => {
    const r = this.request();
    return r.confirmLabel ?? this.t.deleteAction(r.noun ?? '').trim();
  });

  /** Opened as soon as it is drawn (the service draws it at once), so it is in the top layer before anything can answer it. */
  ngAfterViewInit(): void {
    this.dialog().nativeElement.showModal();
  }

  protected say(confirmed: boolean): void {
    if (confirmed && !this.typedOk()) return;
    this.answer = confirmed;
    this.dialog().nativeElement.close();
    // The answer does not wait for the `close` event (a browser sends it a task later; a stand-in `<dialog>` of a test may never): `closedNow` runs once either way.
    this.closedNow();
  }

  /** The dialog closed, by a button, Escape or a press outside: the result is "no" unless a button said yes. */
  protected closedNow(): void {
    if (this.finished) return;
    this.finished = true;
    this.closed.emit({ confirmed: this.answer === true, option: this.answer === true && this.option() });
  }

  protected toggle(event: Event): void {
    this.option.set((event.target as HTMLInputElement).checked);
  }

  private outside(event: MouseEvent): boolean {
    const r = this.dialog().nativeElement.getBoundingClientRect();
    return event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom;
  }

  protected press(event: PointerEvent): void {
    this.pressedOutside = event.target === this.dialog().nativeElement && this.outside(event);
  }

  protected release(event: MouseEvent): void {
    const pressed = this.pressedOutside;
    this.pressedOutside = false;
    if (event.target === this.dialog().nativeElement && pressed && this.outside(event)) this.say(false);
  }
}
