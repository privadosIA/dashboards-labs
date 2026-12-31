import { TestBed } from '@angular/core/testing';
import { Observable, Subject, of, throwError } from 'rxjs';

import { PageSizeStore } from './page-size.store';
import { type PageQuery, type PageResult, ServerPager, serverPager } from './server-pager';

type Row = { id: number; name: string; state?: string };
type Filters = { state?: string };

describe('ServerPager', () => {
  let rows: Row[];
  let asked: (PageQuery & Filters)[];
  let delay: Subject<void> | null;

  /** A tiny server: the rows it holds, searched, filtered and cut the way the contract says. */
  function read(q: PageQuery & Filters): Observable<PageResult<Row>> {
    asked.push(q);
    const list = rows.filter((r) => (!q.q || r.name.includes(q.q)) && (!q.state || r.state === q.state));
    const page: PageResult<Row> = { items: list.slice(q.offset, q.offset + q.limit), total: list.length };
    return of(page);
  }

  function make(extra: Partial<ConstructorParameters<typeof ServerPager<Row, Filters>>[0]> = {}): ServerPager<Row, Filters> {
    return TestBed.runInInjectionContext(() => serverPager<Row, Filters>({ listId: 'spec-list', read, ...extra }));
  }

  beforeEach(() => {
    sessionStorage.clear();
    vi.useFakeTimers();
    rows = Array.from({ length: 35 }, (_, i) => ({ id: i, name: i % 5 === 0 ? `night-${i}` : `day-${i}`, state: i % 2 ? 'done' : 'failed' }));
    asked = [];
    delay = null;
  });
  afterEach(() => vi.useRealTimers());

  it('reads one page of the size asked, and the total', () => {
    const pager = make();
    pager.reload();
    expect(asked).toEqual([{ limit: 10, offset: 0 }]);
    expect(pager.items()).toHaveLength(10);
    expect(pager.total()).toBe(35);
    expect(pager.status()).toBe('ready');
    expect(pager.loaded()).toBe(true);
  });

  it('goes to another page and remembers the size for the list', () => {
    const pager = make();
    pager.reload();
    pager.goTo({ pageIndex: 1, pageSize: 20 });
    expect(asked.at(-1)).toEqual({ limit: 20, offset: 20 });
    expect(pager.items()).toHaveLength(15);
    expect(TestBed.inject(PageSizeStore).get('spec-list', 10)).toBe(20);
  });

  it('sends the search once, after the last key, from the first page', () => {
    const pager = make();
    pager.reload();
    pager.goTo({ pageIndex: 2, pageSize: 10 });
    asked.length = 0;
    pager.setSearch('n');
    pager.setSearch('ni');
    pager.setSearch('night');
    expect(pager.search()).toBe('night');
    expect(asked).toEqual([]);
    vi.advanceTimersByTime(300);
    expect(asked).toEqual([{ q: 'night', limit: 10, offset: 0 }]);
    expect(pager.total()).toBe(7);
    expect(pager.index()).toBe(0);
  });

  it('goes back to the first page when the sort or a filter changes', () => {
    const pager = make({ sort: '-created_at' });
    pager.reload();
    pager.goTo({ pageIndex: 2, pageSize: 10 });
    pager.setSort('title');
    expect(asked.at(-1)).toEqual({ sort: 'title', limit: 10, offset: 0 });
    pager.goTo({ pageIndex: 1, pageSize: 10 });
    pager.setFilters({ state: 'done' });
    expect(asked.at(-1)).toEqual({ state: 'done', sort: 'title', limit: 10, offset: 0 });
    expect(pager.total()).toBe(17);
  });

  it('keeps the previous page while the next is read, and counts only the last read', () => {
    const slow = new Subject<PageResult<Row>>();
    let calls = 0;
    const pager = make({ read: (q) => (++calls === 1 ? read(q) : slow) });
    pager.reload();
    const first = pager.items();
    pager.goTo({ pageIndex: 1, pageSize: 10 });
    expect(pager.loading()).toBe(true);
    expect(pager.items()).toBe(first);
    pager.goTo({ pageIndex: 2, pageSize: 10 });
    slow.next({ items: [{ id: 99, name: 'late' }], total: 35 });
    expect(pager.items().map((r) => r.id)).toEqual([99]);
  });

  it('goes back one page when the page it was on is now empty', () => {
    const pager = make();
    pager.reload();
    pager.goTo({ pageIndex: 3, pageSize: 10 });
    expect(pager.items()).toHaveLength(5);
    rows.splice(30, 5);
    pager.reload();
    expect(pager.index()).toBe(2);
    expect(pager.items().map((r) => r.id)).toEqual(rows.slice(20, 30).map((r) => r.id));
  });

  it('keeps the page and says why when a read fails, and tries the same page again', () => {
    let fail = false;
    const pager = make({ read: (q) => (fail ? throwError(() => new Error('down')) : read(q)) });
    pager.reload();
    const shown = pager.items();
    fail = true;
    pager.reload();
    expect(pager.status()).toBe('failed');
    expect((pager.failure() as Error).message).toBe('down');
    expect(pager.items()).toBe(shown);
    fail = false;
    pager.reload();
    expect(pager.status()).toBe('ready');
    expect(pager.failure()).toBeNull();
  });

  it('reads the page again, silently, while something on it is still changing', () => {
    rows[0].state = 'running';
    const pager = make({ refreshWhile: { when: (items) => items.some((r) => r.state === 'running'), everyMs: 1500 } });
    pager.reload();
    expect(asked).toHaveLength(1);
    vi.advanceTimersByTime(1500);
    expect(asked).toHaveLength(2);
    expect(pager.status()).toBe('ready');
    rows[0].state = 'done';
    vi.advanceTimersByTime(1500);
    expect(asked).toHaveLength(3);
    vi.advanceTimersByTime(5000);
    expect(asked).toHaveLength(3);
  });

  it('starts with the size the list remembers', () => {
    TestBed.inject(PageSizeStore).set('spec-list', 50);
    const pager = make();
    pager.reload();
    expect(asked[0].limit).toBe(50);
  });

  it('says when the read under way has answered', async () => {
    const slow = new Subject<PageResult<Row>>();
    const pager = make({ read: () => slow });
    expect(await pager.settled()).toBeUndefined();
    pager.reload();
    let done = false;
    void pager.settled().then(() => (done = true));
    await Promise.resolve();
    expect(done).toBe(false);
    slow.next({ items: [], total: 0 });
    await Promise.resolve();
    expect(done).toBe(true);
  });

  it('goes back to the first page on request', () => {
    const pager = make();
    pager.reload();
    pager.goTo({ pageIndex: 2, pageSize: 10 });
    pager.restart();
    expect(asked.at(-1)).toEqual({ limit: 10, offset: 0 });
  });
});
