import type { Song } from './model';

/** One page of a list the server pages, and how many items match in all (`X-Total-Count`). */
export interface Page<T> {
  readonly items: readonly T[];
  /** How many items match the search and the filters, whatever the page. */
  readonly total: number;
}

/** What every paged read of the port carries: the page (`limit`, `offset`), the search over the name or title (`q`) and the sort (`field`, or `-field` for descending). */
export interface PageRequest {
  readonly limit: number;
  readonly offset: number;
  readonly q?: string;
  readonly sort?: string;
}

/** The filters of the pieces' list: only the pieces made from one song (the three go together), and only a client's. */
export interface PiecesFilter {
  readonly project?: string;
  readonly track_id?: string;
  /** The 0-based version of the song. */
  readonly variant?: number;
  readonly client?: string;
  /** Only the pieces in these states, comma separated (`draft,queued,running,done,failed`): the state the server keeps. */
  readonly state?: string;
}

/** How many pieces are in each state under the filters and the search of a list, whatever its own `state` filter. */
export interface PieceCounts {
  readonly draft: number;
  readonly queued: number;
  readonly running: number;
  readonly done: number;
  readonly failed: number;
  readonly total: number;
}

/** The pieces of `all` the filters of a list keep (the song, the client and the states), for an adapter that holds everything in memory. */
export function matchesPiecesFilter(p: { readonly state: string; readonly source: { readonly project: string; readonly trackId: string; readonly variant: number } }, f: PiecesFilter, states = true): boolean {
  const asked = f.state ? f.state.split(',') : [];
  return (
    (f.project === undefined || p.source.project === f.project) &&
    (f.track_id === undefined || p.source.trackId === f.track_id) &&
    (f.variant === undefined || p.source.variant === f.variant) &&
    (!states || asked.length === 0 || asked.includes(p.state))
  );
}

/**
 * Cuts a whole list the way the server cuts its own, for the adapter that holds everything in memory: the items whose `text` has the search (without regard to case), then the page.
 * The order is the order of `all`: the adapter sorts before it asks.
 */
export function pageOf<T>(all: readonly T[], request: PageRequest, text: (item: T) => string): Page<T> {
  const needle = request.q?.trim().toLowerCase();
  const matching = needle ? all.filter((item) => text(item).toLowerCase().includes(needle)) : all;
  return { items: matching.slice(request.offset, request.offset + request.limit), total: matching.length };
}

/** One track of one project with its versions (the library lists each version as a song of its own): what the Songs screens page, one track to a row. */
export interface SongTrack {
  /** `project/track_id`. */
  readonly id: string;
  readonly project: string;
  readonly trackId: string;
  readonly title: string;
  /** The versions that match the search, the lowest `variant` first. */
  readonly versions: readonly Song[];
}
