import { DOCUMENT } from '@angular/common';
import { Injectable, OnDestroy, inject } from '@angular/core';

/**
 * A file dropped on the window does nothing: a file is opened from its button ("Open a file"), never by dropping it anywhere (owner, 2026-12-22: a drop meant for a
 * screen was taken as an import by the whole application). This only keeps the browser from leaving the application to show the dropped file. A zone that takes files
 * itself (a picture upload, the video of a shot) calls `preventDefault` on its drag and drop events: this one sees the event after it, finds it `defaultPrevented` and
 * leaves it alone, and so does a native file input.
 */
@Injectable({ providedIn: 'root' })
export class FileDropService implements OnDestroy {
  private readonly win = inject(DOCUMENT).defaultView;
  private started = false;
  private readonly listeners: [string, (e: Event) => void][] = [];

  /** Starts listening; calling it again does nothing. */
  start(): void {
    if (this.started || !this.win) return;
    this.started = true;
    this.listen('dragover', (e) => this.refuse(e as DragEvent));
    this.listen('drop', (e) => this.refuse(e as DragEvent));
  }

  ngOnDestroy(): void {
    for (const [type, fn] of this.listeners) this.win?.removeEventListener(type, fn);
    this.listeners.length = 0;
  }

  private listen(type: string, fn: (e: Event) => void): void {
    this.win?.addEventListener(type, fn);
    this.listeners.push([type, fn]);
  }

  /** A file over the window that no zone took: the pointer says it cannot be dropped here, and the browser does not open it. */
  private refuse(e: DragEvent): void {
    const target = e.target as Element | null;
    const hasFiles = Array.from(e.dataTransfer?.types ?? []).includes('Files');
    if (!hasFiles || e.defaultPrevented || (target instanceof HTMLInputElement && target.type === 'file')) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'none';
  }
}
