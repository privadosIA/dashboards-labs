import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { Format } from '../format';

/** Horizontal or vertical, drawn as the shapes they are. */
@Component({
  selector: 'app-drawn-format-choice',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './format-choice.component.html',
  styleUrl: './format-choice.component.scss',
})
export class FormatChoiceComponent {
  readonly value = input.required<Format>();
  readonly picked = output<Format>();

  protected readonly choices: readonly { format: Format; label: string }[] = [
    { format: 'horizontal', label: $localize`:@@drawn.format.horizontal:Horizontal, for YouTube and television` },
    { format: 'vertical', label: $localize`:@@drawn.format.vertical:Vertical, for the phone and social networks` },
  ];
}
