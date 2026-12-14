import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ChangeDetectionStrategy, Component, OnInit, computed, effect, inject, input, output, untracked } from '@angular/core';
import { PagedList, serverPager } from '@lab/paged-list';
import { TicketService } from '@lab/server-connection';

import { LanguageService } from '../core/language';
import { textsFor } from '../core/texts';
import { InputsList } from '../shared/inputs-list/inputs-list';
import type { VideoEdit } from '../video-edit/model';
import { isEditFinished } from '../video-edit/model';
import { isFinished, type Generation, type VideoModel } from '../video/model';
import { EditCard } from './edit-card/edit-card';
import { VIDEO_HISTORY } from './history.port';
import type { HistoryItem } from './merge';
import { SaveLinkDirective } from '@lab/server-connection';

/** What the kind chips choose: the generations, the video edits, or both. */
type KindChoice = 'all' | 'generation' | 'video_edit';

/**
 * The generations and the video edits as one list, newest first, a page at a time: the server pages it, searches the prompt and the instruction, and keeps one kind.
 * The page is read again while a record on it is unfinished. A host that makes or removes something calls {@link reload}; one that announces what finished listens to `generationsShown`.
 */
@Component({
  selector: 'app-history',
  templateUrl: './history.html',
  styleUrl: './history.scss',
  imports: [EditCard, InputsList, PagedList, SaveLinkDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class History implements OnInit {
  /** The port's models, to show a model by its name; one that is no longer listed shows by its identifier. */
  readonly models = input<readonly VideoModel[]>([]);
  readonly open = output<Generation>();
  readonly repeat = output<Generation>();
  readonly remove = output<Generation>();
  readonly openEdit = output<VideoEdit>();
  readonly removeEdit = output<VideoEdit>();
  /** The generations of the page on screen, each time it changes (so a host can tell which finished). */
  readonly generationsShown = output<readonly Generation[]>();

  private readonly port = inject(VIDEO_HISTORY);
  protected readonly t = textsFor(inject(LanguageService).lang);
  protected readonly lang = inject(LanguageService).lang;
  protected readonly tickets = inject(TicketService);
  protected readonly pager = serverPager<HistoryItem, { kind?: 'generation' | 'video_edit' }>({
    listId: 'video-history',
    initialSize: 5,
    read: (query) => this.port.page(query),
    refreshWhile: { when: (items) => items.some((i) => (i.kind === 'edit' ? !isEditFinished(i.edit) : !isFinished(i.generation))), everyMs: 1500 },
  });
  protected readonly kind = computed<KindChoice>(() => this.pager.filters().kind ?? 'all');
  protected readonly kinds: readonly KindChoice[] = ['all', 'generation', 'video_edit'];
  /** The page the paged list hands over (its template context is untyped) as the history items it is made of. */
  protected readonly typed = (page: unknown): readonly HistoryItem[] => page as readonly HistoryItem[];
  private readonly names = computed(() => new Map(this.models().map((m) => [m.id, m.name])));
  /** Whether something narrows the list, so that an empty page says nothing matches instead of that there is no history. */
  protected readonly narrowing = computed(() => this.kind() !== 'all' || this.pager.search().trim() !== '');

  constructor() {
    this.port.changes?.pipe(takeUntilDestroyed()).subscribe(() => this.pager.reload());
    effect(() => {
      const items = this.pager.items();
      untracked(() => this.generationsShown.emit(items.flatMap((i) => (i.kind === 'generation' ? [i.generation] : []))));
    });
  }

  ngOnInit(): void {
    this.pager.reload();
  }

  /** Reads the page again: something was made or removed. */
  reload(): void {
    this.pager.reload();
  }

  protected choose(kind: KindChoice): void {
    this.pager.setFilters({ kind: kind === 'all' ? undefined : kind });
  }

  protected modelName(g: Generation): string {
    return this.names().get(g.settings.model) ?? g.settings.model;
  }
}
