import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import type { Piece, PieceCounts, PieceState } from '@lab/animation-core';

export interface FilterOption {
  readonly value: string;
  readonly label: string;
  /** How many items of the whole list this choice would show; left out, no number is drawn. */
  readonly count?: number;
}

/**
 * The filters over a list: one row of chips for a state (single choice) and, when `searchLabel` is given, a search box. The page owns both
 * values and does the filtering (a `computed` predicate handed to `lab-paged-list`); this only draws and edits them.
 */
@Component({
  selector: 'app-list-filter',
  templateUrl: './list-filter.html',
  styleUrl: './list-filter.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ListFilter {
  readonly options = input<readonly FilterOption[]>([]);
  readonly label = input('');
  readonly value = model('all');
  /** The aria label and placeholder of the search box; without it there is no box. */
  readonly searchLabel = input<string | null>(null);
  readonly query = model('');

  protected onSearch(e: Event): void {
    this.query.set((e.target as HTMLInputElement).value);
  }
}

const PIECE_STATES: readonly PieceState[] = ['draft', 'queued', 'running', 'done', 'failed'];

/** One chip per state some piece is in, with how many are, after the chip for all of them. */
export function pieceStateChips(list: readonly Piece[], states: Record<PieceState, string>, all: string): FilterOption[] {
  const present = PIECE_STATES.filter((s) => list.some((p) => p.state === s));
  return [{ value: 'all', label: all, count: list.length }, ...present.map((s) => ({ value: s, label: states[s], count: list.filter((p) => p.state === s).length }))];
}

/** One chip for all the pieces, and one for each state the server counted at least one in (the one chosen stays even at zero), each with its number. */
export function pieceStateChipsOf(counts: PieceCounts | undefined, chosen: string, states: Record<PieceState, string>, all: string): FilterOption[] {
  if (!counts) return [];
  const present = PIECE_STATES.filter((s) => counts[s] > 0 || s === chosen);
  return [{ value: 'all', label: all, count: counts.total }, ...present.map((s) => ({ value: s, label: states[s], count: counts[s] }))];
}

/** The pieces in `state` (any when `all`) whose title has `query`, ignoring case; `null` when nothing narrows, so the list is left as it is. */
export function pieceMatcher(state: string, query: string, titleOf: (p: Piece) => string = (p) => p.title): ((p: Piece) => boolean) | null {
  const q = query.trim().toLowerCase();
  return state === 'all' && !q ? null : (p) => (state === 'all' || p.state === state) && (!q || titleOf(p).toLowerCase().includes(q));
}
