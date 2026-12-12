import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatDialog } from '@angular/material/dialog';
import { Router, RouterLink } from '@angular/router';
import { AutoAnimateDirective } from '@lab/motion-ui';
import { PagedList } from '@lab/paged-list';

import type { LibraryCharacter, LibraryItem, LibraryKind } from '@lab/animation-core';
import { ANIMATION } from '../animation/tokens';
import { injectLink } from '../core/links';
import { LanguageService } from '../core/language';
import { textsFor } from '../core/texts';
import { ConfirmDialog, type ConfirmData } from '../shared/confirm-dialog/confirm.dialog';
import { failureText } from '../shared/failure-text';
import { ListLoading } from '../shared/list-loading/list-loading';
import { LibraryCard } from './library-card/library-card';
import { PreviewDialog, type PreviewData } from './preview-dialog/preview-dialog';
import { LIBRARY_KINDS } from './library-item';

type Entry = LibraryItem | LibraryCharacter;

/** The characters and the backgrounds of the library, the program's and the person's: New, Edit and Delete are for the person's own. */
@Component({
  selector: 'app-library-page',
  imports: [AutoAnimateDirective, LibraryCard, ListLoading, PagedList, RouterLink],
  templateUrl: './library.page.html',
  styleUrl: './library.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LibraryPage implements OnInit {
  private readonly port = inject(ANIMATION);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly destroyed = inject(DestroyRef);
  protected readonly link = injectLink();
  protected readonly lang = inject(LanguageService).lang;
  private readonly texts = textsFor(this.lang);
  protected readonly t = this.texts.library;
  protected readonly common = this.texts;

  /** One list for each kind, `null` until it is read. */
  protected readonly sections = LIBRARY_KINDS.map((kind) => ({ kind, items: signal<readonly Entry[] | null>(null) }));
  /** Why a list could not be read, or a deletion did not happen, in the server's words. */
  protected readonly refused = signal('');

  ngOnInit(): void {
    for (const { kind, items } of this.sections) {
      this.port
        .libraryItems(kind)
        .pipe(takeUntilDestroyed(this.destroyed))
        .subscribe({
          next: (list) => items.set(list),
          error: (e) => {
            items.set([]);
            this.refused.set(`${this.t.readFailed} ${failureText(e, this.texts)}`);
          },
        });
    }
  }

  /** Opens the item large, painted, with its poses and expressions. */
  protected preview(kind: LibraryKind, item: Entry): void {
    this.dialog.open<PreviewDialog, PreviewData>(PreviewDialog, { data: { kind, name: item.name }, width: '760px', maxWidth: '95vw' });
  }

  /** A new item of the person's that starts as a copy of this one (the program's included). */
  protected duplicate(kind: LibraryKind, item: Entry): void {
    void this.router.navigate([this.link('library', kind, 'new')], { queryParams: { from: item.name } });
  }

  protected edit(kind: LibraryKind, item: Entry): void {
    void this.router.navigate([this.link('library', kind, item.name)]);
  }

  /** Asks, then deletes; the server's refusal is shown as it says it. */
  protected remove(kind: LibraryKind, item: Entry): void {
    const data: ConfirmData = { title: this.t.removeTitle(item.name), message: this.t.removeMessage, action: this.t.removeAction, danger: true };
    this.dialog
      .open<ConfirmDialog, ConfirmData, boolean>(ConfirmDialog, { data })
      .afterClosed()
      .subscribe((yes) => {
        if (yes) this.delete(kind, item);
      });
  }

  private delete(kind: LibraryKind, item: Entry): void {
    this.refused.set('');
    this.port
      .removeLibraryItem(kind, item.name)
      .pipe(takeUntilDestroyed(this.destroyed))
      .subscribe({
        next: () => this.sections.find((s) => s.kind === kind)?.items.update((list) => list?.filter((i) => i.name !== item.name) ?? null),
        error: (e) => this.refused.set(failureText(e, this.texts)),
      });
  }
}
