import { Injectable, signal } from '@angular/core';

/**
 * What the Kind selector offers: an ordinary project (a row with no `kind`) and the kinds the server gives a row. The animations of the music mode (`music_motion`) are
 * not one of them: they have their own switch next to the modes.
 */
export const KIND_CHOICES = ['ordinary', 'story', 'videoclip', 'generation', 'image_edit', 'video_edit', 'model_generation'] as const;
export type KindChoice = (typeof KIND_CHOICES)[number];
export type KindSet = ReadonlySet<KindChoice>;

/** No kind chosen: nothing is narrowed. */
export const NO_KINDS: KindSet = new Set<KindChoice>();

const STORAGE_KEY = 'mo.kinds';

/**
 * Whether a row of this kind is kept by the chosen ones. None chosen keeps every row (also one of a kind this dashboard does not know yet, which the server may add);
 * with some chosen, a row with no kind is an `ordinary` one and any other must be among them.
 */
export function inKinds(kind: string | undefined, chosen: KindSet): boolean {
  return chosen.size === 0 || chosen.has((kind ?? 'ordinary') as KindChoice);
}

/** The rows whose kind is among the chosen ones (all of them when none is chosen). */
export function byKinds<T extends { kind?: string }>(rows: readonly T[], chosen: KindSet): T[] {
  return rows.filter((r) => inKinds(r.kind, chosen));
}

/**
 * The kinds the user narrows the projects by, one preference for every screen that lists them, kept in the browser while it lets (like the modes). None chosen is no
 * filter, as with the client chips, so that a kind the server adds later is listed from the first day.
 */
@Injectable({ providedIn: 'root' })
export class KindFilterStore {
  readonly chosen = signal<KindSet>(this.read());

  /** Chooses these kinds (and only these); an empty list clears the filter. */
  set(kinds: readonly string[]): void {
    const next = new Set(KIND_CHOICES.filter((k) => kinds.includes(k)));
    this.chosen.set(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...next]));
    } catch {
      // not stored: it holds for this visit
    }
  }

  clear(): void {
    this.set([]);
  }

  private read(): KindSet {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return new Set(KIND_CHOICES.filter((k) => (JSON.parse(raw) as unknown[]).includes(k)));
    } catch {
      // no storage, or unreadable: no filter
    }
    return NO_KINDS;
  }
}
