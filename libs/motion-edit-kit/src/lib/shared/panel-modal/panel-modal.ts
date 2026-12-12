import { ChangeDetectionStrategy, Component, ElementRef, effect, input, model, viewChild } from '@angular/core';

/**
 * A window for a panel that does not fit on the page. The content is projected and stays mounted while the window is closed, so a panel that is working
 * (scenes being written, a review running) keeps going. It closes with the X, Esc or a click on the dark area.
 */
@Component({
  selector: 'app-panel-modal',
  templateUrl: './panel-modal.html',
  styleUrl: './panel-modal.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PanelModal {
  readonly open = model(false);
  readonly title = input.required<string>();
  readonly closeLabel = input.required<string>();
  readonly testid = input('panel-modal');

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    effect(() => {
      const el = this.dialog().nativeElement;
      if (this.open() && !el.open) el.showModal();
      else if (!this.open() && el.open) el.close();
    });
  }

  /** A click on the backdrop lands on the dialog itself, not on its content. */
  protected backdrop(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) this.open.set(false);
  }
}
