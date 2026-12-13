import { inject } from '@angular/core';
import type { Provider } from '@angular/core';
import { of } from 'rxjs';

import { VIDEO_HISTORY } from '../lib/history/history.port';
import { InMemoryVideoHistory } from '../lib/history/in-memory.history';
import type { VideoEdit } from '../lib/video-edit/model';
import { VIDEO_EDIT } from '../lib/video-edit/tokens';
import type { Generation } from '../lib/video/model';
import { VIDEO_GENERATION } from '../lib/video/tokens';

/** The history over whatever the generation and edit ports of the test hold. */
export const MEMORY_HISTORY: Provider = { provide: VIDEO_HISTORY, useFactory: () => new InMemoryVideoHistory(inject(VIDEO_GENERATION), inject(VIDEO_EDIT)) };

/** The history over two fixed lists (a spec of the history alone). */
export const historyOf = (generations: readonly Generation[] = [], edits: readonly VideoEdit[] = []): Provider => ({
  provide: VIDEO_HISTORY,
  useValue: new InMemoryVideoHistory({ list: () => of(generations) } as never, { list: () => of(edits) } as never),
});
