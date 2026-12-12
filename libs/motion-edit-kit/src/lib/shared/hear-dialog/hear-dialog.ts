import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, input, output, signal, viewChild } from '@angular/core';
import type { Separate } from '@lab/animation-core';

import { LanguageService } from '../../core/language';
import { textsFor } from '../../core/texts';

type Choice = 'auto' | 'yes' | 'no';

/** The choice as the port takes it: `auto` leaves it to the server. */
export const separateOf = (choice: Choice): Separate => (choice === 'yes' ? true : choice === 'no' ? false : 'auto');

/** The minutes the server may take: about a third of the song on the mix, a little more than the song with the voice separated (at least one). */
export const minutesOf = (seconds: number): { readonly mix: number; readonly voice: number } => ({ mix: Math.max(1, Math.ceil(seconds / 3 / 60)), voice: Math.max(1, Math.ceil((seconds * 1.1) / 60)) });

/**
 * Asked before the words are heard again: it says what will happen to the script and how long it may take, and, when the server separates the
 * voice, lets the person choose whether it does (auto, yes, no). Escape and a click outside are Cancel.
 */
@Component({
  selector: 'app-hear-dialog',
  templateUrl: './hear-dialog.html',
  styleUrl: './hear-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HearDialog {
  readonly open = input(false);
  /** The length of the song, to say how long it may take. */
  readonly seconds = input(0);
  /** The server separates the voice: the choice is shown only then. */
  readonly choice = input(false);
  /** The script was edited: it is kept, not rebuilt. */
  readonly scriptEdited = input(false);
  /** What is chosen when it opens: the person's default, `auto` when they have none. */
  readonly initial = input<Separate>('auto');
  readonly confirm = output<{ readonly separate?: Separate }>();
  readonly dismissed = output<void>();

  protected readonly t = textsFor(inject(LanguageService).lang).words.dialog;
  protected readonly separate = signal<Choice>('auto');
  protected readonly choices: readonly Choice[] = ['auto', 'yes', 'no'];
  protected readonly minutes = () => minutesOf(this.seconds());
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    effect(() => {
      const el = this.dialog().nativeElement;
      if (this.open() && !el.open) {
        this.separate.set(this.initial() === true ? 'yes' : this.initial() === false ? 'no' : 'auto');
        el.showModal();
      } else if (!this.open() && el.open) el.close();
    });
  }

  protected label(c: Choice): string {
    return c === 'auto' ? `${this.t.auto} (${this.t.autoHint})` : c === 'yes' ? this.t.yes : this.t.no;
  }

  protected pick(event: Event): void {
    this.separate.set((event.target as HTMLInputElement).value as Choice);
  }

  protected accept(): void {
    this.confirm.emit(this.choice() ? { separate: separateOf(this.separate()) } : {});
  }

  /** Escape: the browser closes the dialog by itself; the answer is Cancel. */
  protected cancelled(event: Event): void {
    event.preventDefault();
    this.dismissed.emit();
  }

  protected backdrop(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) this.dismissed.emit();
  }
}
