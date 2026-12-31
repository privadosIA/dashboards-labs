import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

import { DetectedLanguage } from './detected-language';

/**
 * What the dashboard says about the language the server detected: the sentence with how sure it is, and, when it is not clear which language is sung, the question with a button per candidate.
 * The person's own choice from the whole list is the language field next to it; this only offers the candidates. It never fills a field: it says `chosen`.
 */
@Component({
  selector: 'app-detected-language',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatIconModule],
  templateUrl: './detected-language.component.html',
  styleUrl: './detected-language.component.scss',
})
export class DetectedLanguageComponent {
  readonly detected = input.required<DetectedLanguage>();
  /** The person picked one of the candidates. */
  readonly chosen = output<string>();

  protected readonly levelText = computed(() => {
    switch (this.detected().level) {
      case 'high':
        return $localize`:@@detected.level.high:high confidence`;
      case 'medium':
        return $localize`:@@detected.level.medium:medium confidence`;
      case 'low':
        return $localize`:@@detected.level.low:low confidence`;
      default:
        return '';
    }
  });
}
