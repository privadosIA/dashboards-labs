import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { ConfirmService } from '@lab/confirm-ui';

import { Folder } from '../../../core/api.models';
import { BytesPipe } from '../../../shared/pipes/bytes.pipe';
import { blockerText, reasonText, roleLabel } from '../folder-texts';
import { FoldersStore, refusalOf } from '../folders.store';

/**
 * The folder a change left behind, as an act apart: it shows what it holds and whether the copy was checked, says what stops its removal, and deletes only when the person types its path. It is never
 * deleted by the change, at the end of a copy or at a restart. When another installation uses it the server asks for an explicit acceptance, which is a box here.
 */
@Component({
  selector: 'app-delete-old-block',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BytesPipe, MatButtonModule, MatCheckboxModule, MatIconModule, MatProgressBarModule],
  templateUrl: './delete-old-block.component.html',
  styleUrl: './delete-old-block.component.scss',
})
export class DeleteOldBlockComponent {
  private readonly confirm = inject(ConfirmService);
  protected readonly store = inject(FoldersStore);

  readonly folder = input.required<Folder>();

  protected readonly old = computed(() => this.folder().old_folder!);
  protected readonly label = computed(() => roleLabel(this.folder().role));
  protected readonly blockers = computed(() => this.old().blockers ?? []);
  /** Only another installation stands in the way: the person can accept it. */
  protected readonly onlyShared = computed(() => this.blockers().length > 0 && this.blockers().every((b) => b === 'shared'));
  protected readonly acceptShared = signal(false);
  protected readonly blockerTexts = computed(() => this.blockers().filter((b) => b !== 'removing' || !this.running()).map(blockerText));
  /** What stands in the way of a deletion that goes on is not "removing" itself, nor what its own run left (the copy stays checked). */
  protected readonly canDelete = computed(() => (this.old().can_delete && this.blockers().length === 0) || (this.onlyShared() && this.acceptShared()) || (!!this.cut() && this.blockers().every((b) => b === 'removing')));
  /** The deletion of this folder, a job in the background: how far it is, or how it was cut. */
  protected readonly removal = computed(() => {
    const r = this.store.removal();
    return r && r.role === this.folder().role && r.state !== 'done' ? r : null;
  });
  protected readonly running = computed(() => this.removal()?.state === 'running');
  /** It was cut, the server stopped or it failed: asking again goes on with the rest. */
  protected readonly cut = computed(() => {
    const r = this.removal();
    return r && r.state !== 'running' && r.can_resume ? r : null;
  });
  protected readonly removalPercent = computed(() => {
    const r = this.removal();
    const [done, total] = r?.bytes_total ? [r.bytes_done, r.bytes_total] : [r?.files_done ?? 0, r?.files_total ?? 0];
    return total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
  });
  protected readonly refused = signal<string | null>(null);
  protected readonly deleting = signal(false);

  protected async stop(): Promise<void> {
    await this.store.cancelRemoval();
  }

  protected async remove(): Promise<void> {
    const old = this.old();
    this.refused.set(null);
    const answer = await this.confirm.ask({
      question: $localize`:@@folders.delete.question:Delete the old folder for good?`,
      confirmLabel: $localize`:@@folders.delete.confirm:Delete the old folder`,
      detail: old.dir,
      lostLead: $localize`:@@folders.delete.lostLead:This will delete:`,
      lost: [$localize`:@@folders.delete.lost:The ${old.files ?? 0}:FILES: files Veritmo copied from it (${new BytesPipe().transform(old.bytes)}:SIZE:), each one checked against its copy first`],
      kept: [$localize`:@@folders.delete.kept1:The copy in the new folder, which is the one in use`, $localize`:@@folders.delete.kept2:Anything in the old folder that Veritmo did not put there`],
      typed: old.dir,
    });
    if (!answer.confirmed) return;
    this.deleting.set(true);
    try {
      await this.store.deleteOld({ role: this.folder().role, confirm: old.dir, ...(this.acceptShared() ? { accept: ['shared' as const] } : {}) });
    } catch (e) {
      const refusal = refusalOf(e);
      this.refused.set(refusal ? reasonText(refusal) || refusal.error.message : $localize`:@@folders.delete.failed:The old folder could not be deleted.`);
    } finally {
      this.deleting.set(false);
    }
  }
}
