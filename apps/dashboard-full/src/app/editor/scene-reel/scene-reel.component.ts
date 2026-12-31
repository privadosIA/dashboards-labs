import { CdkDrag, CdkDragDrop, CdkDragHandle, CdkDropList } from '@angular/cdk/drag-drop';
import { ScrollingModule } from '@angular/cdk/scrolling';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

import { ApiService } from '../../core/api.service';
import { RunEvents } from '../../core/run-events';
import { EditorStore } from '../editor.store';
import { formatSeconds } from '../../shared/format';

/**
 * The scene reel (design plan: the project's film strip). Scenes are a
 * sequence, so they are numbered, reorderable by drag & drop, and show
 * last-render thumbnails when the artifact exists. Long reels scroll in
 * a CDK virtual viewport.
 */
@Component({
  selector: 'app-scene-reel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CdkDropList, CdkDrag, CdkDragHandle, ScrollingModule, MatIconModule, MatButtonModule],
  templateUrl: './scene-reel.component.html',
  styleUrl: './scene-reel.component.scss',
})
export class SceneReelComponent {
  protected readonly store = inject(EditorStore);
  private readonly api = inject(ApiService);

  protected readonly scenes = computed(() => this.store.config()?.scenes ?? []);

  /** The scenes whose picture the server does not have (not generated yet): they show an empty slot, not a broken image. */
  private readonly missing = signal<ReadonlySet<string>>(new Set());

  constructor() {
    // A scene marked as not generated is looked at again when a run ends (it may have made the picture) and when the person asks to check again.
    const runEvents = inject(RunEvents);
    effect(() => {
      runEvents.ended();
      this.store.recheck();
      untracked(() => this.missing.set(new Set()));
    });
  }

  protected isMissing(sceneId: string): boolean {
    return this.missing().has(sceneId);
  }

  protected markMissing(sceneId: string): void {
    this.missing.update((m) => new Set(m).add(sceneId));
  }

  protected thumbUrl(sceneId: string): string {
    return this.api.artifactUrl(this.store.projectId(), `cache/scene_${sceneId}.png`);
  }

  protected onDrop(e: CdkDragDrop<unknown>): void {
    if (e.previousIndex !== e.currentIndex) {
      this.store.reorder(e.previousIndex, e.currentIndex);
    }
  }

  protected hasErrors(i: number): boolean {
    const errs = this.store.validation()?.scenes[i];
    return !!errs && Object.keys(errs).length > 0;
  }

  protected summary(i: number): string {
    const s = this.scenes()[i];
    if (!s) return '';
    const bits: string[] = [];
    if (s.silence_seconds != null) {
      bits.push(`∅ ${formatSeconds(s.silence_seconds)}`);
    }
    if (s.motion && s.motion.type !== 'static') {
      bits.push(s.motion.type);
    }
    if (s.seed != null) {
      bits.push(`seed ${s.seed}`);
    }
    return bits.join(' · ');
  }
}
