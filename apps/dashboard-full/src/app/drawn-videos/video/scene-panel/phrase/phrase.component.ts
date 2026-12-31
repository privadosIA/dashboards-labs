import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { DynamicFormComponent } from '@core/dynamic-forms';

import { schemaFor } from '../../../../shared/dynamic/schema-loader';
import alsoEn from './also/dynamic/forms.en.json';
import alsoEs from './also/dynamic/forms.es.json';
import formsEn from './dynamic/forms.en.json';
import formsEs from './dynamic/forms.es.json';

/** The phrase that is read in a scene: rewritten, left out or back to what is sung. The song does not change. */
@Component({
  selector: 'app-drawn-phrase',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DynamicFormComponent, MatButtonModule],
  templateUrl: './phrase.component.html',
  styleUrl: './phrase.component.scss',
})
export class PhraseComponent {
  readonly sung = input('');
  /** `null` is what is sung. */
  readonly text = input<string | null>(null);
  /** Why the server does not take it. */
  readonly problem = input('');
  /** How many other scenes sing the same line. */
  readonly again = input(0);
  readonly also = input(false);
  /** It is not what the panel opened with. */
  readonly changed = input(false);
  readonly textChange = output<string | null>();
  readonly alsoChange = output<boolean>();

  protected readonly schema = schemaFor({ es: formsEs, en: formsEn });
  /** The form writes in the object it is given: a new one each time. */
  protected readonly model = computed(() => ({ text: this.text() ?? this.sung() }));
  protected readonly alsoModel = computed(() => ({ also: this.also() }));
  protected readonly alsoSchema = computed(() => {
    const base = schemaFor({ es: alsoEs, en: alsoEn });
    const count = this.again();
    const label = count === 1 ? $localize`:@@drawn.phrase.alsoOne:Also the other time it is sung` : $localize`:@@drawn.phrase.alsoMany:Also the other ${count}:count: times it is sung`;
    return { ...base, fields: base.fields.map((f) => ({ ...f, label })) } as typeof base;
  });

  protected typed(next: Record<string, unknown>): void {
    const text = String(next['text'] ?? '');
    const value = text === this.sung() ? null : text;
    if (value !== this.text()) this.textChange.emit(value);
  }

  protected ticked(next: Record<string, unknown>): void {
    const also = !!next['also'];
    if (also !== this.also()) this.alsoChange.emit(also);
  }
}
