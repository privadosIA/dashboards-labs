import { ChangeDetectionStrategy, Component, ElementRef, Injector, OnDestroy, afterNextRender, computed, effect, inject, input, signal, untracked } from '@angular/core';

import type { BusyActive, BusyScopeRef } from '../busy.model';
import { BusyService } from '../busy.service';
import { BUSY_UI_OPTIONS } from '../provide-busy-ui';
import { busyTexts } from '../texts';
import { BusyVeil } from '../busy-veil/busy-veil';

/**
 * The part of the screen a blocking job owns: the whole application (the shell, with `page`) or a window or a panel. While a job runs its content is **inert** from the first moment (no press, no
 * focus, no key reaches it), the veil is drawn after a short delay (a quick call flashes nothing), and when the job ends the content is usable at once while the veil fades out. A polite live region
 * says what is being done and, at the end, that it is done; the focus goes back to where it was.
 *
 * ```html
 * <lab-busy-scope [page]="true"> …the whole shell… </lab-busy-scope>
 * ```
 */
@Component({
  selector: 'lab-busy-scope',
  imports: [BusyVeil],
  templateUrl: './busy-scope.html',
  styleUrl: './busy-scope.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BusyScope implements BusyScopeRef, OnDestroy {
  /** The scope of the whole application: its veil covers the viewport. */
  readonly page = input(false);

  private readonly service = inject(BusyService);
  private readonly settings = inject(BUSY_UI_OPTIONS);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly t = busyTexts(this.settings.lang);

  private readonly jobs = signal<readonly BusyActive[]>([]);
  protected readonly blocking = computed(() => this.jobs().length > 0);
  /** The most recent job, kept while the veil fades out. */
  protected readonly shown = signal<BusyActive | null>(null);
  protected readonly drawn = signal(false);
  protected readonly leaving = signal(false);
  protected readonly announcement = signal('');
  private drawTimer: ReturnType<typeof setTimeout> | undefined;
  private fadeTimer: ReturnType<typeof setTimeout> | undefined;
  private origin: HTMLElement | null = null;
  private destroyed = false;

  constructor() {
    this.service.register(this);
    // The covered part is blocked from the first moment; the veil is drawn only if the job lasts, and fades when it ends.
    effect(() => {
      const blocking = this.blocking();
      untracked(() => (blocking ? this.onBlocked() : this.onFree()));
    });
  }

  attach(job: BusyActive): void {
    if (this.jobs().length === 0) this.origin = this.activeElement();
    this.jobs.update((all) => [...all, job]);
    this.shown.set(job);
    this.announcement.set(job.label());
  }

  detach(job: BusyActive): void {
    // A scope that is going away ends its jobs without announcing or moving the focus: there is nothing left to do it with.
    if (this.destroyed) return;
    const left = this.jobs().filter((j) => j.id !== job.id);
    this.jobs.set(left);
    if (left.length > 0) this.shown.set(left[left.length - 1]);
    if (job.state() === 'ended') this.announcement.set(job.said?.() ?? this.t.done);
    if (left.length === 0) this.restoreFocus();
  }

  ngOnDestroy(): void {
    const jobs = this.jobs();
    this.destroyed = true;
    this.service.unregister(this);
    clearTimeout(this.drawTimer);
    clearTimeout(this.fadeTimer);
    this.service.releaseJobs(jobs);
  }

  private onBlocked(): void {
    clearTimeout(this.fadeTimer);
    this.leaving.set(false);
    if (this.drawn()) return;
    clearTimeout(this.drawTimer);
    this.drawTimer = setTimeout(() => this.drawn.set(true), this.settings.showAfter);
  }

  private onFree(): void {
    clearTimeout(this.drawTimer);
    if (!this.drawn()) return;
    // It fades instead of vanishing, and blocks nothing while it does (the content is usable already).
    this.leaving.set(true);
    this.fadeTimer = setTimeout(() => {
      this.drawn.set(false);
      this.leaving.set(false);
      this.shown.set(null);
    }, this.settings.fadeOut);
  }

  private activeElement(): HTMLElement | null {
    const el = typeof document === 'undefined' ? null : document.activeElement;
    return el instanceof HTMLElement && el !== document.body ? el : null;
  }

  /** Back to the control that had the focus when the job began, or to the first one of the scope when it is gone (a deleted row, a closed step). */
  private restoreFocus(): void {
    const origin = this.origin;
    this.origin = null;
    afterNextRender(
      () => {
        if (origin?.isConnected && !origin.closest('[inert]')) {
          origin.focus({ preventScroll: true });
          return;
        }
        this.host.nativeElement.querySelector<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')?.focus({ preventScroll: true });
      },
      { injector: this.injector },
    );
  }
}
