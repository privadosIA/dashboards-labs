import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { AutoAnimateDirective } from '@lab/motion-ui';
import { PagedList } from '@lab/paged-list';

import { LanguageService } from '../../core/language';
import { VIDEOCLIP_OPTIONS } from '../../core/options';
import { textsFor } from '../../core/texts';
import type { SongVideoclip } from '../../port/model';
import { VIDEOCLIP } from '../../port/tokens';
import { SongProjects } from './song-projects/song-projects';
import { VideoRow } from './video-row/video-row';
import { VideoclipsStore, type VideoclipsSort } from './videoclips.store';

/**
 * The list of the videoclips made from the song, in its own tab: a server-paged list (search over the title, sort), a row per piece with its video, Open (only when the host has a page for a piece) and Delete
 * through the shared confirmation, and *Make another*. A piece being drawn says so in the confirmation: deleting it cancels it.
 */
@Component({
  selector: 'lab-videoclips-tab',
  imports: [PagedList, VideoRow, SongProjects, AutoAnimateDirective],
  providers: [VideoclipsStore],
  templateUrl: './videoclips-tab.html',
  styleUrl: './videoclips-tab.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VideoclipsTab {
  protected readonly store = inject(VideoclipsStore);
  private readonly port = inject(VIDEOCLIP);
  private readonly pieceLinkOf = inject(VIDEOCLIP_OPTIONS, { optional: true })?.pieceLink;
  protected readonly lang = inject(LanguageService).lang;
  protected readonly common = textsFor(this.lang);
  protected readonly t = this.common.videoclips;
  protected readonly pager = this.store.pager;
  protected readonly searching = computed(() => this.pager.search().trim() !== '');

  constructor() {
    this.store.read();
  }

  /** Where the page of a piece is in the host, if it has one. */
  protected link(piece: SongVideoclip): readonly string[] | null {
    return this.pieceLinkOf ? this.pieceLinkOf(piece.id) : null;
  }

  protected video(piece: SongVideoclip): string | null {
    return piece.video ? this.port.addressOf(piece.video) : null;
  }

  protected failed(): string {
    const e = this.pager.failure();
    return e instanceof Error ? e.message : String(e);
  }

  protected search(event: Event): void {
    this.pager.setSearch((event.target as HTMLInputElement).value);
  }

  protected sort(event: Event): void {
    this.store.setSort((event.target as HTMLSelectElement).value as VideoclipsSort);
  }

  protected refusalOf(id: string): string {
    const r = this.store.refusal();
    return r?.id === id ? r.text : '';
  }

  /** The row asked for confirmation and got a yes. */
  protected remove(piece: SongVideoclip): void {
    void this.store.remove(piece.id);
  }

  protected make(): void {
    void this.store.make();
  }
}
