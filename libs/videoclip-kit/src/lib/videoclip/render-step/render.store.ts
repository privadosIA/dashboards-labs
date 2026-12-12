import { Injectable, computed, inject, signal } from '@angular/core';
import type { Observable, Subscription } from 'rxjs';

import { finished, type CacheFreed, type CacheFreedAll, type Estimate, type ProjectScenes, type RunProgress, type SongPiece } from '../../port/model';
import { VideoclipFailed } from '../../port/port';
import { VIDEOCLIP } from '../../port/tokens';
import { VideoclipStore } from '../videoclip.store';

const failedWith = (e: unknown): VideoclipFailed => (e instanceof VideoclipFailed ? e : new VideoclipFailed('unreachable', 0, String(e)));

/** What the Render step knows of one project: its scenes, the estimate, the run, the pieces of the song and the cache. The server is the only record. */
@Injectable()
export class RenderStore {
  private readonly port = inject(VIDEOCLIP);
  private readonly clip = inject(VideoclipStore);

  readonly project = signal('');
  readonly opened = signal<ProjectScenes | null>(null);
  readonly busy = signal<string | null>(null);
  readonly failure = signal<VideoclipFailed | null>(null);
  readonly estimate = signal<Estimate | null>(null);
  readonly run = signal<RunProgress | null>(null);
  readonly pieces = signal<readonly SongPiece[]>([]);
  readonly clipsUsed = signal(false);
  /** The piece the clips went into. */
  readonly usedIn = signal('');
  readonly cacheBytes = signal<number | null>(null);
  readonly freed = signal<CacheFreed | null>(null);
  readonly freedAll = signal<CacheFreedAll | null>(null);
  readonly saved = signal(false);

  readonly scenes = computed(() => this.opened()?.scenes ?? []);
  readonly running = computed(() => {
    const r = this.run();
    return r !== null && !finished(r.state);
  });
  /** The video of a finished run, as an address a `<video>` can play. */
  readonly videoUrl = computed(() => {
    const r = this.run();
    return r?.state === 'succeeded' && r.artifact ? this.port.fileUrl(this.project(), r.artifact) : '';
  });

  private watching: Subscription | null = null;

  /** The address of a file of the project (a picture of its sources, the video). */
  fileOf(path: string): string {
    return this.port.fileUrl(this.project(), path);
  }

  /** One call at a time: `busy` while it runs, its refusal kept as it came. */
  private go<T>(name: string, call: Observable<T>, done: (answer: T) => void): void {
    this.busy.set(name);
    this.failure.set(null);
    call.subscribe({
      next: (answer) => {
        done(answer);
        this.busy.set(null);
      },
      error: (e: unknown) => {
        this.failure.set(failedWith(e));
        this.busy.set(null);
      },
    });
  }

  clearFailure(): void {
    this.failure.set(null);
  }

  open(project: string): void {
    this.watching?.unsubscribe();
    this.project.set(project);
    this.opened.set(null);
    this.estimate.set(null);
    this.run.set(null);
    this.clipsUsed.set(false);
    this.freed.set(null);
    this.freedAll.set(null);
    this.saved.set(false);
    this.go('open', this.port.scenes(project), (scenes) => {
      this.opened.set(scenes);
      this.measure();
      const song = this.clip.song();
      if (song) this.port.piecesOf(song).subscribe({ next: (p) => this.pieces.set(p), error: () => this.pieces.set([]) });
    });
  }

  private measure(): void {
    this.port.cacheBytes(this.project()).subscribe({ next: (n) => this.cacheBytes.set(n), error: () => this.cacheBytes.set(null) });
  }

  /** Saves a changed definition and reads the scenes again; a refusal keeps every line of the server's message and the scenes as they were. */
  save(yaml: string): void {
    this.saved.set(false);
    this.go('save', this.port.saveScenes(this.project(), yaml), () => {
      this.saved.set(true);
      this.go('open', this.port.scenes(this.project()), (scenes) => this.opened.set(scenes));
    });
  }

  askEstimate(): void {
    const yaml = this.opened()?.yaml;
    if (yaml !== undefined) this.go('estimate', this.port.estimate(this.project(), yaml), (e) => this.estimate.set(e));
  }

  start(): void {
    this.go('run', this.port.startRun(this.project()), (id) => {
      this.run.set({ id, state: 'queued', scenes: [] });
      this.watching?.unsubscribe();
      this.watching = this.port.watchRun(id).subscribe({
        next: (r) => this.run.set(r),
        error: (e: unknown) => this.failure.set(failedWith(e)),
        complete: () => this.measure(),
      });
    });
  }

  useClips(piece: string, replace: boolean): void {
    this.clipsUsed.set(false);
    this.go('clips', this.port.useClips(piece, this.project(), replace), () => {
      this.usedIn.set(piece);
      this.clipsUsed.set(true);
    });
  }

  freeCache(unused: boolean): void {
    this.freed.set(null);
    this.go('free', this.port.freeCache(this.project(), unused), (f) => {
      this.freed.set(f);
      this.cacheBytes.set(f.cacheBytes);
    });
  }

  freeAllCache(): void {
    this.freedAll.set(null);
    this.go('free', this.port.freeAllCache(false), (f) => {
      this.freedAll.set(f);
      this.measure();
    });
  }

  close(): void {
    this.watching?.unsubscribe();
  }
}
