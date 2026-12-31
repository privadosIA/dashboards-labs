import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { Problem } from '../drawn-errors';
import { explainGesture } from './gesture-errors';
import { GesturesApi } from './gestures.api';
import { Gesture } from './gestures.types';

/** The movements the person keeps, the newest first: a scene offers them and their page lists them. */
@Injectable({ providedIn: 'root' })
export class MyGesturesStore {
  private readonly api = inject(GesturesApi);

  readonly list = signal<Gesture[]>([]);
  readonly loaded = signal(false);
  readonly problem = signal<Problem | null>(null);

  async load(): Promise<void> {
    try {
      this.list.set(await firstValueFrom(this.api.list()));
      this.loaded.set(true);
      this.problem.set(null);
    } catch (e) {
      this.problem.set(explainGesture(e, $localize`:@@drawn.gesture.listFailed:Your movements could not be read. Try again.`));
    }
  }

  /** One just kept or imported, there at once. */
  add(gesture: Gesture): void {
    this.list.update((all) => [gesture, ...all.filter((g) => g.id !== gesture.id)]);
  }

  replace(gesture: Gesture): void {
    this.list.update((all) => all.map((g) => (g.id === gesture.id ? gesture : g)));
  }

  drop(id: string): void {
    this.list.update((all) => all.filter((g) => g.id !== id));
  }
}
