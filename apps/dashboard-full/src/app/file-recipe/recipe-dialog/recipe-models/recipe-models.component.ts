import { HttpErrorResponse } from '@angular/common/http';
import { LabWindowService } from '@lab/window-ui';
import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { CatalogEntry, RecipeModel } from '../../../core/api.models';
import { ApiService } from '../../../core/api.service';
import { ModelsStore } from '../../../core/models.store';
import { openLicence } from '../../../models/models-page/licence-dialog/licence-dialog.component';

/** How a state is told: an icon and a word, never the colour alone. A state of a newer server is shown as the text it came with. */
export function stateView(state: string): { icon: string; text: string } {
  switch (state) {
    case 'present':
      return { icon: 'check_circle', text: $localize`:@@recipe.state.present:Installed` };
    case 'missing':
      return { icon: 'download', text: $localize`:@@recipe.state.missing:Not installed` };
    case 'unknown':
      return { icon: 'help', text: $localize`:@@recipe.state.unknown:Not in the catalog` };
    case 'licence':
      return { icon: 'gavel', text: $localize`:@@recipe.state.licence:Needs its licence accepted` };
    default:
      return { icon: 'info', text: state };
  }
}

/**
 * The models a file names, each with what this server has of it. A model that is not installed links to the models page on its catalog entry; one whose
 * licence nobody accepted opens the licence of a download (the whole terms, one tick) and, only after the tick, starts that entry's download with
 * `accept_licence`: the server accepts a licence only as part of an install.
 */
@Component({
  selector: 'app-recipe-models',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatIconModule, RouterLink],
  templateUrl: './recipe-models.component.html',
  styleUrl: './recipe-models.component.scss',
})
export class RecipeModelsComponent {
  private readonly api = inject(ApiService);
  private readonly windows = inject(LabWindowService);
  private readonly store = inject(ModelsStore);

  readonly models = input.required<RecipeModel[]>();
  /** The files the install plan below lists as coming from outside the catalog: the plan is where their licence is read and their address confirmed, so this card points there. */
  readonly listed = input<readonly string[]>([]);
  /** The person follows a link to the models page: the dialog closes. */
  readonly leave = output<void>();

  /** The files whose download this card started. */
  protected readonly started = signal<Set<string>>(new Set());
  /** A licence the catalog has no entry for: shown with its id. */
  protected readonly noEntry = signal<Set<string>>(new Set());
  /** The files whose licence was accepted here without installing (the model was already on disk). */
  protected readonly accepted = signal<Set<string>>(new Set());
  protected readonly failed = signal<string | null>(null);

  protected readonly view = stateView;

  protected async accept(model: RecipeModel): Promise<void> {
    this.failed.set(null);
    let entries: CatalogEntry[];
    try {
      entries = (await firstValueFrom(this.api.getCatalog())).entries;
    } catch {
      this.failed.set($localize`:@@recipe.models.catalogFailed:The catalog could not be read, so the licence cannot be shown.`);
      return;
    }
    const entry = entryFor(entries, model);
    if (!entry) {
      this.noEntry.update((s) => new Set(s).add(model.file));
      return;
    }
    const agreed = await firstValueFrom(openLicence(this.windows, entry));
    if (!agreed) return;
    try {
      if (entry.installed) {
        // the model is already on disk: only the acceptance is recorded, nothing is downloaded
        await firstValueFrom(this.api.acceptLicence(agreed));
        this.accepted.update((s) => new Set(s).add(model.file));
      } else {
        await this.store.start({ id: entry.id, accept_licence: agreed });
        this.started.update((s) => new Set(s).add(model.file));
      }
    } catch (e) {
      const why = ((e as HttpErrorResponse).error as { error?: { message?: string } } | undefined)?.error?.message;
      this.failed.set(why ?? $localize`:@@recipe.models.acceptFailed:The licence could not be accepted.`);
    }
  }
}

/** The catalog entry whose licence is the one a model names: the one the server says (`catalog_id`), then the one that has its file, then any of that licence. */
export function entryFor(entries: CatalogEntry[], model: RecipeModel): CatalogEntry | undefined {
  const same = entries.filter((e) => (e.licence?.id ?? e.licence_id) === model.licence);
  return same.find((e) => e.id === model.catalog_id) ?? same.find((e) => e.files.some((f) => f.name === model.file)) ?? same[0];
}
