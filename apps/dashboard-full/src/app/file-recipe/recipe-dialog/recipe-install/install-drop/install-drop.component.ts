import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';

import { ImportInstallUnresolved } from '../../../../core/api.models';
import { ApiService } from '../../../../core/api.service';

/** What the person is told when the drop is refused: the server's words are only for what it explains better than we can. */
export function explainDrop(e: unknown): { text: string; expired: boolean } {
  const error = e as HttpErrorResponse;
  switch (error.status) {
    case 404:
      return { text: $localize`:@@recipe.drop.expired:This plan has expired: open the file again.`, expired: true };
    case 422:
      return { text: $localize`:@@recipe.drop.wrong:That is not the model the file was made with: its hash is not the one the recipe recorded.`, expired: false };
    case 409:
      return { text: error.error?.error?.message ?? $localize`:@@recipe.drop.conflict:This file is not waiting for anything.`, expired: false };
    case 415:
      return { text: $localize`:@@recipe.drop.type:The file could not be sent as it is.`, expired: false };
    case 0:
      return { text: $localize`:@@recipe.drop.network:The server could not be reached, so the file was not sent.`, expired: false };
    default:
      return { text: error.error?.error?.message ?? $localize`:@@recipe.drop.other:The file could not be given to the plan.`, expired: false };
  }
}

/**
 * What the plan could not resolve. A model nobody can download (`drop`) has a zone to drop or choose the file the recipe recorded; the server checks its hash.
 * What is refused (`none`) is only listed with its reason. The zone takes the drop itself, so the window does not open the file as a recipe.
 */
@Component({
  selector: 'app-install-drop',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatIconModule, MatProgressBarModule],
  templateUrl: './install-drop.component.html',
  styleUrl: './install-drop.component.scss',
})
export class InstallDropComponent {
  private readonly api = inject(ApiService);
  private readonly destroyRef = inject(DestroyRef);

  readonly installId = input.required<string>();
  readonly entries = input.required<ImportInstallUnresolved[]>();
  /** The file was given: read it again so the plan loses it. */
  readonly given = output<void>();
  /** The server forgot the plan. */
  readonly expired = output<void>();

  /** The file being sent, with how much has gone up (0 to 100). */
  protected readonly sending = signal<{ file: string; percent: number } | null>(null);
  protected readonly errors = signal<Record<string, string>>({});
  /** The entry a file is being dragged over. */
  protected readonly over = signal<string | null>(null);

  protected hover(e: DragEvent, file: string, on: boolean): void {
    if (!Array.from(e.dataTransfer?.types ?? []).includes('Files')) return;
    // the zone takes the file: the window must not open it as a recipe
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer && on) e.dataTransfer.dropEffect = 'copy';
    this.over.set(on ? file : null);
  }

  protected dropped(e: DragEvent, entry: ImportInstallUnresolved): void {
    this.hover(e, entry.file, false);
    e.preventDefault();
    e.stopPropagation();
    const file = e.dataTransfer?.files?.[0];
    if (file) this.give(entry, file);
  }

  protected chosen(input: HTMLInputElement, entry: ImportInstallUnresolved): void {
    const file = input.files?.[0];
    input.value = '';
    if (file) this.give(entry, file);
  }

  private give(entry: ImportInstallUnresolved, file: File): void {
    if (this.sending()) return;
    this.errors.update((m) => ({ ...m, [entry.file]: '' }));
    this.sending.set({ file: entry.file, percent: 0 });
    this.api
      .dropImportFile(this.installId(), file)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (event) => {
          if (event.type === 'progress') this.sending.set({ file: entry.file, percent: event.total ? Math.round((event.loaded / event.total) * 100) : 0 });
          else {
            this.sending.set(null);
            this.given.emit();
          }
        },
        error: (e: unknown) => {
          const why = explainDrop(e);
          this.sending.set(null);
          this.errors.update((m) => ({ ...m, [entry.file]: why.text }));
          if (why.expired) this.expired.emit();
        },
      });
  }
}
