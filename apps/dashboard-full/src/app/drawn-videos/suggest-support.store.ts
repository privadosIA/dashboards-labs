import { Injectable, inject, signal } from '@angular/core';

import { ApiService } from '../core/api.service';

/** The path, whatever the server calls its parameters. */
const SUGGEST = /^\/api\/music-motion\/pieces\/\{[^}]+\}\/film-plan\/scenes\/\{[^}]+\}\/suggest$/;

/**
 * Whether this server can tell a scene from the person's words, as its own API description says: one that cannot is
 * not asked, and the box for the words is not offered. A server that does not answer is asked again the next time.
 */
@Injectable({ providedIn: 'root' })
export class SuggestSupportStore {
  private readonly api = inject(ApiService);
  private asked = false;

  readonly supported = signal(false);

  load(): void {
    if (this.asked) return;
    this.asked = true;
    this.api.openapi().subscribe({
      next: (spec) => this.supported.set(Object.entries((spec['paths'] ?? {}) as Record<string, object>).some(([path, item]) => SUGGEST.test(path) && 'post' in item)),
      error: () => (this.asked = false),
    });
  }
}
