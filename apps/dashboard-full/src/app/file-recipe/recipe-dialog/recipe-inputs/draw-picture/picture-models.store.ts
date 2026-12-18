import { Injectable, computed, inject, signal } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { DfOption } from '@core/dynamic-forms';
import { firstValueFrom } from 'rxjs';

import { GenerationImageModel } from '../../../../core/api.models';
import { ApiService } from '../../../../core/api.service';
import { OptionSourceRegistry } from '../../../../shared/dynamic/option-sources';

/** The endpoint the schema of the drawing form cites for its models (`options: { source: "remote", endpoint }`). */
export const PICTURE_MODELS = 'picture:models';

/**
 * The models that can draw a picture from a text now, read once from the generation options and shared by every card that offers to draw. A model that cannot run now (not
 * installed, its licence not accepted, it does not fit) is left out; so is one that cannot draw from a text alone. Without any, nothing is offered.
 */
@Injectable({ providedIn: 'root' })
export class PictureModelsStore {
  private readonly api = inject(ApiService);
  private readonly models = signal<GenerationImageModel[]>([]);
  private asked = false;

  /** The models a person can choose, the server's default first. */
  readonly usable = computed(() => [...this.models()].filter((m) => m.available && m.text_to_image !== false).sort((a, b) => Number(!!b.default) - Number(!!a.default)));
  /** Whether there is a model to draw with: the card offers *Draw it* only then. */
  readonly canDraw = computed(() => this.usable().length > 0);
  readonly options = computed<DfOption[]>(() => [
    { value: '', label: $localize`:@@recipe.draw.modelAuto:The server's choice` },
    ...this.usable().map((m) => ({ value: m.id, label: m.name || m.id })),
  ]);

  constructor() {
    const options$ = toObservable(this.options);
    inject(OptionSourceRegistry).register(PICTURE_MODELS, () => options$);
  }

  /** Reads the options the first time a card appears; a failure leaves it with none, and the card offers nothing. */
  async ensure(): Promise<void> {
    if (this.asked) return;
    this.asked = true;
    try {
      this.models.set(await firstValueFrom(this.api.getImageModels()));
    } catch {
      this.models.set([]);
    }
  }
}
