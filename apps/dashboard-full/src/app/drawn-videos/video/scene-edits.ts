import { Injectable, computed, signal } from '@angular/core';

import { FilmPlan, FilmScene, PlanLetter } from '../drawn-videos.types';
import { letterOf, sameLetter, withLetter } from './letter-rules';
import { sameScene } from './scene-rules';

/** What is changed on the page and not applied yet: scenes, by their number from 0, and the letter of the whole video. */
@Injectable()
export class SceneEdits {
  readonly changed = signal<ReadonlyMap<number, FilmScene>>(new Map());
  /** `null` while the letter is the server's. */
  readonly letter = signal<PlanLetter | null>(null);
  readonly count = computed(() => this.changed().size);
  readonly pending = computed(() => this.count() > 0 || !!this.letter());

  keepLetter(next: PlanLetter, saved: FilmPlan): void {
    this.letter.set(sameLetter(next, letterOf(saved)) ? null : next);
  }

  /** `saved` is the scene the server has: going back to it is no change. */
  keep(index: number, scene: FilmScene, saved: FilmScene): void {
    const next = new Map(this.changed());
    if (sameScene(scene, saved)) next.delete(index);
    else next.set(index, scene);
    this.changed.set(next);
  }

  revert(index: number): void {
    const next = new Map(this.changed());
    next.delete(index);
    this.changed.set(next);
  }

  clear(): void {
    this.changed.set(new Map());
    this.letter.set(null);
  }

  /** The plan with the changes in it, as it is sent. */
  applyTo(plan: FilmPlan): FilmPlan {
    const letter = this.letter();
    const next = { ...plan, scenes: plan.scenes.map((scene, i) => this.changed().get(i) ?? scene) };
    return letter ? withLetter(next, letter) : next;
  }
}
