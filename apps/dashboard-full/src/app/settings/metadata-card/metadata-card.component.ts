import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatRadioGroup, MatRadioModule } from '@angular/material/radio';
import { firstValueFrom } from 'rxjs';

import { MetadataLevel, MetadataSetting } from '../../core/api.models';
import { ApiService } from '../../core/api.service';
import { PanelComponent } from '../../shared/panel/panel.component';
import { SourceChipComponent } from '../../shared/source-chip/source-chip.component';

/** What a file made from now on carries at each level, in words: what the person chooses between. */
export function levelLines(): Record<MetadataLevel, { name: string; line: string }> {
  return {
    full: { name: $localize`:@@metadata.full:Everything`, line: $localize`:@@metadata.full.line:The prompts, the dataset entry and the recipe, so the file can be opened and made again.` },
    dataset: { name: $localize`:@@metadata.dataset:Prompts and dataset entry`, line: $localize`:@@metadata.dataset.line:The prompts and the dataset entry, without the recipe.` },
    basic: { name: $localize`:@@metadata.basic:Prompts only`, line: $localize`:@@metadata.basic.line:The prompts, as other image tools write them.` },
    none: { name: $localize`:@@metadata.none:Nothing`, line: $localize`:@@metadata.none.line:No prompt, no dataset entry and no recipe.` },
  };
}

const LEVELS: MetadataLevel[] = ['full', 'dataset', 'basic', 'none'];

/**
 * What the pictures and videos made from now on carry of how they were made. The level is saved at once; removing it goes back to the default
 * (everything). A project's own `metadata:` in its scenes.yaml wins over this setting.
 */
@Component({
  selector: 'app-metadata-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PanelComponent, SourceChipComponent, MatButtonModule, MatIconModule, MatRadioModule],
  templateUrl: './metadata-card.component.html',
  styleUrl: './metadata-card.component.scss',
})
export class MetadataCardComponent {
  private readonly api = inject(ApiService);

  /** The level as the settings report it; an older server sends no block, which is the default. */
  readonly metadata = input<MetadataSetting | null>(null);
  /** The settings changed: the level in use after a save. */
  readonly changed = output<MetadataSetting>();

  private readonly group = viewChild(MatRadioGroup);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly level = computed<MetadataLevel>(() => this.metadata()?.level ?? 'full');
  protected readonly source = computed(() => this.metadata()?.source ?? 'default');
  protected readonly currentName = computed(() => levelLines()[this.level()].name);
  protected readonly options = computed(() => {
    const lines = levelLines();
    return LEVELS.map((id) => ({ id, ...lines[id] }));
  });

  protected async choose(level: MetadataLevel): Promise<void> {
    if (level === this.level() || this.saving()) return;
    await this.save(level);
  }

  protected async reset(): Promise<void> {
    await this.save('');
  }

  private async save(level: MetadataLevel | ''): Promise<void> {
    const before = this.level();
    this.saving.set(true);
    this.error.set(null);
    try {
      const res = await firstValueFrom(this.api.putMetadata(level));
      this.changed.emit(res.metadata ?? (level ? { level, source: 'setting' } : { level: 'full', source: 'default' }));
    } catch (e) {
      // the radio group already moved to what was clicked: put it back on the level that is still in force
      const group = this.group();
      if (group) group.value = before;
      this.error.set(((e as HttpErrorResponse).error as { error?: { message?: string } } | undefined)?.error?.message ?? $localize`:@@metadata.failed:The level could not be saved.`);
    } finally {
      this.saving.set(false);
    }
  }
}
