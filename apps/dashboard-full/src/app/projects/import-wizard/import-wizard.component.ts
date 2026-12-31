import { AfterViewInit, ChangeDetectionStrategy, Component, inject, signal, viewChild } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { LAB_WINDOW_DATA, LabWindowClose, LabWindowRef, setWindowTitle } from '@lab/window-ui';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatStepper, MatStepperModule } from '@angular/material/stepper';
import { firstValueFrom } from 'rxjs';

import { ImportMode, ImportPreview, ImportResult } from '../../core/api.models';
import { ApiService } from '../../core/api.service';
import { EnvironmentStore } from '../../core/environment.store';
import { PROJECT_ID_PATTERN } from '../project-name-dialog/project-name-dialog.component';

/** A dataset text that is already read: the wizard opens on its report, as the recipe of a picture or a video asks (`Use as a dataset entry`). */
export interface ImportWizardStart {
  content: string;
  /** What the file is called, shown where the chosen file is. */
  name: string;
  projectId: string;
  preview: ImportPreview;
  outputMode?: 'video' | 'images';
}

/**
 * Import wizard (spec: project-workspace): subir → informe → confirmar.
 * A real sequence, hence a stepper. The UI never parses the dataset —
 * the server's import logic does, and its mapping report is shown before
 * anything is created.
 */
@Component({
  selector: 'app-import-wizard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LabWindowClose, 
    MatStepperModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressBarModule,
    ReactiveFormsModule,
  ],
  templateUrl: './import-wizard.component.html',
  styleUrl: './import-wizard.component.scss',
})
export class ImportWizardComponent implements AfterViewInit {
  protected readonly windowTitle = setWindowTitle($localize`:@@import.title:Import dataset`);
  /** Set when the wizard opens on a report that was already made. */
  private readonly start = inject<ImportWizardStart | null>(LAB_WINDOW_DATA, { optional: true });
  private readonly api = inject(ApiService);
  /** The 3D models choice is offered only when the machine has Blender. */
  protected readonly blenderReady = inject(EnvironmentStore).blenderReady;
  private readonly ref = inject<LabWindowRef<ImportResult>>(LabWindowRef);

  private readonly stepper = viewChild.required(MatStepper);

  protected readonly fileName = signal<string>('');
  protected readonly fileContent = signal<string>('');
  protected readonly busy = signal(false);
  protected readonly preview = signal<ImportPreview | null>(null);
  protected readonly mode = signal<ImportMode>('video');
  private outputMode: 'video' | 'images' | undefined = this.start?.outputMode;

  protected readonly projectId = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.pattern(PROJECT_ID_PATTERN)],
  });

  constructor() {
    if (this.start) {
      this.fileName.set(this.start.name);
      this.fileContent.set(this.start.content);
      this.projectId.setValue(this.start.projectId);
      this.preview.set(this.start.preview);
    }
  }

  ngAfterViewInit(): void {
    // the report is the second step: the stepper is only there after the first render
    if (this.start) queueMicrotask(() => this.stepper().next());
  }

  protected setMode(mode: ImportMode): void {
    this.mode.set(mode);
    this.preview.set(null); // a report of the other kind no longer applies
  }

  protected async onFile(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    if (!file) return;
    this.fileName.set(file.name);
    this.fileContent.set(await file.text());
    const suggested = file.name.replace(/\.(json|html?)$/i, '').replace(/[^A-Za-z0-9._-]/g, '-');
    if (!this.projectId.value) {
      this.projectId.setValue(suggested);
    }
  }

  protected async runPreview(): Promise<void> {
    if (!this.fileContent() || this.projectId.invalid) {
      this.projectId.markAsTouched();
      return;
    }
    this.busy.set(true);
    try {
      this.preview.set(
        await firstValueFrom(this.api.previewImport(this.fileContent(), this.projectId.value, undefined, this.mode(), this.mode() === 'video' ? this.outputMode : undefined)),
      );
      this.stepper().next();
    } finally {
      this.busy.set(false);
    }
  }

  protected toConfirm(): void {
    this.stepper().next();
  }

  protected async confirm(): Promise<void> {
    const p = this.preview();
    if (!p || this.projectId.invalid) return;
    this.busy.set(true);
    try {
      const res = await firstValueFrom(this.api.confirmImport(this.projectId.value, p.yaml));
      this.ref.close({ id: res.id, mode: this.mode() });
    } finally {
      this.busy.set(false);
    }
  }
}
