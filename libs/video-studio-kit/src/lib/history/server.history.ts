import type { ApiClient } from '@lab/api-client';
import type { PageResult } from '@lab/paged-list';
import { type Observable, map } from 'rxjs';

import { historyClient } from '../core/client';
import { toEdit } from '../video-edit/server-mapping';
import { toGeneration } from '../video/server-mapping';
import type { HistoryItem } from './merge';
import type { HistoryQuery, VideoHistoryPort } from './history.port';

/** What the adapter uses of the API client. */
export type VideoHistoryApi = Pick<ApiClient, 'getPage' | 'urlOf'>;

export interface ServerVideoHistoryOptions {
  /** The name the host gives itself to the server; the history lists what this dashboard made. */
  client?: string;
  /** The history lists what every dashboard made (a gallery). */
  allClients?: boolean;
}

/** The history of the server: one read of `GET /api/video/history` for a page of generations and edits together, filtered by the same client as the lists were. */
export class ServerVideoHistory implements VideoHistoryPort {
  constructor(
    private readonly api: VideoHistoryApi,
    private readonly options: ServerVideoHistoryOptions = {},
  ) {}

  page(query: HistoryQuery): Observable<PageResult<HistoryItem>> {
    const urlOf = (address: string) => this.api.urlOf(address);
    return this.api
      .getPage('/api/video/history', {
        query: {
          limit: query.limit,
          offset: query.offset,
          ...(query.q ? { q: query.q } : {}),
          ...(query.kind ? { kind: query.kind } : {}),
          ...(this.options.allClients ? {} : { client: historyClient(this.options.client) }),
        },
      })
      .pipe(
        map((page) => ({
          items: page.items.map((r): HistoryItem => (r.kind === 'video_edit' ? { kind: 'edit', id: r.id, edit: toEdit(r, urlOf) } : { kind: 'generation', id: r.id, generation: toGeneration(r, urlOf) })),
          total: page.total,
        })),
      );
  }
}
