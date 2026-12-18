import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import type { StoryFailed } from '@lab/story-kit';

import { LanguageService } from '../../core/language';
import { textsFor } from '../../core/texts';

/** What the server refused, in its own sentence, with a way to close it. Every step draws it under its form; the page draws it for the steps that are not drawn. */
@Component({
  selector: 'lab-failure-card',
  templateUrl: './failure-card.html',
  styleUrl: './failure-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FailureCard {
  protected readonly t = textsFor(inject(LanguageService).lang);

  readonly failure = input.required<StoryFailed>();
  readonly dismiss = output<void>();
}
