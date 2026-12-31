import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MAT_FORM_FIELD_DEFAULT_OPTIONS } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { DynamicFormComponent } from '@core/dynamic-forms';

import { schemaFor } from '../../../../shared/dynamic/schema-loader';
import { DrawnVideosApi } from '../../../drawn-videos.api';
import { FilmScene } from '../../../drawn-videos.types';
import formsEn from './dynamic/forms.en.json';
import formsEs from './dynamic/forms.es.json';

/** A scene told in the person's words: the server proposes one and the panel takes it. Nothing is saved from here. */
@Component({
  selector: 'app-drawn-say',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DynamicFormComponent, MatButtonModule, MatIconModule, MatProgressBarModule],
  // the label always up, so that the example inside the box is read before it is touched
  providers: [{ provide: MAT_FORM_FIELD_DEFAULT_OPTIONS, useFactory: () => ({ ...inject(MAT_FORM_FIELD_DEFAULT_OPTIONS, { skipSelf: true, optional: true }), floatLabel: 'always' }) }],
  templateUrl: './say.component.html',
  styleUrl: './say.component.scss',
})
export class SayComponent {
  private readonly api = inject(DrawnVideosApi);
  private readonly destroyed = inject(DestroyRef);

  readonly pieceId = input.required<string>();
  /** Which scene of the plan, from 0. */
  readonly index = input.required<number>();
  /** What the last proposal changed in the panel, by name; `null` while there is none to speak of. */
  readonly changes = input<string[] | null>(null);
  readonly proposed = output<FilmScene>();
  readonly undone = output<void>();

  protected readonly schema = schemaFor({ es: formsEs, en: formsEn });
  protected readonly text = signal('');
  /** The form writes in the object it is given: a new one each time. */
  protected readonly model = computed(() => ({ say: this.text() }));
  protected readonly waiting = signal(false);
  /** What was asked and the look has no way to show, in the server's words. */
  protected readonly leftOut = signal<string[]>([]);
  protected readonly failed = signal('');
  /** The sentence named nothing concrete: what was proposed is a guess. */
  protected readonly guessed = signal(false);

  protected typed(next: Record<string, unknown>): void {
    this.text.set(String(next['say'] ?? ''));
  }

  protected send(): void {
    const say = this.text().trim();
    if (!say || this.waiting()) return;
    this.waiting.set(true);
    this.failed.set('');
    this.leftOut.set([]);
    this.guessed.set(false);
    this.api
      .suggest(this.pieceId(), this.index(), say)
      .pipe(takeUntilDestroyed(this.destroyed))
      .subscribe({
        next: (answer) => {
          this.waiting.set(false);
          this.leftOut.set(answer.left_out ?? []);
          this.guessed.set(!!answer.guessed);
          this.proposed.emit(answer.scene);
        },
        error: (e: HttpErrorResponse) => {
          this.waiting.set(false);
          this.failed.set(failure(e));
        },
      });
  }
}

function failure(e: HttpErrorResponse): string {
  if (e.status === 503) return $localize`:@@drawn.say.noAssistant:There is no assistant now. Choose below what you want.`;
  const said = (e.error as { error?: { message?: string } } | null)?.error?.message;
  return said || $localize`:@@drawn.say.failed:Nothing could be proposed. Try again.`;
}
