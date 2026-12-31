import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LabWindowRef } from '@lab/window-ui';

import { AGE_DETECTOR_LINK, AGE_MODEL_LINK, SERVER_CONNECTION_LANG } from '../provide-server-connection';
import { connectionTexts, type ConnectionLang } from '../texts';
import type { AgeRefused } from './model';

/**
 * A refusal by age, wherever a photo or a video was sent: which file, that the person in it cannot be confirmed to be an
 * adult, and what to do about it. Every screen uses this one, from the server's code, never from its sentence.
 */
@Component({
  selector: 'lab-age-refusal',
  templateUrl: './age-refusal.html',
  styleUrl: './age-refusal.scss',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AgeRefusal {
  readonly refused = input.required<AgeRefused>();
  /** The server took the file away from the project. */
  readonly deleted = input(false);
  /** The language of the screen around it, when it is not the dashboard's. */
  readonly lang = input<ConnectionLang>();

  private readonly own = inject(SERVER_CONNECTION_LANG, { optional: true }) ?? 'en';
  protected readonly link = inject(AGE_MODEL_LINK, { optional: true });
  protected readonly detectorLink = inject(AGE_DETECTOR_LINK, { optional: true });
  /** The window it is shown in, when it is in one: following the link leaves it. */
  private readonly window = inject(LabWindowRef, { optional: true });

  protected readonly t = computed(() => connectionTexts(this.lang() ?? this.own).age);

  protected readonly what = computed(() => {
    const { file, kind, detector } = this.refused();
    const t = this.t();
    // nobody looked: nothing is said of a person who may not be there
    if (detector) return file ? t.unchecked.replace('{file}', () => file) : t.uncheckedUnnamed;
    if (file) return t.named.replace('{file}', () => file);
    return kind === 'video' ? t.unnamedVideo : kind === 'either' ? t.unnamedEither : t.unnamed;
  });
  protected readonly todo = computed(() => {
    const { reason, kind, detector } = this.refused();
    const t = this.t();
    if (reason === 'no-model') return detector ? t.installDetector : t.install;
    return kind === 'video' ? t.anotherVideo : kind === 'either' ? t.anotherEither : t.another;
  });

  protected leave(): void {
    this.window?.close();
  }
}
