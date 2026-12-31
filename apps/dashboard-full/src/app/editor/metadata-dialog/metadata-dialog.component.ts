import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { LAB_WINDOW_DATA, LabWindowClose, LabWindowService, setWindowTitle } from '@lab/window-ui';
import { Observable } from 'rxjs';

import { GenerationMetadata } from '../../core/api.models';

export interface MetadataDialogData {
  metadata: GenerationMetadata;
  /** The scene already has a prompt: applying the found one replaces it. */
  hasPrompt: boolean;
  /** Whether a file with the found model's name is installed; null when no model was found. */
  modelInstalled: boolean | null;
}

/** The fields the user chose to apply. */
export interface MetadataSelection {
  prompt?: string;
  negative_prompt?: string;
  seed?: number;
  steps?: number;
  cfg_scale?: number;
}

/**
 * Offers the generation settings found in an imported starting picture: a
 * checkbox per applicable field (the prompt starts unchecked when the scene
 * already has one, steps and cfg start unchecked), and the model shown only as
 * information. Closes with the chosen fields, or nothing when declined.
 */
@Component({
  selector: 'app-metadata-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LabWindowClose, MatButtonModule, MatCheckboxModule],
  templateUrl: './metadata-dialog.component.html',
  styleUrl: './metadata-dialog.component.scss',
})
export class MetadataDialogComponent {
  protected readonly windowTitle = setWindowTitle($localize`:@@meta.title:This image carries generation data`);
  protected readonly data = inject<MetadataDialogData>(LAB_WINDOW_DATA);
  private readonly m = this.data.metadata;

  protected readonly prompt = signal(!!this.m.prompt && !this.data.hasPrompt);
  protected readonly negative = signal(!!this.m.negative_prompt);
  protected readonly seed = signal(this.m.seed !== undefined);
  protected readonly steps = signal(false);
  protected readonly cfg = signal(false);

  protected readonly any = () => this.prompt() || this.negative() || this.seed() || this.steps() || this.cfg();

  protected selection(): MetadataSelection {
    const out: MetadataSelection = {};
    if (this.prompt() && this.m.prompt) out.prompt = this.m.prompt;
    if (this.negative() && this.m.negative_prompt) out.negative_prompt = this.m.negative_prompt;
    if (this.seed() && this.m.seed !== undefined) out.seed = this.m.seed;
    if (this.steps() && this.m.steps !== undefined) out.steps = this.m.steps;
    if (this.cfg() && this.m.cfg_scale !== undefined) out.cfg_scale = this.m.cfg_scale;
    return out;
  }
}

/** Opens the window; emits the chosen fields, or null when the user declines. */
export function openMetadataDialog(windows: LabWindowService, data: MetadataDialogData): Observable<MetadataSelection | null> {
  return windows.open<MetadataSelection | null, MetadataDialogData>(MetadataDialogComponent, { data, size: 'medium' }).afterClosed() as Observable<MetadataSelection | null>;
}
