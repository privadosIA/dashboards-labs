import { DestroyRef, Directive, ElementRef, inject, input, output } from '@angular/core';

import type { ConfirmRequest } from './confirm.model';
import { ConfirmService } from './confirm.service';

/**
 * A button or link that deletes something: pressed, it asks first (in the shared modal) and emits `confirmed` only on a yes. Use `(confirmed)` for the deletion and **never** `(click)` on the same element:
 * the directive listens in the capture phase and stops the click, so nothing else on the element runs before the answer.
 *
 * ```html
 * <button type="button" [labConfirmDelete]="{ thing: song.title, noun: 'song' }" (confirmed)="remove(song)">Delete</button>
 * ```
 */
@Directive({ selector: '[labConfirmDelete]' })
export class ConfirmDelete {
  readonly request = input.required<ConfirmRequest>({ alias: 'labConfirmDelete' });
  /** The person confirmed: the deletion goes ahead. `option` says whether the optional box was checked. */
  readonly confirmed = output<{ option: boolean }>();

  private readonly service = inject(ConfirmService);

  constructor() {
    const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const listener = (event: Event): void => {
      event.preventDefault();
      event.stopImmediatePropagation();
      void this.ask();
    };
    element.addEventListener('click', listener, { capture: true });
    inject(DestroyRef).onDestroy(() => element.removeEventListener('click', listener, { capture: true }));
  }

  private async ask(): Promise<void> {
    const { confirmed, option } = await this.service.ask(this.request());
    if (confirmed) this.confirmed.emit({ option });
  }
}
