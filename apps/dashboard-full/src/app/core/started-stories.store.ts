import { Injectable, signal } from '@angular/core';

const STORAGE_KEY = 'mo.startedStories';

/**
 * The projects made with the Story button. The server marks a project as a story (`kind: story`) only once it has a story, that is, when its text is given, so a project
 * left before that would lose its mark and the way back to its story. This keeps the ids in the browser (while it lets) until the server says the kind itself.
 */
@Injectable({ providedIn: 'root' })
export class StartedStoriesStore {
  readonly ids = signal<ReadonlySet<string>>(this.read());

  has(id: string): boolean {
    return this.ids().has(id);
  }

  add(id: string): void {
    if (this.has(id)) return;
    this.write(new Set([...this.ids(), id]));
  }

  /** Forgets these ids: the server now says what the project is, so it no longer needs this browser to remember it. */
  forget(ids: Iterable<string>): void {
    const gone = new Set(ids);
    const next = new Set([...this.ids()].filter((id) => !gone.has(id)));
    if (next.size !== this.ids().size) this.write(next);
  }

  private write(next: Set<string>): void {
    this.ids.set(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...next]));
    } catch {
      // not stored: it holds for this visit
    }
  }

  private read(): ReadonlySet<string> {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') as unknown;
      if (Array.isArray(raw)) return new Set(raw.filter((x): x is string => typeof x === 'string'));
    } catch {
      // no storage, or unreadable: none
    }
    return new Set();
  }
}
