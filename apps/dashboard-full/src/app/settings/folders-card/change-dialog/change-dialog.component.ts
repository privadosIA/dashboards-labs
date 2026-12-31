import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatRadioModule } from '@angular/material/radio';
import { RouterLink } from '@angular/router';
import { Subject, catchError, debounceTime, finalize, map, merge, of, switchMap, tap } from 'rxjs';

import { Folder, FolderAccept, FolderJob, FolderMode, FolderProblem, FolderRefusal, FolderVerdict } from '../../../core/api.models';
import { ApiService } from '../../../core/api.service';
import { BytesPipe } from '../../../shared/pipes/bytes.pipe';
import { ContainerHelpComponent } from './container-help/container-help.component';
import { busyLink, busyText, byLang, fitIcon, fitLabel, problemText, reasonText, roleLabel, warningText } from '../folder-texts';
import { FoldersStore, refusalOf } from '../folders.store';

export interface ChangeDialogData {
  folder: Folder;
  store: FoldersStore;
}

/** How long to wait after the last key before the server looks at the path. */
const CHECK_DEBOUNCE_MS = 500;

/**
 * Changing a folder: the new path, what the server says of it (the problems that stop and the warnings that ask) before anything moves, the choice between copying what there is and using what is in the new
 * folder (always shown, copy first), and the explicit acceptance of each warning. It sends nothing the check did not accept in this dialog. The server's refusals (something running, folders fixed, a change in
 * progress) are said here with what has to end first.
 */
