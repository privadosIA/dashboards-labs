import type { Observable } from 'rxjs';

/** What the person can do to end a job, and what ending it means. */
export type BusyCancel =
  /** The server can stop it (a run, an install, a download, a 3D generation): the button is **Cancel**, `run` asks the server, the job ends when its source reports it stopped. */
  | { kind: 'server'; run: () => Promise<unknown> | Observable<unknown> }
  /** The server cannot stop it (reading a whole folder, say): the button is **Stop waiting**, which abandons the request and runs `then` (the caller reads again what the server holds). */
  | { kind: 'abort'; then?: () => void };

/** A blocking job: using the screen meanwhile would corrupt or contradict what is running. Declaring one is what classifies it as blocking. */
export interface BusyJob {
  /** What is being done, as a sentence ("Copying the files…"), in the dashboard's language. */
  label: string;
  /** The scope the job owns; absent means the page's (the whole application). */
  scope?: BusyScopeRef;
  cancel?: BusyCancel;
  /** How long such a job usually takes, to say "taking longer than usual" at one and a half times it; absent uses the layer's default. */
  expectedSeconds?: number;
  /**
   * What the observable of `run` does when the person stops waiting: `complete` (the default) ends it with no value, for a caller that reads what the server holds again; `error` ends it with a
   * `BusyAbandoned`, for a caller that waits for the value with `await` and must not take the silence for a result.
   */
  onAbandon?: 'complete' | 'error';
  /** The owner going away (its scope is destroyed) abandons the request too, not only the veil. */
  abortOnDestroy?: boolean;
}

export type BusyState = 'running' | 'ended' | 'abandoned';

export interface BusyProgress {
  done: number;
  of: number;
}

/** The part of the screen a job owns; `<lab-busy-scope>` is the only implementation. */
export interface BusyScopeRef {
  /** The scope of the whole application (the shell): its veil covers the viewport. */
  readonly page: () => boolean;
  /** @internal */
  attach(job: BusyActive): void;
  /** @internal */
  detach(job: BusyActive): void;
}

/** A job that is running: what the owner holds to end or update it, and what the veil reads. */
export interface BusyActive {
  readonly id: number;
  readonly label: () => string;
  readonly progress: () => BusyProgress | null;
  readonly state: () => BusyState;
  readonly slow: () => boolean;
  readonly cancelling: () => boolean;
  readonly cancelFailure: () => string | null;
  readonly cancel: BusyCancel | undefined;
  /** The owner ends it (it finished, failed or was unsubscribed). `said` is what the live region says then instead of "Done.": a job that failed or was cancelled is not done. */
  end(said?: string): void;
  /** What the owner said the job ended as, if it said it. */
  readonly said?: () => string | null;
  /** Says a new sentence or a new progress. */
  update(patch: { label?: string; progress?: BusyProgress | null }): void;
  /** The person pressed the button. */
  requestCancel(): void;
}

/** What the owner of a job holds: to end it and to see whether it was abandoned. */
export type BusyHandle = Pick<BusyActive, 'end' | 'update' | 'state'>;
