import { Directive, HostListener, inject, input } from '@angular/core';

import { LabWindowRef } from './window.model';

/**
 * Closes the window of the component it is in when the element is pressed, as `mat-dialog-close` did: `<button labWindowClose>` closes with no result and `<button [labWindowClose]="value">` closes with
 * `value`. On a link it closes the window and the link goes on to its page.
 */
@Directive({ selector: '[labWindowClose]' })
export class LabWindowClose {
  /** What the window closes with; an empty attribute is no result. */
  readonly result = input<unknown, unknown>(undefined, { alias: 'labWindowClose', transform: (v: unknown) => (v === '' ? undefined : v) });
  private readonly ref = inject(LabWindowRef);

  @HostListener('click')
  protected press(): void {
    this.ref.close(this.result());
  }
}
