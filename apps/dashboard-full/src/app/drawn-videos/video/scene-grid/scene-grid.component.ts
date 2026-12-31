import { AutoAnimateDirective } from '@lab/motion-ui';
import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

import { clockOf } from '../../drawn-text';
import { DrawnVideosApi } from '../../drawn-videos.api';
import { DiscardGestureComponent } from '../../gestures/discard-gesture/discard-gesture.component';
import { FilmPlan, FilmPlanAnswer, FilmScene } from '../../drawn-videos.types';
import { DrawnPictureComponent } from '../../picture/picture.component';
import { letterOf } from '../letter-rules';
import { lineOf, readOf } from '../scene-text';

/** The scenes in a grid: the picture of each one, the second it starts at and its line. */
@Component({
  selector: 'app-drawn-scene-grid',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AutoAnimateDirective, DiscardGestureComponent, DrawnPictureComponent, MatButtonModule, MatIconModule],
  templateUrl: './scene-grid.component.html',
  styleUrl: './scene-grid.component.scss',
})
export class SceneGridComponent {
  private readonly api = inject(DrawnVideosApi);

  readonly pieceId = input.required<string>();
  readonly answer = input.required<FilmPlanAnswer>();
  /** A vertical video: its cards are narrower. */
  readonly upright = input(false);
  /** With a player on the page, a picture takes it to the second its scene starts at. */
  readonly seekable = input(false);
  /** The scene that sounds in the player, from 0; -1 for none. */
  readonly playing = input(-1);
  readonly seek = output<number>();
  /** Scenes can be changed: the server is not working on the video. */
  readonly editable = input(false);
  /** The changes not applied yet, by scene from 0. */
  readonly changed = input<ReadonlyMap<number, FilmScene>>(new Map());
  /** The plan with those changes in it: the picture of a changed scene is how it would be. */
  readonly pendingPlan = input<FilmPlan | null>(null);
  readonly change = output<number>();
  /** The scenes being made again, by number from 0. */
  readonly redoing = input<ReadonlySet<number>>(new Set());
  /** The scene with a movement being made or waiting to be chosen. */
  readonly gesture = input<{ index: number; state: 'working' | 'choose' } | null>(null);
  readonly backToGesture = output<number>();

  protected readonly cards = computed(() => {
    return this.answer().film_plan.scenes.map((scene, i) => {
      const at = clockOf(scene.start);
      // what is read is what is not applied yet, where there is such a thing
      const shown = this.changed().get(i) ?? scene;
      const plan = this.changed().has(i) ? this.pendingPlan() : null;
      const middle = (scene.start + scene.end) / 2;
      return {
        index: i,
        number: i + 1,
        start: scene.start,
        at,
        goTo: $localize`:@@drawn.scene.goTo:Play from ${at}:time:`,
        line: readOf(shown),
        sung: !!lineOf(scene),
        picture: this.api.frameAddress(this.pieceId(), middle),
        // a new picture when the scene changes, saved or not
        version: plan ? `preview ${JSON.stringify([shown, letterOf(plan)])}` : JSON.stringify(scene),
        preview: plan ? () => this.api.preview(this.pieceId(), plan, middle) : null,
        pending: this.changed().has(i),
        redoing: this.redoing().has(i),
        gesture: this.gesture()?.index === i ? this.gesture()!.state : null,
        change: $localize`:@@drawn.scene.changeNumber:Change scene ${i + 1}:number:`,
        byPerson: scene.by === 'person',
      };
    });
  });
}
