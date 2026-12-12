import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** What a list shows while it is being read: a few rows drawn grey, moving gently, and the word for it, which a screen reader announces. */
@Component({
  selector: 'app-list-loading',
  templateUrl: './list-loading.html',
  styleUrl: './list-loading.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ListLoading {
  /** The word for loading, in the dashboard's language. */
  readonly label = input.required<string>();
  /** How many grey rows are drawn. */
  readonly rows = input(4);

  protected readonly placeholders = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
}
