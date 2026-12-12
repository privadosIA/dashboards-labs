import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatDialog } from '@angular/material/dialog';
import { PagedList } from '@lab/paged-list';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { injectLink } from '../core/links';
import { AnimationFailure, type Part } from '@lab/animation-core';
import { ANIMATION } from '../animation/tokens';
import { MUSIC_MOTION_LINKS } from '../core/external-links';
import { LanguageService } from '../core/language';
import { textsFor } from '../core/texts';
import { ConfirmDialog, type ConfirmData } from '../shared/confirm-dialog/confirm.dialog';
import { failureText } from '../shared/failure-text';
import { ListFilter } from '../shared/list-filter/list-filter';
import { ListLoading } from '../shared/list-loading/list-loading';

/** The text of a name or description without case or accents, to compare what the person typed with it. */
const fold = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/**
 * The approved parts of the user's, with edit and delete, and the ways to make another: the form of the drafts, a part from scratch and, where the host has it, the vector catalog.
 * The drafts are in `DraftsPage`.
 */
@Component({
  selector: 'app-parts-page',
  imports: [ListFilter, ListLoading, PagedList, RouterLink],
  templateUrl: './parts.page.html',
  styleUrl: './parts.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PartsPage implements OnInit {
  private readonly port = inject(ANIMATION);
  private readonly router = inject(Router);
  /** The name of the part just kept from New part from scratch, which the page says is saved. */
  protected readonly saved = inject(ActivatedRoute).snapshot.queryParamMap.get('saved');
  protected readonly link = injectLink();
  /** Where the host has the catalog of vector parts, when it said (the link to it is drawn only then). */
  protected readonly vectorCatalog = inject(MUSIC_MOTION_LINKS).vectorCatalog;
  private readonly dialog = inject(MatDialog);
  private readonly destroyed = inject(DestroyRef);
  protected readonly lang = inject(LanguageService).lang;
  private readonly texts = textsFor(this.lang);
  protected readonly t = this.texts.parts;
  protected readonly common = this.texts;
  protected readonly links = this.texts.links;
  protected readonly notes = this.texts.notes;

  /** The approved parts of the user's, `null` until the catalog is read. */
  protected readonly mine = signal<readonly Part[] | null>(null);
  /** What the person typed to find one of their own parts. */
  protected readonly search = signal('');
  protected readonly mineFilter = computed(() => {
    const text = fold(this.search().trim());
    return !text ? null : (p: Part): boolean => fold(`${p.name} ${p.description}`).includes(text);
  });
  /** Why the list could not be read, or a deletion did not happen, in the server's words. */
  protected readonly refused = signal('');

  ngOnInit(): void {
    this.port
      .catalog()
      .pipe(takeUntilDestroyed(this.destroyed))
      .subscribe({ next: (c) => this.mine.set(c.parts.filter((p) => p.source === 'user')), error: (e) => this.refused.set(failureText(e, this.texts)) });
  }

  protected edit(part: Part): void {
    void this.router.navigate([this.link('parts', 'mine', part.name)]);
  }

  /** Asks, then deletes. A refusal because something uses the part is shown in the server's words with a second question: delete it anyway. */
  protected removePart(part: Part): void {
    this.confirmThen({ title: this.t.removePartTitle, message: `${part.name}: ${this.t.removePartMessage}`, action: this.t.removePartAction, danger: true }, () => this.deletePart(part, false));
  }

  private deletePart(part: Part, force: boolean): void {
    this.refused.set('');
    this.port
      .removePart(part.name, force)
      .pipe(takeUntilDestroyed(this.destroyed))
      .subscribe({
        next: () => this.mine.update((list) => list?.filter((p) => p.name !== part.name) ?? null),
        error: (e) => {
          // A part of the user's is only refused with a conflict when something uses it: the server says what.
          if (!force && e instanceof AnimationFailure && e.kind === 'busy') {
            this.confirmThen({ title: this.t.forceTitle, message: `${part.name}: ${e.reason}\n${this.t.forceMessage}`, action: this.t.forceAction, danger: true }, () => this.deletePart(part, true));
          } else this.refused.set(failureText(e, this.texts));
        },
      });
  }

  private confirmThen(data: ConfirmData, go: () => void): void {
    this.dialog
      .open<ConfirmDialog, ConfirmData, boolean>(ConfirmDialog, { data })
      .afterClosed()
      .subscribe((yes) => {
        if (yes) go();
      });
  }
}
