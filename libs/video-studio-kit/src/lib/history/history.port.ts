import { InjectionToken } from '@angular/core';
import type { PageQuery, PageResult } from '@lab/paged-list';
import type { Observable } from 'rxjs';

import type { HistoryItem } from './merge';

/** What the history asks the server: the page, the search in the prompt or the instruction, and one kind of record or both. */
export type HistoryQuery = PageQuery & { kind?: 'generation' | 'video_edit' };

/** The generations and the video edits as one list, newest first, a page at a time (the server pages it: `GET /api/video/history`). */
export interface VideoHistoryPort {
  page(query: HistoryQuery): Observable<PageResult<HistoryItem>>;
  /** Says that something changed on its own (an adapter that holds the lists in memory knows when); the history then reads the page again. A server one is read again while something is unfinished instead. */
  readonly changes?: Observable<void>;
}

export const VIDEO_HISTORY = new InjectionToken<VideoHistoryPort>('VIDEO_HISTORY');
