import type { AnimationPort } from '@lab/animation-core';
import { EMPTY, Subscription, catchError, concat, concatMap, defer, take, timer, type Observable } from 'rxjs';

/** The first page of each list, the size the screens ask for. */
const FIRST_PAGE = { limit: 10, offset: 0 };

/**
 * Reads the first page of the lists of the section one after the other in the background, so that the first time a screen opens its list is already there (and the server has the files in memory).
 * It waits `delayMs` first so that the screen being opened is not made to share the disk, reads a list at a time, and ignores any failure: the screen shows its own.
 * Keep the subscription and cancel it when the section closes.
 */
export function warmLists(port: AnimationPort, delayMs = 1500): Subscription {
  const one = (read: () => Observable<unknown>) => defer(read).pipe(take(1), catchError(() => EMPTY));
  return timer(delayMs)
    .pipe(concatMap(() => concat(
        one(() => port.piecesPage(FIRST_PAGE)),
        one(() => port.songsPage(FIRST_PAGE)),
        one(() => port.draftsPage(FIRST_PAGE)),
        one(() => port.referencesPage(FIRST_PAGE)),
        one(() => port.presetsPage(FIRST_PAGE)),
        one(() => port.catalog()),
      )))
    .subscribe();
}
