import { Observable, of, throwError } from 'rxjs';

import { type Page, type PageRequest, pageOf } from '@lab/animation-core';

/**
 * A tiny server that pages one list for the specs of the screens: it holds `items` (change it to change what the server has), searches them by `text`, keeps the ones a filter in `filters`
 * accepts for the value asked (`state: (item, value) => item.state === value`), cuts the page and answers the total. Every request is kept in `calls`; `fail` makes the next reads fail.
 */
export function fakeServerPage<T, Q extends PageRequest = PageRequest>(initial: readonly T[], text: (item: T) => string, filters: { [K in Exclude<keyof Q, keyof PageRequest>]?: (item: T, value: NonNullable<Q[K]>) => boolean } = {}) {
  const server = {
    items: [...initial],
    calls: [] as Q[],
    fail: undefined as unknown,
    /** The port's page method. */
    page: (query: Q): Observable<Page<T>> => {
      server.calls.push(query);
      if (server.fail !== undefined) return throwError(() => server.fail);
      let list = server.items;
      for (const [key, keep] of Object.entries(filters) as [string, (item: T, value: unknown) => boolean][]) {
        const value = (query as Record<string, unknown>)[key];
        if (value !== undefined && value !== '') list = list.filter((item) => keep(item, value));
      }
      return of(pageOf(list, query, text));
    },
  };
  return server;
}
