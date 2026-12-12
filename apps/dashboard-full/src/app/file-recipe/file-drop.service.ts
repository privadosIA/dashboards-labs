import { DOCUMENT } from '@angular/common';
import { Injectable, OnDestroy, inject, signal } from '@angular/core';

import { FileRecipeService } from './file-recipe.service';

/**
 * A file dropped anywhere on the window opens its recipe. A zone that takes files itself (the dataset upload, a picture upload) calls `preventDefault`
 * on its drag and drop events: this one sees the event after it, finds it `defaultPrevented` and leaves it alone, and so does a native file input.
 */
@Injectable({ providedIn: 'root' })
export class FileDropService implements OnDestroy {
  private readonly win = inject(DOCUMENT).defaultView;
  private readonly recipes = inject(FileRecipeService);
  private started = false;
  private readonly listeners: [string, (e: Event) => void][] = [];
  /** A file is being dragged over the window and nobody else takes it. */
  readonly dragging = signal(false);

  /** Starts listening; calling it again does nothing. */
  start(): void {
    if (this.started || !this.win) return;
    this.started = true;
    this.listen('dragover', (e) => this.over(e as DragEvent));
    // the pointer left the window: relatedTarget is null
    this.listen('dragleave', (e) => {
      if (!(e as DragEvent).relatedTarget) this.dragging.set(false);
    });
    this.listen('drop', (e) => this.drop(e as DragEvent));
    this.listen('dragend', () => this.dragging.set(false));
  }

  ngOnDestroy(): void {
    for (const [type, fn] of this.listeners) this.win?.removeEventListener(type, fn);
    this.listeners.length = 0;
  }

  private listen(type: string, fn: (e: Event) => void): void {
    this.win?.addEventListener(type, fn);
    this.listeners.push([type, fn]);
  }

  private hasFiles(e: DragEvent): boolean {
    return Array.from(e.dataTransfer?.types ?? []).includes('Files');
  }

  private taken(e: DragEvent): boolean {
    const target = e.target as Element | null;
    return e.defaultPrevented || (target instanceof HTMLInputElement && target.type === 'file');
  }

  private over(e: DragEvent): void {
    if (!this.hasFiles(e) || this.taken(e)) {
      this.dragging.set(false);
      return;
    }
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
    this.dragging.set(true);
  }

  private drop(e: DragEvent): void {
    this.dragging.set(false);
    if (!this.hasFiles(e) || this.taken(e)) return;
    e.preventDefault();
    const files = Array.from(e.dataTransfer?.files ?? []);
    if (files.length) this.recipes.open(files[0], files.length - 1);
  }
}
