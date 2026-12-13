import type { PageResult } from '@lab/paged-list';
import { type Observable, combineLatest, defer, map, merge, skip, take } from 'rxjs';

import type { VideoEditPort } from '../video-edit/port';
import type { VideoGenerationPort } from '../video/port';
import type { HistoryQuery, VideoHistoryPort } from './history.port';
import { mergeHistory, type HistoryItem } from './merge';

/** The history of the in-memory studio: the two lists it already keeps, merged, searched, filtered by kind and cut to the page the way the server does. */
export class InMemoryVideoHistory implements VideoHistoryPort {
  constructor(
    private readonly generations: VideoGenerationPort,
    private readonly edits: VideoEditPort,
  ) {}

  /** Each change of either list, after the one that comes with the subscription. */
  readonly changes: Observable<void> = defer(() => merge(this.generations.list().pipe(skip(1)), this.edits.list().pipe(skip(1)))).pipe(map(() => undefined));

  page(query: HistoryQuery): Observable<PageResult<HistoryItem>> {
    return defer(() => combineLatest([this.generations.list().pipe(take(1)), this.edits.list().pipe(take(1))])).pipe(
      map(([generations, edits]) => {
        const needle = query.q?.trim().toLowerCase();
        const text = (item: HistoryItem): string => (item.kind === 'edit' ? `${item.edit.tool} ${Object.values(item.edit.settings).join(' ')}` : item.generation.settings.prompt).toLowerCase();
        const all = mergeHistory(generations, edits).filter((item) => (!query.kind || (query.kind === 'video_edit' ? item.kind === 'edit' : item.kind === 'generation')) && (!needle || text(item).includes(needle)));
        return { items: all.slice(query.offset, query.offset + query.limit), total: all.length };
      }),
    );
  }
}
