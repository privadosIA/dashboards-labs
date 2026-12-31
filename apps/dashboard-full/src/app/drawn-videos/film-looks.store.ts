import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { DrawnVideosApi } from './drawn-videos.api';
import { Look } from './drawn-videos.types';

/** The looks of the server, read once: the menu, the Library and the page to make a video all ask here. */
@Injectable({ providedIn: 'root' })
export class FilmLooksStore {
  private readonly api = inject(DrawnVideosApi);

  /** `null` until the server answers; an older server, or none, is `false`. */
  readonly available = signal<boolean | null>(null);
  readonly looks = signal<Look[]>([]);
  /** The server can make a movement from a sentence: nothing of that is shown without it. */
  readonly written = signal(false);
  /** The server draws vertical videos and makes another version of one: nothing of that is shown without it. */
  readonly vertical = signal(false);
  private reading: Promise<void> | null = null;

  load(): Promise<void> {
    this.reading ??= this.read();
    return this.reading;
  }

  private async read(): Promise<void> {
    try {
      const catalog = await firstValueFrom(this.api.catalog());
      this.looks.set(catalog.looks);
      this.available.set(catalog.available);
      this.written.set(!!catalog.written);
      this.vertical.set(!!catalog.vertical);
    } catch {
      this.available.set(false);
      this.reading = null; // a server that did not answer is asked again
    }
  }
}