@Component({
  selector: 'app-change-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    BytesPipe,
    ContainerHelpComponent,
    MatButtonModule,
    MatCheckboxModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
    MatRadioModule,
    ReactiveFormsModule,
    RouterLink,
  ],
  templateUrl: './change-dialog.component.html',
  styleUrl: './change-dialog.component.scss',
})
export class ChangeDialogComponent {
  protected readonly data = inject<ChangeDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<ChangeDialogComponent, FolderJob>>(MatDialogRef);
  private readonly api = inject(ApiService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly folder = this.data.folder;
  protected readonly label = roleLabel(this.folder.role);
  /** What a path looks like, in the empty field. */
  protected readonly example = '/mnt/disk/veritmo';
  protected readonly dir = new FormControl('', { nonNullable: true });
  protected readonly mode = signal<FolderMode>('copy');
  /** What the server said of the path, and for which path and mode. */
  protected readonly verdict = signal<FolderVerdict | null>(null);
  private readonly verdictFor = signal<{ dir: string; mode: FolderMode } | null>(null);
  protected readonly checking = signal(false);
  protected readonly checkFailed = signal(false);
  protected readonly accepted = signal<ReadonlySet<string>>(new Set());
  protected readonly submitting = signal(false);
  /** What the server refused when the change was sent. */
  protected readonly refusal = signal<FolderRefusal | null>(null);
  protected readonly failed = signal(false);

  private readonly typed = signal('');
  private readonly now = new Subject<void>();

  protected readonly problems = computed(() => this.verdict()?.problems ?? []);
  protected readonly warnings = computed(() => this.verdict()?.warnings ?? []);
  /** What the server gives for a problem with a container (the facts, and the command if there is one): what has to be done before the folder can be chosen. A warning carries its own, as a recommendation. */
  protected readonly containerProblem = computed(() => this.problems().find((p) => p.detail?.command || p.detail?.change)?.detail);
  protected readonly stale = computed(() => {
    const f = this.verdictFor();
    return !f || f.dir !== this.typed().trim() || f.mode !== this.mode();
  });
  /** The copy needs more room than the new folder has (the server says it with `no_room`; this keeps the button off even if it did not). */
  protected readonly noRoom = computed(() => {
    const v = this.verdict();
    return this.mode() === 'copy' && !!v && v.needed_bytes !== undefined && v.free_bytes !== undefined && v.needed_bytes > v.free_bytes;
  });
  /** Copying into a folder that already holds all of it: there is nothing to write, only to check (the server may leave `needed_bytes` out when it is zero). */
  protected readonly allThere = computed(() => {
    const v = this.verdict();
    return this.mode() === 'copy' && !!v && (v.needed_bytes ?? 0) === 0 && (v.already_bytes ?? 0) > 0;
  });
  protected readonly allAccepted = computed(() => this.warnings().every((w) => this.accepted().has(w.code)));
  protected readonly canContinue = computed(() => !!this.verdict()?.ok && !this.stale() && !this.checking() && !this.noRoom() && this.allAccepted() && !this.submitting());
  protected readonly refusalText = computed(() => reasonText(this.refusal()));
  protected readonly missingProjects = computed(() => this.warnings().find((w) => w.code === 'missing_projects') ?? null);

  /** What the models of that folder do on this machine (only for the models folder, only if it holds some). */
  protected readonly summary = computed(() => (this.stale() ? null : (this.verdict()?.models_summary ?? null)));
  /** The ones that are not ready, with their reasons: the ready ones are in the count. */
  protected readonly notReady = computed(() => this.summary()?.items.filter((i) => i.fit.status !== 'ready') ?? []);
  protected readonly byLang = byLang;
  protected readonly fitIcon = fitIcon;
  protected readonly fitLabel = fitLabel;

  protected readonly problemText = problemText;
  protected readonly warningText = warningText;
  protected readonly busyText = busyText;
  protected readonly busyLink = busyLink;

  constructor() {
    // The server looks at the path a moment after the last key, at once on Enter or when the field is left, and again when the choice changes: what it said of an earlier path is dropped.
    merge(this.dir.valueChanges.pipe(tap((v) => this.typed.set(v)), debounceTime(CHECK_DEBOUNCE_MS), map(() => undefined)), this.now)
      .pipe(
        switchMap(() => this.check()),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe();
  }

  /** Looks at the path now (Enter, leaving the field, or the choice changed). */
  protected checkNow(): void {
    this.now.next();
  }

  /** Leaving the field looks at the path only if nothing has looked at it yet: a second look would switch Continue off while the person is pressing it, and the press would be lost. */
  protected leave(): void {
    if (this.stale() && !this.checking()) this.checkNow();
  }

  protected setMode(mode: FolderMode): void {
    this.mode.set(mode);
    this.accepted.set(new Set());
    this.checkNow();
  }

  protected accept(code: string, on: boolean): void {
    const next = new Set(this.accepted());
    if (on) next.add(code);
    else next.delete(code);
    this.accepted.set(next);
  }

  private check() {
    const dir = this.dir.value.trim();
    this.refusal.set(null);
    this.failed.set(false);
    if (!dir) {
      this.verdict.set(null);
      this.verdictFor.set(null);
      this.checking.set(false);
      return of(null);
    }
    const mode = this.mode();
    this.checking.set(true);
    this.checkFailed.set(false);
    return this.api.checkFolder({ role: this.folder.role, dir, mode }).pipe(
      tap((v) => {
        const before = this.verdictFor();
        this.verdict.set(v);
        this.verdictFor.set({ dir, mode });
        // what was accepted is accepted for that path and that choice: for another one the person is asked again; looking again at the same one keeps what is still said
        const same = before?.dir === dir && before.mode === mode;
        this.accepted.set(same ? new Set([...this.accepted()].filter((c) => v.warnings.some((w) => w.code === c))) : new Set());
      }),
      catchError(() => {
        this.verdict.set(null);
        this.verdictFor.set(null);
        this.checkFailed.set(true);
        return of(null);
      }),
      finalize(() => this.checking.set(false)),
    );
  }

  protected async submit(): Promise<void> {
    const v = this.verdict();
    if (!v || !this.canContinue()) return;
    this.submitting.set(true);
    this.refusal.set(null);
    this.failed.set(false);
    try {
      const job = await this.data.store.change({ role: this.folder.role, dir: v.dir, mode: this.mode(), accept: [...this.accepted()] as FolderAccept[] });
      this.ref.close(job);
    } catch (e) {
      const refusal = refusalOf(e);
      if (refusal && e instanceof HttpErrorResponse && e.status === 422) {
        // the server found what the check did not (a warning to accept, a problem that came up since): the dialog shows it as it shows a check
        this.verdict.set({ ...v, ok: (refusal.problems ?? []).length === 0, problems: refusal.problems ?? [], warnings: refusal.warnings?.length ? refusal.warnings : v.warnings });
      } else if (refusal) {
        this.refusal.set(refusal);
        this.data.store.refuse(this.folder.role, e);
      } else {
        this.failed.set(true);
      }
    } finally {
      this.submitting.set(false);
    }
  }

  protected examples(p: FolderProblem): string[] {
    return p.detail?.examples ?? [];
  }

  protected more(p: FolderProblem): number {
    return Math.max(0, (p.detail?.count ?? 0) - this.examples(p).length);
  }
}
