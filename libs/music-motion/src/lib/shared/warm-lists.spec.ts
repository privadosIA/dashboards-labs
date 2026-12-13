import { type AnimationPort } from '@lab/animation-core';
import { Subject, of, throwError } from 'rxjs';

import { warmLists } from './warm-lists';

describe('warmLists', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const port = (over: Partial<AnimationPort> = {}) => {
    const calls: string[] = [];
    const read = (name: string) => () => {
      calls.push(name);
      return of([]);
    };
    const p = { piecesPage: read('pieces'), songsPage: read('songs'), draftsPage: read('drafts'), referencesPage: read('references'), presetsPage: read('presets'), catalog: read('catalog'), ...over } as unknown as AnimationPort;
    return { p, calls };
  };

  it('reads only the first page of each list', async () => {
    const asked: unknown[] = [];
    const { p } = port({ piecesPage: (q) => (asked.push(q), of({ items: [], total: 0 })) });
    warmLists(p, 0);
    await vi.advanceTimersByTimeAsync(0);
    expect(asked).toEqual([{ limit: 10, offset: 0 }]);
  });

  it('waits, then reads the lists one after the other', async () => {
    const { p, calls } = port();
    warmLists(p, 1000);
    await vi.advanceTimersByTimeAsync(999);
    expect(calls).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(calls).toEqual(['pieces', 'songs', 'drafts', 'references', 'presets', 'catalog']);
  });

  it('does not ask for the next list while one is still being read, and goes on past one that fails', async () => {
    const slow = new Subject<never>();
    const { p, calls } = port({ piecesPage: () => slow as never, songsPage: () => throwError(() => new Error('down')) });
    warmLists(p, 0);
    await vi.advanceTimersByTimeAsync(0);
    expect(calls).toEqual([]);
    slow.next(undefined as never);
    await vi.advanceTimersByTimeAsync(0);
    expect(calls).toEqual(['drafts', 'references', 'presets', 'catalog']);
  });

  it('stops when it is cancelled', async () => {
    const { p, calls } = port();
    warmLists(p, 1000).unsubscribe();
    await vi.advanceTimersByTimeAsync(2000);
    expect(calls).toEqual([]);
  });
});
