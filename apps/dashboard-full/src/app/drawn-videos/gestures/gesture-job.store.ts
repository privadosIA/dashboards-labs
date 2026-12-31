import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { Problem } from '../drawn-errors';
import { explainGesture } from './gesture-errors';
import { GesturesApi } from './gestures.api';
import { Gesture, GestureJob, GestureRequest, isWorking } from './gestures.types';

export const GESTURE_POLL_MS = 1000;
/** Where the request is noted, so that it is found again after the page is loaded anew. */
export const GESTURE_JOB_KEY = 'lab-drawn-gesture-job';

/** The scene a movement was asked for. */
export interface GestureScene {
  pieceId: string;
  /** Which scene of the plan, from 0. */
  index: number;
}

/** What is kept of a request beyond the page: the server knows nothing of the scene. */
interface Noted {
  id: string;
  scene?: GestureScene;
  /** A movement was already taken for the scene: nothing waits for the person. */
  chosen?: boolean;
}

function noted(): Noted | null {
  const text = localStorage.getItem(GESTURE_JOB_KEY);
  if (!text) return null;
  try {
    const kept = JSON.parse(text) as Noted;
    return typeof kept?.id === 'string' ? kept : null;
  } catch {
    // the id alone, as it was noted before the scene was
    return { id: text };
  }
}

/**
 * The request for a movement. It lives outside the panel that asks: the work is of the server, closing the panel does not stop it and
 * opening it again finds it, with what is made of it.
 */
@Injectable({ providedIn: 'root' })
export class GestureJobStore {
  private readonly api = inject(GesturesApi);

  readonly job = signal<GestureJob | null>(null);
  readonly problem = signal<Problem | null>(null);
  readonly sending = signal(false);
  /** The server refused it for something it lacks. */
  readonly unavailable = signal(false);
  /** The sentence in the box. */
  readonly say = signal('');
  readonly working = computed(() => isWorking(this.job()));
  /** The scene the request was made from. */
  readonly scene = signal<GestureScene | null>(null);
  private readonly chosen = signal(false);
  /** What the request asks of the person: nothing, that it is being made, or that there is one to choose. */
  readonly pending = computed<'working' | 'choose' | null>(() => {
    const job = this.job();
    if (!job || this.chosen()) return null;
    if (isWorking(job)) return 'working';
    return job.attempts.some((a) => a.state === 'drawing' || a.state === 'ready') ? 'choose' : null;
  });

  /** The id of the request that is followed: what is answered for another one is not taken. */
  private current = '';
  private next: ReturnType<typeof setTimeout> | undefined;

  /** A panel or the page of a video opens: the request there is, if any, is read again. */
  async open(): Promise<void> {
    this.problem.set(null);
    this.unavailable.set(false);
    if (!this.current) {
      const kept = noted();
      if (!kept) return;
      this.current = kept.id;
      this.scene.set(kept.scene ?? null);
      this.chosen.set(!!kept.chosen);
    }
    await this.read(this.current);
  }

  /** The person took one of the movements there already were: the request is kept, but it waits for nothing. */
  chose(): void {
    if (!this.current) return;
    this.chosen.set(true);
    this.note();
  }

  async ask(request: GestureRequest, scene: GestureScene): Promise<void> {
    if (this.sending()) return;
    this.sending.set(true);
    this.problem.set(null);
    this.unavailable.set(false);
    try {
      await this.forget();
      const job = await firstValueFrom(this.api.ask(request));
      this.scene.set(scene);
      this.follow(job);
    } catch (e) {
      this.unavailable.set((e as HttpErrorResponse).status === 503);
      this.problem.set(explainGesture(e, $localize`:@@drawn.gesture.askFailed:The movement could not be asked for. Try again.`));
    } finally {
      this.sending.set(false);
    }
  }

  async stop(): Promise<void> {
    if (!this.current) return;
    try {
      const job = await firstValueFrom(this.api.stop(this.current));
      if (job) this.follow(job);
      else this.clear();
    } catch (e) {
      this.problem.set(explainGesture(e, $localize`:@@drawn.gesture.stopFailed:It could not be stopped. Try again.`));
    }
  }

  /** The person wants none of it: it is stopped if it works, and nothing of it waits any more. */
  async discard(): Promise<void> {
    this.problem.set(null);
    this.say.set('');
    await this.forget();
  }

  /** Keeps one attempt with a name; the rest of the request is let go. `null` when the server refuses. */
  async keep(attempt: number, title: string): Promise<Gesture | null> {
    if (!this.current || this.sending()) return null;
    this.sending.set(true);
    this.problem.set(null);
    try {
      const gesture = await firstValueFrom(this.api.keep(this.current, attempt, title));
      await this.forget();
      this.say.set('');
      return gesture;
    } catch (e) {
      this.problem.set(explainGesture(e, $localize`:@@drawn.gesture.keepFailed:The movement could not be kept. Try again.`));
      return null;
    } finally {
      this.sending.set(false);
    }
  }

  /** Lets the request go: a job that works is stopped. The server forgets it by itself in a day, so a failure here is nothing. */
  private async forget(): Promise<void> {
    const id = this.current;
    this.clear();
    if (id) await firstValueFrom(this.api.stop(id)).catch(() => null);
  }

  private clear(): void {
    clearTimeout(this.next);
    this.current = '';
    this.job.set(null);
    this.scene.set(null);
    this.chosen.set(false);
    localStorage.removeItem(GESTURE_JOB_KEY);
  }

  private note(): void {
    const kept: Noted = { id: this.current, scene: this.scene() ?? undefined, chosen: this.chosen() || undefined };
    localStorage.setItem(GESTURE_JOB_KEY, JSON.stringify(kept));
  }

  private follow(job: GestureJob): void {
    clearTimeout(this.next);
    this.current = job.id;
    this.note();
    this.job.set(job);
    if (!this.say()) this.say.set(job.say);
    if (isWorking(job)) this.next = setTimeout(() => void this.read(job.id), GESTURE_POLL_MS);
  }

  private async read(id: string): Promise<void> {
    clearTimeout(this.next);
    try {
      const job = await firstValueFrom(this.api.job(id));
      if (id === this.current) this.follow(job);
    } catch (e) {
      if (id !== this.current) return;
      // gone with a server that stopped, or after a day; anything else is asked again
      if ((e as HttpErrorResponse).status === 404) this.clear();
      else this.next = setTimeout(() => void this.read(id), GESTURE_POLL_MS * 3);
    }
  }
}
