import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { LabWindowService } from '@lab/window-ui';
import { ConfirmDelete, type ConfirmRequest } from '@lab/confirm-ui';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { firstValueFrom } from 'rxjs';

import { GenerationMetadata } from '../../../../core/api.models';
import { ApiService } from '../../../../core/api.service';
import { EnvironmentStore } from '../../../../core/environment.store';
import { isImageFile } from '../../../../core/source-name';
import { EditEngineSelectComponent } from '../../../../shared/edit-engine-select/edit-engine-select.component';
import { SliderFieldComponent } from '../../../../shared/slider-field/slider-field.component';
import { EditorStore } from '../../../editor.store';
import { openMetadataDialog } from '../../../metadata-dialog/metadata-dialog.component';
import { PicturePickerComponent } from '../../../picture-picker/picture-picker.component';

/** The most pictures Ideogram 4.6 takes besides the one it edits (the server's limit). */
export const MAX_RETOUCH_REFS = 3;

/**
 * The picture a generated scene starts from (img2img): choosing it, how far the
 * result may depart from it, editing it by instruction when a model for that is
 * installed, and applying the generation settings the picture carried.
 */
@Component({
  selector: 'app-scene-init',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ConfirmDelete, MatButtonModule, MatButtonToggleModule, MatCheckboxModule, MatIconModule, EditEngineSelectComponent, PicturePickerComponent, SliderFieldComponent],
  templateUrl: './scene-init.component.html',
  styleUrl: './scene-init.component.scss',
})
export class SceneInitComponent {
  /** What the editor's validation says about the starting picture. */
  readonly error = input<string>();

  protected readonly store = inject(EditorStore);
  private readonly env = inject(EnvironmentStore);
  private readonly windows = inject(LabWindowService);
  private readonly api = inject(ApiService);

  /** The most pictures Ideogram 4.6 takes besides the scene's own. */
  protected readonly maxRefs = MAX_RETOUCH_REFS;
  /** Ideogram looks at more pictures than the one it edits: offered only when the project edits with it. */
  protected readonly canAddPictures = computed(() => this.store.editEngine() === 'ideogram' && !!this.scene()?.init_image);
  protected readonly refs = computed(() => this.scene()?.retouch_refs ?? []);
  /** The project's pictures that can go along with the scene's own, with the ones already chosen even if they are gone. */
  protected readonly pictureChoices = computed(() => {
    const own = this.scene()?.init_image;
    const names = this.store.sources().filter((s) => (s.kind ? s.kind === 'image' : isImageFile(s.name))).map((s) => s.name);
    return [...new Set([...names, ...this.refs()])].filter((n) => n !== own);
  });

  protected thumb(name: string): string {
    return this.api.artifactUrl(this.store.projectId(), `sources/${name}`);
  }

  protected togglePicture(name: string, on: boolean): void {
    const now = this.refs();
    const next = on ? (now.includes(name) || now.length >= MAX_RETOUCH_REFS ? now : [...now, name]) : now.filter((n) => n !== name);
    this.patch({ retouch_refs: next.length > 0 ? next : undefined });
  }

  protected readonly index = computed(() => this.store.selected());
  protected readonly scene = computed(() => this.store.config()?.scenes[this.index()]);

  protected patch(patch: Record<string, unknown>): void {
    this.store.updateScene(this.index(), patch);
  }

  /** What the last applied generation settings overwrote, for the scene's «Deshacer». */
  protected readonly metaApplied = signal<{ id: string; note: string; undo: Record<string, unknown> } | null>(null);

  /** Starts or stops img2img: the starting picture and its strength go together. */
  protected setInit(on: boolean): void {
    // The choice between starting from the picture and editing it needs to know whether an editing model is installed.
    if (on) void this.store.loadCatalog();
    this.patch(on ? { init_image: '' } : { init_image: undefined, strength: undefined, retouch_refs: undefined });
  }

  /**
   * The imported starting picture carried generation settings: offer them, and
   * apply the ones the user checks in one edit that «Deshacer» can restore.
   */
  protected async onMetadata(found: { name: string; metadata: GenerationMetadata }): Promise<void> {
    const scene = this.scene();
    if (!scene) return;
    const model = found.metadata.model;
    const sel = await firstValueFrom(
      openMetadataDialog(this.windows, {
        metadata: found.metadata,
        hasPrompt: scene.prompt.trim() !== '',
        modelInstalled: model ? this.env.models().some((m) => m.name === model.split('/').pop()) : null,
      }),
    );
    if (!sel || Object.keys(sel).length === 0) return;
    const current = this.scene();
    if (!current || current.id !== scene.id) return; // the user moved to another scene meanwhile
    const patch: Record<string, unknown> = {};
    const parts: string[] = [];
    if (sel.prompt !== undefined) (patch['prompt'] = sel.prompt), parts.push('prompt');
    if (sel.negative_prompt !== undefined) (patch['negative_prompt'] = sel.negative_prompt), parts.push('negative_prompt');
    if (sel.seed !== undefined) (patch['seed'] = sel.seed), parts.push('seed');
    if (sel.steps !== undefined || sel.cfg_scale !== undefined) {
      const render = { ...current.render };
      if (sel.steps !== undefined) (render.steps = sel.steps), parts.push('steps');
      if (sel.cfg_scale !== undefined) (render.cfg_scale = sel.cfg_scale), parts.push('cfg_scale');
      patch['render'] = render;
    }
    const undo: Record<string, unknown> = {};
    for (const key of Object.keys(patch)) {
      const before = (current as unknown as Record<string, unknown>)[key];
      undo[key] = key === 'render' && before ? { ...(before as object) } : before;
    }
    this.patch(patch);
    this.metaApplied.set({ id: current.id, note: parts.join(' · '), undo });
  }

  protected undoMetadata(): void {
    const applied = this.metaApplied();
    if (!applied || applied.id !== this.scene()?.id) return;
    this.patch(applied.undo);
    this.metaApplied.set(null);
  }


  protected removeRequest(): ConfirmRequest {
    return { thing: $localize`:@@scene.initThing:the starting image`, confirmLabel: $localize`:@@scene.initRemoveConfirm:Remove the starting image` };
  }
}
