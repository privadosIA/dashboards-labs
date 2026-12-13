import { Injectable, computed, inject, signal } from '@angular/core';
import { BusyService } from '@lab/busy-ui';
import { serverPager } from '@lab/paged-list';
import { of } from 'rxjs';

import { LanguageService } from '../../core/language';
import { textsFor } from '../../core/texts';
import { VideoclipFailed } from '../../port/port';
import type { SongVideoclip, VideoclipCounts } from '../../port/model';
import { VIDEOCLIP } from '../../port/tokens';
import { VideoclipStore } from '../videoclip.store';

/** How often the page on screen is read again while a piece on it is waiting or being drawn. */
const WATCH_MS = 1500;

export type VideoclipsSort = '-created_at' | 'title';

const isBusy = (p: SongVideoclip): boolean => p.state === 'queued' || p.state === 'running';

/**
 * The videoclips (pieces of music-motion) made from the song the page is about, a page at a time from the server: the search over the title, the sort, the page and the total are the server's.
 * It makes one more and deletes one (a piece being drawn is cancelled by the server first), and says in the server's words when it cannot. The page on screen is read again while one of its pieces is
 * being drawn.
 */
@Injectable()
export class VideoclipsStore {
  private readonly port = inject(VIDEOCLIP);
  private readonly videoclip = inject(VideoclipStore);
  private readonly busyService = inject(BusyService);
  private readonly t = textsFor(inject(LanguageService).lang).videoclips;

  readonly pager = serverPager<SongVideoclip, { state?: string }, VideoclipCounts>({
    listId: 'videoclip-pieces',
    sort: '-created_at',
    read: (query) => {
      const song = this.videoclip.song();
      return song ? this.port.videoclips(song, { limit: query.limit, offset: query.offset, ...(query.q ? { q: query.q } : {}), ...(query.sort ? { sort: query.sort } : {}), ...(query.state ? { state: query.state } : {}) }) : of({ items: [], total: 0 });
    },
    // the chips say how many pieces of the song each state has under the search, read with every page
    counts: (query) => {
      const song = this.videoclip.song();
      return song ? this.port.videoclipCounts(song, query.q) : of({ draft: 0, queued: 0, running: 0, done: 0, failed: 0, total: 0 });
    },
    refreshWhile: { when: (items) => items.some(isBusy), everyMs: WATCH_MS },
  });

  /** The piece being deleted or made (one call at a time, so a double click does nothing twice). */
  readonly working = signal<string | null>(null);
  /** What the server said when a make or a delete was refused, in its words, with the piece it was about (empty: none). */
  readonly refusal = signal<{ id: string | null; text: string; kind: VideoclipFailed['kind'] | 'other' } | null>(null);
  readonly sort = computed(() => (this.pager.sort() === 'title' ? 'title' : '-created_at') as VideoclipsSort);

  read(): void {
    this.pager.reload();
  }

  /** One chip for all the pieces and one per state the server counted, each with its number (the chosen one stays at zero). */
  readonly chips = computed(() => {
    const counts = this.pager.counts();
    const chosen = this.pager.filters().state ?? 'all';
    if (!counts) return [];
    const states = (['draft', 'queued', 'running', 'done', 'failed'] as const).filter((s) => counts[s] > 0 || s === chosen);
    return [{ value: 'all', label: this.t.all, count: counts.total }, ...states.map((s) => ({ value: s, label: this.t.states[s], count: counts[s] }))];
  });
  readonly chosen = computed(() => this.pager.filters().state ?? 'all');

  choose(state: string): void {
    this.pager.setFilters({ state: state === 'all' ? undefined : state });
  }

  setSort(sort: VideoclipsSort): void {
    this.pager.setSort(sort);
  }

  /** Makes one more piece from the song and shows the list from its first page, where the newest is. */
  make(): Promise<boolean> {
    const song = this.videoclip.song();
    if (!song || this.working()) return Promise.resolve(false);
    return this.job('', this.t.makeFailed, () => this.port.makeVideoclip(song), () => this.pager.restart());
  }

  /** Deletes the piece (the caller has asked for confirmation) and reads the page again; a page that empties goes back one. */
  remove(id: string): Promise<boolean> {
    if (this.working()) return Promise.resolve(false);
    return this.job(id, this.t.deleteFailed, () => this.port.deleteVideoclip(id), () => this.pager.reload());
  }

  clearRefusal(): void {
    this.refusal.set(null);
  }

  private async job(id: string, fallback: string, call: () => import('rxjs').Observable<unknown>, then: () => void): Promise<boolean> {
    this.working.set(id || 'make');
    this.refusal.set(null);
    try {
      await new Promise<void>((ok, no) => this.busyService.run({ label: this.t.working }, call()).subscribe({ complete: ok, error: no }));
      then();
      await this.pager.settled();
      return true;
    } catch (e) {
      this.refusal.set({ id: id || null, text: e instanceof Error && e.message ? e.message : fallback, kind: e instanceof VideoclipFailed ? e.kind : 'other' });
      return false;
    } finally {
      this.working.set(null);
    }
  }
}
