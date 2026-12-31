import { InjectionToken, Injector, signal } from '@angular/core';
import { Observable, ReplaySubject } from 'rxjs';

/** How big a window opens: a form of two fields, the usual, or a long answer. The person can resize it either way. */
export type WindowSize = 'small' | 'medium' | 'large';

/** What opens a component in a window. */
export interface LabWindowOptions<D = unknown> {
  /** The title of the bar; a component can also say it itself with `LabWindowRef.setTitle` (a title that depends on what it shows). */
  title?: string;
  /** A small note next to the title (the span of a piece, the name of a file). */
  note?: string;
  size?: WindowSize;
  /** It opens filling the screen; restoring it gives the `size`. For what has much to show at once. */
  maximized?: boolean;
  /** What the component reads with `inject(LAB_WINDOW_DATA)`. */
  data?: D;
  /** The `data-testid` of the dialog; the parts of the bar take `parts` (default: this). */
  testid?: string;
  parts?: string;
  /** The window is a busy scope: a job started from inside veils the window and not the page. */
  scoped?: boolean;
  /** A class for the dialog, for styles a kit scopes to it (`studio-kit`), as `MatDialog`'s `panelClass` was. */
  panelClass?: string;
  /** The content has no padding and does not scroll by itself (the component lays out its own columns). */
  flush?: boolean;
  /** Where the component finds its own providers (a store provided by a screen), as `MatDialog` took it from the view container. */
  injector?: Injector;
}

/** What the component opened in a window reads to know what to show. */
export const LAB_WINDOW_DATA = new InjectionToken<unknown>('LAB_WINDOW_DATA');

/**
 * The handle of an open window, which the component inside reads with `inject(LabWindowRef)` and the code that opened it keeps: `close(result)` closes it and `afterClosed()` says what it closed with
 * (`undefined` when it was closed by the ×, Esc or the dark area), as a `MatDialogRef` did.
 */
export class LabWindowRef<R = unknown> {
  /** The title of the bar; the component can set it (also while the window is open). */
  readonly title = signal('');
  /** The note next to the title; the component can change it while the window is open. */
  readonly note = signal('');
  private readonly finished = new ReplaySubject<R | undefined>(1);
  private pending: R | undefined;
  private done = false;
  /** The component drawn in the window (for a spec, or a host that needs to reach it); set once it is created. */
  componentInstance: unknown = null;
  /** Set by the window that holds it: closes the dialog. */
  closer: (() => void) | null = null;

  close(result?: R): void {
    this.pending = result;
    if (this.closer) this.closer();
    else this.finish();
  }

  setTitle(text: string): void {
    this.title.set(text);
  }

  setNote(text: string): void {
    this.note.set(text);
  }

  afterClosed(): Observable<R | undefined> {
    return this.finished.asObservable();
  }

  /** The dialog closed, by whatever means: says the result once. */
  finish(): void {
    if (this.done) return;
    this.done = true;
    this.finished.next(this.pending);
    this.finished.complete();
  }
}
