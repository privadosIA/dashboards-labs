import { ChangeDetectionStrategy, Component, computed, inject, model } from '@angular/core';
import type { DraftState } from '@lab/animation-core';

import { LanguageService } from '../../core/language';
import { textsFor } from '../../core/texts';

/** What the state chips choose: one state, or every one. */
export type StateFilter = DraftState | 'all';
/** What the kind chips choose: the scene drafts a piece's batch writes, the drafts of a part, or both. */
export type KindFilter = 'scene' | 'part' | 'all';
const STATES: readonly StateFilter[] = ['all', 'writing', 'ready', 'failed'];
const KINDS: readonly KindFilter[] = ['all', 'scene', 'part'];

/**
 * The two rows of chips above the drafts list: the state and the kind (scene or part). Each is a group of toggle buttons where one is pressed; the page owns the choices and sends them to
 * the server. There is no count on the failed chip: a page of the list cannot say how many drafts of the whole list failed, and the server has no counts for drafts.
 */
@Component({
  selector: 'app-draft-filters',
  templateUrl: './draft-filters.html',
  styleUrl: './draft-filters.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DraftFilters {
  private readonly texts = textsFor(inject(LanguageService).lang);
  protected readonly t = this.texts.parts;
  protected readonly f = this.texts.parts.filters;

  readonly state = model<StateFilter>('all');
  readonly kind = model<KindFilter>('all');

  protected readonly stateChips = computed(() => STATES.map((value) => ({ value, label: value === 'all' ? this.f.all : this.t.states[value] })));
  protected readonly kindChips = computed(() => KINDS.map((value) => ({ value, label: value === 'all' ? this.f.all : value === 'scene' ? this.f.scenes : this.f.parts })));
}
