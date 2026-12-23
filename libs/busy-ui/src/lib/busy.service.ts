import { Injectable, inject, signal } from '@angular/core';
import { DestroyRef } from '@angular/core';
import { Observable, Subject, from, isObservable, takeUntil } from 'rxjs';

import type { BusyActive, BusyCancel, BusyHandle, BusyJob, BusyProgress, BusyScopeRef, BusyState } from './busy.model';
import { BUSY_UI_OPTIONS } from './provide-busy-ui';
import { busyTexts } from './texts';

/** The error of a job whose wait was stopped, for a job that asked for one (`onAbandon: 'error'`). */
export class BusyAbandoned extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BusyAbandoned';
  }
}

let sequence = 0;

/** One job that is running. The veil reads it and the owner ends it. */
class ActiveJob implements BusyActive {
  readonly id = ++sequence;
  private readonly labelSignal = signal('');
  private readonly progressSignal = signal<BusyProgress | null>(null);
  private readonly stateSignal = signal<BusyState>('running');
  private readonly slowSignal = signal(false);
  private readonly cancellingSignal = signal(false);
  private readonly failureSignal = signal<string | null>(null);
  private slowTimer: ReturnType<typeof setTimeout> | undefined;
  /** Runs when the request is abandoned, so whoever holds the source can stop it. */
  onAbandon: (() => void) | undefined;

  constructor(
    readonly spec: BusyJob,
    private readonly scope: BusyScopeRef | null,
    slowAfter: number,
    private readonly onEnd: (job: ActiveJob, state: BusyState) => void,
  ) {
    this.labelSignal.set(spec.label);
    this.cancel = spec.cancel;
    const wait = spec.expectedSeconds !== undefined ? spec.expectedSeconds * 1500 : slowAfter;
    this.slowTimer = setTimeout(() => this.slowSignal.set(true), wait);
  }

  readonly cancel: BusyCancel | undefined;
  readonly label = (): string => this.labelSignal();
  readonly progress = (): BusyProgress | null => this.progressSignal();
  readonly state = (): BusyState => this.stateSignal();
  readonly slow = (): boolean => this.slowSignal();
  readonly cancelling = (): boolean => this.cancellingSignal();
  readonly cancelFailure = (): string | null => this.failureSignal();

  private saidAtEnd: string | null = null;
  readonly said = (): string | null => this.saidAtEnd;

  end(said?: string): void {
    if (said && this.stateSignal() === 'running') this.saidAtEnd = said;
    this.finish('ended');
  }

  /** The request was abandoned: the job ends as `abandoned`, which its owner can read. */
  abandon(): void {
    this.finish('abandoned');
  }

  update(patch: { label?: string; progress?: BusyProgress | null }): void {
    if (patch.label !== undefined) this.labelSignal.set(patch.label);
    if (patch.progress !== undefined) this.progressSignal.set(patch.progress);
  }

  requestCancel(): void {
    const cancel = this.cancel;
    if (!cancel || this.stateSignal() !== 'running') return;
    if (cancel.kind === 'abort') {
      cancel.then?.();
      this.abandon();
      return;
    }
    if (this.cancellingSignal()) return;
    this.cancellingSignal.set(true);
    this.failureSignal.set(null);
    const asked = cancel.run();
    const failed = (e: unknown): void => {
      this.cancellingSignal.set(false);
      this.failureSignal.set(e instanceof Error ? e.message : typeof e === 'string' ? e : ((e as { error?: { error?: { message?: string } } })?.error?.error?.message ?? String(e)));
    };
    if (isObservable(asked)) asked.subscribe({ error: failed });
    else asked.catch(failed);
  }

  private finish(state: BusyState): void {
    if (this.stateSignal() !== 'running') return;
    clearTimeout(this.slowTimer);
    this.stateSignal.set(state);
    this.scope?.detach(this);
    this.onEnd(this, state);
    if (state === 'abandoned') this.onAbandon?.();
  }
}

/**
 * Where a screen or a store declares a **blocking job**: one the screen cannot be used during. Declaring it is what classifies it as blocking, so a background run (a song being generated, a
 * render in the queue) never calls it. While the job runs, the scope it owns is inert and, after a short delay, veiled with what is being done and a way out (Cancel or Stop waiting).
 */
@Injectable({ providedIn: 'root' })
export class BusyService {
  private readonly settings = inject(BUSY_UI_OPTIONS);
  private readonly scopes = new Set<BusyScopeRef>();
  /** How many jobs are running, in any scope: for a host that wants to know whether anything blocks. */
  readonly running = signal(0);

  /** @internal The scopes register themselves while they exist. */
  register(scope: BusyScopeRef): void {
    this.scopes.add(scope);
  }

  /** @internal */
  unregister(scope: BusyScopeRef): void {
    this.scopes.delete(scope);
  }

  /** The scope a job owns when it names none: the page's, else the oldest that exists, else none (the job is tracked but nothing is veiled). */
  private defaultScope(): BusyScopeRef | null {
    const all = [...this.scopes];
    return all.find((s) => s.page()) ?? all[0] ?? null;
  }

  /** Starts a job and gives back what the owner needs to end or update it. Call `end()` when it is over, however it ended. */
  start(job: BusyJob): BusyHandle & BusyActive {
    const scope = job.scope ?? this.defaultScope();
    const active = new ActiveJob(job, scope, this.settings.slowAfter, () => this.running.update((n) => Math.max(0, n - 1)));
    this.running.update((n) => n + 1);
    scope?.attach(active);
    return active;
  }

  /**
   * Runs `source` as a blocking job and gives back an observable with the same values. The job starts when it is subscribed and ends when the source completes, fails or is unsubscribed. A job
   * whose cancel is `abort` unsubscribes the source when the person presses Stop waiting, and the observable then **completes without a value** (after `then` has run); a promise is accepted too.
   */
  run<T>(job: BusyJob, source: Observable<T> | Promise<T>): Observable<T> {
    return new Observable<T>((subscriber) => {
      const active = this.start(job) as ActiveJob;
      const abandoned = new Subject<void>();
      // The person abandoning the job (or its scope being destroyed with `abortOnDestroy`) stops the source.
      active.onAbandon = () => abandoned.next();
      const abandonedError = busyTexts(this.settings.lang).abandoned;
      const inner = (isObservable(source) ? source : from(source)).pipe(takeUntil(abandoned)).subscribe({
        next: (value) => subscriber.next(value),
        error: (e: unknown) => {
          active.end();
          subscriber.error(e);
        },
        complete: () => {
          const wasAbandoned = active.state() === 'abandoned';
          active.end();
          if (wasAbandoned && job.onAbandon === 'error') subscriber.error(new BusyAbandoned(abandonedError));
          else subscriber.complete();
        },
      });
      return () => {
        inner.unsubscribe();
        active.end();
      };
    });
  }

  /** @internal A scope being destroyed with jobs in it: they end, and the ones that asked for it abandon their request too. */
  releaseJobs(jobs: readonly BusyActive[]): void {
    for (const job of jobs) {
      const active = job as ActiveJob;
      if (active.spec.abortOnDestroy) active.abandon();
      else active.end();
    }
  }

  /** For a component that wants the job to end with it. */
  endWith(destroyRef: DestroyRef, handle: BusyHandle): void {
    destroyRef.onDestroy(() => handle.end());
  }
}
