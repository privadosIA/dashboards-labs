import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * What a screen shows while it reads its data: a few bars that move, as a level meter does, and the sentence that says what is being read. The sentence alone looked like a
 * page that had stopped; this is seen at once and says the page is alive. It stays still for who asked for less motion.
 */
@Component({
  selector: 'lab-loading',
  templateUrl: './loading.html',
  styleUrl: './loading.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'status' },
})
export class LabLoading {
  /** What is being read, in the language of the page. */
  readonly label = input.required<string>();
  /** In a card or a dialog: less room around it. */
  readonly compact = input(false);
}
