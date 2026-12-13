import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { PagedList, serverPager } from '@lab/paged-list';

import { ListFilter } from '../shared/list-filter/list-filter';

import { injectLink } from '../core/links';
import { LocalStyles, type LocalStyle } from '../animation/local-styles';
import type { Preset } from '@lab/animation-core';
import { ANIMATION } from '../animation/tokens';
import { LanguageService } from '../core/language';
import { textsFor } from '../core/texts';
import { ConfirmService } from '@lab/confirm-ui';
import { askConfirm, type ConfirmData } from '../shared/confirm/confirm';
import { failureText } from '../shared/failure-text';
import { ListLoading } from '../shared/list-loading/list-loading';

/** The styles a piece can start from, newest first, to edit or delete. They are made from a ready reference. */
@Component({
  selector: 'app-presets-page',
  imports: [RouterLink, PagedList, ListFilter, ListLoading],
  templateUrl: './presets.page.html',
  styleUrl: './presets.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PresetsPage implements OnInit {
  private readonly port = inject(ANIMATION);
  private readonly router = inject(Router);
  protected readonly link = injectLink();
  private readonly confirm = inject(ConfirmService);
  private readonly destroyed = inject(DestroyRef);
  private readonly texts = textsFor(inject(LanguageService).lang);
  protected readonly t = this.texts.presets;
  protected readonly common = this.texts;
  protected readonly lang = inject(LanguageService).lang;

  private readonly local = inject(LocalStyles);
  /** The styles kept in this browser, which the server does not have. */
  protected readonly own = this.local.styles;
  /** The styles of the server, a page at a time: the search is over the name, and the server cuts the list. */
  protected readonly pager = serverPager<Preset>({ listId: 'motion-styles', read: (q) => this.port.presetsPage(q) });
  /** Whether the person is searching, so that a list with nothing in it says nothing matches instead of that there are none. */
  protected readonly searching = computed(() => this.pager.search().trim().length > 0);
  /** Why the page could not be read, in the server's words; the page that was on screen stays. */
  protected readonly loadFailed = computed(() => (this.pager.failure() === null ? '' : failureText(this.pager.failure(), this.texts)));
  protected readonly references = signal<ReadonlySet<string>>(new Set());
  /** Why a deletion did not happen, in the server's words. */
  protected readonly refused = signal('');

  ngOnInit(): void {
    this.pager.reload();
    // Which references still exist, to say of a style whether its own is gone: a small lookup, not a list on screen, so it is read whole. Not being able to read them only leaves that unsaid.
    this.port
      .references()
      .pipe(takeUntilDestroyed(this.destroyed))
      .subscribe({ next: (list) => this.references.set(new Set(list.map((r) => r.id))), error: () => undefined });
  }

  protected gone(preset: Preset): boolean {
    return !!preset.referenceId && this.references().size > 0 && !this.references().has(preset.referenceId);
  }

  protected summary(preset: Pick<Preset, 'rhythm' | 'parts'>): string {
    return `${this.t.rhythm}: ${preset.rhythm} s · ${this.t.parts}: ${preset.parts.length ? preset.parts.join(', ') : this.t.allParts}`;
  }

  protected openOwn(style: LocalStyle): void {
    void this.router.navigate([this.link('presets', 'local', style.id)]);
  }

  protected removeOwn(style: LocalStyle): void {
    const data: ConfirmData = { title: this.t.removeTitle, message: `${style.name}: ${this.t.removeMessage}`, action: this.t.removeAction };
    askConfirm(this.confirm, data)
      .subscribe((go) => {
        if (go) this.local.remove(style.id);
      });
  }

  protected open(preset: Preset): void {
    void this.router.navigate([this.link('presets', preset.id)]);
  }

  protected remove(preset: Preset): void {
    const data: ConfirmData = { title: this.t.removeTitle, message: `${preset.name}: ${this.t.removeMessage}`, action: this.t.removeAction };
    askConfirm(this.confirm, data)
      .subscribe((go) => {
        if (!go) return;
        this.refused.set('');
        this.port
          .removePreset(preset.id)
          .pipe(takeUntilDestroyed(this.destroyed))
          .subscribe({
            next: () => this.pager.reload(),
            error: (e) => this.refused.set(failureText(e, this.texts)),
          });
      });
  }
}
