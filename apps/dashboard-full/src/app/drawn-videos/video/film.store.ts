import { HttpErrorResponse } from '@angular/common/http';
import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { Problem, explain } from '../drawn-errors';
import { isActive } from '../drawn-text';
import { DrawnVideosApi } from '../drawn-videos.api';
import { DrawnPiece, FilmPlan, FilmPlanAnswer } from '../drawn-videos.types';

/** How often the piece is read while the server works, with the page seen and hidden. */
export const POLL_MS = 2000;
export const HIDDEN_POLL_MS = 15_000;

/**
 * One video, read from the server. The server does the whole work: this only reads, and asks to stop or to go on. It reads
 * again while the film is being made and stops reading when it ends, however it ends.
 */
@Injectable()
export class FilmStore {
  private readonly api = inject(DrawnVideosApi);

  readonly piece = signal<DrawnPiece | null>(null);
  readonly plan = signal<FilmPlanAnswer | null>(null);
  /** The video cannot be read: `missing` is one that is not there. */
  readonly error = signal<'' | 'missing' | 'unreachable'>('');
  /** Why the last order (stop, continue) was not obeyed. */
  readonly problem = signal<Problem | null>(null);
  readonly sending = signal(false);
  /** A new story was asked from this page: when the server has it, the video is drawn with it. */
  private awaitingStory = false;
  private id = '';
  private timer: ReturnType<typeof setTimeout> | undefined;
  private reading = 0;
  private closed = false;

  constructor() {
    const seen = () => {
      // back to the page: what happened while it was hidden is read at once
      if (document.visibilityState === 'visible' && this.timer !== undefined) void this.read();
    };
    document.addEventListener('visibilitychange', seen);
    inject(DestroyRef).onDestroy(() => {
      this.closed = true;
      clearTimeout(this.timer);
      document.removeEventListener('visibilitychange', seen);
    });
  }

  load(id: string): Promise<void> {
    this.id = id;
    this.piece.set(null);
    this.plan.set(null);
    this.error.set('');
    this.problem.set(null);
    this.awaitingStory = false;
    return this.read();
  }

  async read(): Promise<void> {
    clearTimeout(this.timer);
    this.timer = undefined;
    const turn = ++this.reading;
    const stale = () => turn !== this.reading || this.closed;
    try {
      const piece = await firstValueFrom(this.api.piece(this.id));
      if (stale()) return;
      this.piece.set(piece);
      this.error.set('');
      try {
        const plan = await firstValueFrom(this.api.plan(this.id));
        if (stale()) return;
        this.plan.set(plan);
        if (this.awaitingStory && !plan.planning) {
          this.awaitingStory = false;
          if (!plan.error) return void (await this.resume());
          this.problem.set({ message: $localize`:@@drawn.video.storyFailed:The model could not think another story. Try again.`, detail: plan.error });
        }
      } catch {
        if (stale()) return; // the plan there was stays; the next read brings it
      }
    } catch (e) {
      if (stale()) return;
      const missing = (e as HttpErrorResponse).status === 404;
      this.error.set(missing ? 'missing' : 'unreachable');
      if (missing) return;
    }
    const now = this.piece();
    // a server that did not answer is asked again, however the video was
    if (this.error() || this.plan()?.planning || (now && isActive(now))) this.timer = setTimeout(() => void this.read(), document.visibilityState === 'hidden' ? HIDDEN_POLL_MS : POLL_MS);
  }

  stop(): Promise<void> {
    return this.order(() => firstValueFrom(this.api.stopFilm(this.id)), $localize`:@@drawn.video.stopFailed:It could not be stopped. Try again.`);
  }

  /** Asks for the film again: the server goes on from what is done. */
  resume(): Promise<void> {
    return this.order(() => firstValueFrom(this.api.startFilm(this.id)), $localize`:@@drawn.video.resumeFailed:It could not go on. Try again.`);
  }

  /** The song is heard again in the language said and, once heard, the video is drawn with what was heard. */
  async relisten(language: string): Promise<void> {
    this.sending.set(true);
    this.problem.set(null);
    try {
      await firstValueFrom(this.api.transcribe(this.id, language));
    } catch (e) {
      this.problem.set(explain(e, $localize`:@@drawn.video.relistenFailed:The song could not be listened to again. Try again.`));
      this.sending.set(false);
      return;
    }
    await this.resume();
  }

  /**
   * Keeps the person's scenes and has the video drawn again. `false` when the scenes were not kept: they are still on the
   * page. When they were kept and the drawing did not start, the piece says that its video is `outdated`.
   */
  async apply(plan: FilmPlan): Promise<boolean> {
    this.sending.set(true);
    this.problem.set(null);
    try {
      this.plan.set(await firstValueFrom(this.api.savePlan(this.id, plan)));
    } catch (e) {
      const said = explain(e, $localize`:@@drawn.video.saveFailed:The changes could not be saved. Try again.`);
      const refused = (e as HttpErrorResponse).status === 422;
      this.problem.set(refused ? { ...said, message: $localize`:@@drawn.video.saveRefused:The server does not accept the changes. Open the scene its answer names, change something and apply again. Your changes are still here.` } : said);
      this.sending.set(false);
      return false;
    }
    await this.resume();
    return true;
  }

  /** Asks for another story; `all` throws away the person's scenes too. */
  async think(all: boolean): Promise<void> {
    this.sending.set(true);
    this.problem.set(null);
    try {
      this.plan.set(await firstValueFrom(this.api.thinkAgain(this.id, all)));
      this.awaitingStory = true;
      await this.read();
    } catch (e) {
      this.problem.set(explain(e, $localize`:@@drawn.video.storyFailed:The model could not think another story. Try again.`));
    }
    this.sending.set(false);
  }

  private async order(send: () => Promise<unknown>, otherwise: string): Promise<void> {
    this.sending.set(true);
    this.problem.set(null);
    try {
      await send();
    } catch (e) {
      this.problem.set(explain(e, otherwise));
    }
    await this.read();
    this.sending.set(false);
  }
}
