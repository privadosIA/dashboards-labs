import { Injectable, computed, inject, signal } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { DfOption } from '@core/dynamic-forms';
import { firstValueFrom } from 'rxjs';

import { CatalogLicence, GenerationImageModel } from '../../../../core/api.models';
import { ApiService } from '../../../../core/api.service';
import { orderByFit, reasonText, reasonsOf, unacceptedLicenceId } from '../../../../shared/model-fit/model-fit';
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

  private readonly licences = signal<ReadonlyMap<string, CatalogLicence>>(new Map());
  /** The models a person can choose: the ones that work first (the server's default first among them), the ones that are tight or unknown after, with their reason in the list. */
  readonly usable = computed(() =>
    orderByFit(
      [...this.models()].filter((m) => m.available && m.text_to_image !== false).sort((a, b) => Number(!!b.default) - Number(!!a.default)),
      (m) => m.fit,
    ),
  );
  /** The models that cannot be chosen only because their licence was never accepted: they are shown apart, with the button that reads and accepts it. */
  readonly pending = computed(() => this.models().filter((m) => !m.available && m.text_to_image !== false && !!unacceptedLicenceId(m.fit)));
  licenceOf(id: string): CatalogLicence | undefined {
    return this.licences().get(id);
  }
  /** Whether there is a model to draw with: the card offers *Draw it* only then. */
  readonly canDraw = computed(() => this.usable().length > 0);
  readonly options = computed<DfOption[]>(() => [
    { value: '', label: $localize`:@@recipe.draw.modelAuto:The server's choice` },
    ...this.usable().map((m) => ({ value: m.id, label: this.label(m) })),
  ]);

  constructor() {
    const options$ = toObservable(this.options);
    inject(OptionSourceRegistry).register(PICTURE_MODELS, () => options$);
  }

  /** The name, and for a model that is not ready why, so the person chooses it knowing. */
  private label(m: GenerationImageModel): string {
    const name = m.name || m.id;
    const why = m.fit && m.fit.status !== 'ready' ? reasonsOf(m.fit).find((r) => r.code !== 'licence_unaccepted') : undefined;
    return why ? `${name} · ${reasonText(why)}` : name;
  }

  /** Reads the options again (a licence was accepted). */
  async reload(): Promise<void> {
    this.asked = false;
    await this.ensure();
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
    if (this.pending().length) await this.readLicences();
  }

  /** The terms of the licences that are waiting, from the catalog (the options carry no terms). */
  private async readLicences(): Promise<void> {
    try {
      const { entries } = await firstValueFrom(this.api.getCatalog());
      const byId = new Map<string, CatalogLicence>();
      for (const e of entries) if (e.licence?.id) byId.set(e.id, e.licence);
      this.licences.set(byId);
    } catch {
      // without the terms the licence cannot be read here: the model stays listed apart, and Models has the button
    }
  }
}
