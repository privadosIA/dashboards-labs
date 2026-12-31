import { ChangeDetectionStrategy, Component, ElementRef, Injector, LOCALE_ID, afterNextRender, computed, inject, input, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { DynamicFormComponent } from '@core/dynamic-forms';
import { ConfirmService } from '@lab/confirm-ui';
import { SaveLinkDirective } from '@lab/server-connection';
import { firstValueFrom } from 'rxjs';

import { openConfirm } from '../../../shared/confirm/open-confirm';
import { schemaFor } from '../../../shared/dynamic/schema-loader';
import { GestureVideoComponent } from '../../gestures/gesture-video/gesture-video.component';
import { GesturesApi } from '../../gestures/gestures.api';
import { Gesture } from '../../gestures/gestures.types';
import formsEn from './dynamic/forms.en.json';
import formsEs from './dynamic/forms.es.json';

/** One movement of the person: seen when pointed at or focused, renamed where it is, taken as a file and deleted. */
@Component({
  selector: 'app-drawn-move-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DynamicFormComponent, GestureVideoComponent, MatButtonModule, MatIconModule, SaveLinkDirective],
  templateUrl: './move-card.component.html',
  styleUrl: './move-card.component.scss',
})
export class MoveCardComponent {
  private readonly api = inject(GesturesApi);
  private readonly confirm = inject(ConfirmService);
  private readonly locale = inject(LOCALE_ID);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  readonly gesture = input.required<Gesture>();
  readonly renamed = output<string>();
  /** The person said yes to deleting it. */
  readonly deleted = output<void>();

  protected readonly schema = schemaFor({ es: formsEs, en: formsEn });
  protected readonly renaming = signal(false);
  private readonly title = signal('');
  /** The form writes in the object it is given: a new one each time. */
  protected readonly model = computed(() => ({ title: this.title() }));

  protected readonly preview = computed(() => this.api.previewAddress(this.gesture().id));
  protected readonly file = computed(() => this.api.mediaUrl(this.api.exportAddress(this.gesture().id)));
  protected readonly date = computed(() => new Intl.DateTimeFormat(this.locale, { dateStyle: 'medium' }).format(new Date(this.gesture().created_at)));

  protected async remove(): Promise<void> {
    const name = this.gesture().title;
    const yes = await firstValueFrom(
      openConfirm(this.confirm, {
        title: $localize`:@@drawn.moves.deleteTitle:Delete the movement “${name}:name:”?`,
        confirmLabel: $localize`:@@drawn.moves.deleteConfirm:Delete the movement`,
        destructive: true,
        lost: [$localize`:@@drawn.moves.deleteLost:The movement, from your list`],
        kept: [$localize`:@@drawn.moves.deleteKept:The videos that use it do not change`],
      }),
    );
    if (yes) this.deleted.emit();
  }

  protected start(): void {
    this.title.set(this.gesture().title);
    this.renaming.set(true);
    // the name is there to be written over
    afterNextRender(
      () => {
        const field = this.host.nativeElement.querySelector<HTMLInputElement>('dynamic-form input');
        field?.focus();
        field?.select();
      },
      { injector: this.injector },
    );
  }

  protected typed(next: Record<string, unknown>): void {
    this.title.set(String(next['title'] ?? ''));
  }

  protected canSave(): boolean {
    return !!this.title().trim();
  }

  protected save(): void {
    const title = this.title().trim();
    if (!title) return;
    this.renaming.set(false);
    if (title !== this.gesture().title) this.renamed.emit(title);
  }

  protected cancel(): void {
    this.renaming.set(false);
  }
}
