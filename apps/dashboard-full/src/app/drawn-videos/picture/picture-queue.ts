import { DestroyRef, Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';

import { DrawnVideosApi } from '../drawn-videos.api';

interface Waiting {
  address: string;
  key: string;
  done: (url: string | null) => void;
  get?: () => Observable<Blob>;
}

/**
 * The pictures of one screen, asked ONE at a time (each frame starts a browser on the server) and kept while the screen
 * lives, by the key the caller gives: the same key is not asked twice, a new key is a new picture.
 */
@Injectable()
export class PictureQueue {
  private readonly api = inject(DrawnVideosApi);
  private readonly kept = new Map<string, string>();
  private waiting: Waiting[] = [];
  private busy = false;
  private closed = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.closed = true;
      this.waiting = [];
      for (const url of this.kept.values()) URL.revokeObjectURL?.(url);
      this.kept.clear();
    });
  }

  /**
   * Asks for a picture; `done` gets its local address, or `null` when it cannot be had. `get` is for one that is not read
   * from its address. Returns how to stop waiting.
   */
  ask(address: string, key: string, done: (url: string | null) => void, get?: () => Observable<Blob>): () => void {
    const url = this.kept.get(key);
    if (url) {
      done(url);
      return () => undefined;
    }
    const entry: Waiting = { address, key, done, get };
    this.waiting.push(entry);
    void this.next();
    return () => (this.waiting = this.waiting.filter((w) => w !== entry));
  }

  private async next(): Promise<void> {
    const entry = this.busy ? undefined : this.waiting.shift();
    if (!entry) return;
    this.busy = true;
    let url = this.kept.get(entry.key) ?? null;
    try {
      if (!url) {
        const blob = await firstValueFrom(entry.get ? entry.get() : this.api.picture(entry.address));
        if (!this.closed) {
          url = URL.createObjectURL(blob);
          this.kept.set(entry.key, url);
        }
      }
    } catch {
      url = null;
    }
    this.busy = false;
    if (!this.closed) entry.done(url);
    void this.next();
  }
}
