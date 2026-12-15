import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, output, viewChild } from '@angular/core';

import { formatDuration } from '../../../core/format';
import { LanguageService } from '../../../core/language';
import { textsFor, type StepId } from '../../../core/texts';
import type { Check } from './checks';
import type { LaunchFacts } from './launch-facts';
import { modelName } from './summarise';

/** Where a fault is shown: a step, and the first piece concerned when the step can show it. */
export interface GoTo {
  step: StepId;
  piece?: number;
}

/**
 * What the run is going to do, said before it starts: what it makes, how, on which cards, how long it takes and whether anything may be wrong, with Cancel and Run. A native
 * `<dialog>` opened with `showModal()`, so it is in the top layer with its own focus trap and Escape. It only shows: the facts come in, the answer goes out, and nothing here
 * starts a run or asks the server anything. A fault is a warning (Run stays enabled) and has a button that goes to where it is.
 */
@Component({
  selector: 'lab-launch-summary',
  templateUrl: './launch-summary.html',
  styleUrl: './launch-summary.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LaunchSummary implements AfterViewInit {
  readonly facts = input.required<LaunchFacts>();
  /** Run was pressed. */
  readonly confirmed = output<void>();
  /** Cancel, Escape or a press outside. */
  readonly cancelled = output<void>();
  /** The person asks to go and see a fault: the dialog is closed and nothing starts. */
  readonly goTo = output<GoTo>();

  private readonly t0 = textsFor(inject(LanguageService).lang);
  protected readonly t = this.t0.render.launch;
  private readonly plan = this.t0.render.gpuPlan;
  private readonly project = this.t0.project;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private finished = false;
  /** A press began on the dark area: only then may the click that follows close the dialog (a drag that ends over it does not). */
  private pressedOutside = false;

  protected readonly scenes = computed(() => this.t.scenes(this.facts().counts));
  protected readonly image = computed(() => (this.facts().imageModel ? this.t.imageModel(modelName(this.facts().imageModel as string)) : ''));
  protected readonly animation = computed(() => (this.facts().animationEngine ? this.t.animation(modelName(this.facts().animationEngine as string)) : ''));
  protected readonly retouch = computed(() => (this.facts().retouchModel ? this.t.retouch(modelName(this.facts().retouchModel as string)) : ''));
  protected readonly continuity = computed(() => {
    const c = this.facts().continuity;
    return c.exact ? this.t.continuity(this.t.continuityWord[c.continuity], false) : this.t.continuity(this.t.continuityWord[c.read], true);
  });
  protected readonly cardLine = computed(() => {
    const f = this.facts();
    if (f.cardsByHand === null) return '';
    return this.t.handPicked(f.cardsByHand === 'all' ? this.t.allCards : f.cardsByHand.map((i) => this.plan.card(i)).join(', '));
  });
  protected readonly sharingLine = computed(() => {
    const s = this.facts().sharing;
    return s ? this.t.sharing(this.plan.mode[s.mode], s.animates.map((i) => this.plan.card(i)).join(', ')) : '';
  });
  protected readonly busyLine = computed(() => {
    const s = this.facts().sharing;
    return s && s.busy.length ? this.t.busyCards(s.busy.map((i) => this.plan.card(i)).join(', ')) : '';
  });
  protected readonly time = computed(() => {
    const e = this.facts().estimate;
    return e.state === 'ready' ? this.t0.render.estimateOf(formatDuration(e.seconds), e.source) : '';
  });
  protected readonly cached = computed(() => {
    const e = this.facts().estimate;
    return e.state === 'ready' && e.cachedPhases > 0 ? this.t0.render.estimateCached(e.cachedPhases) : '';
  });
  protected readonly checks = computed(() => this.facts().checks.map((c) => ({ ...c, text: this.say(c) })));

  /** Opened as soon as it is drawn, so it is in the top layer before anything can answer it. */
  ngAfterViewInit(): void {
    this.dialog().nativeElement.showModal();
  }

  private say(c: Check): string {
    const k = this.t.check;
    const n = c.count ?? 1;
    const first = c.piece ?? 0;
    switch (c.kind) {
      case 'doubtful':
        return k.doubtful(n, first);
      case 'review':
        return k.review(n, first) + (c.message ? ` ${c.message}` : '');
      case 'fallback':
        return k.fallback(n, first);
      case 'treatment':
        return k.treatment;
      case 'cast':
        return k.cast;
      case 'sharing':
        return k.sharing(c.message ?? '');
      case 'estimate':
        return k.estimate(c.message ?? '');
    }
  }

  protected run(): void {
    this.finish();
    this.confirmed.emit();
  }

  protected cancel(): void {
    this.dialog().nativeElement.close();
    // The answer does not wait for the `close` event (a browser sends it a task later; a stand-in `<dialog>` of a test may never): `closedNow` runs once either way.
    this.closedNow();
  }

  protected go(c: Check): void {
    this.finish();
    this.goTo.emit({ step: c.step, ...(c.piece !== undefined ? { piece: c.piece } : {}) });
  }

  /** Closes the dialog for an answer that is not Cancel. */
  private finish(): void {
    this.finished = true;
    this.dialog().nativeElement.close();
  }

  /** The dialog closed by Escape or a press outside: nothing starts. */
  protected closedNow(): void {
    if (this.finished) return;
    this.finished = true;
    this.cancelled.emit();
  }

  private outside(event: MouseEvent): boolean {
    const r = this.dialog().nativeElement.getBoundingClientRect();
    return event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom;
  }

  protected press(event: PointerEvent): void {
    this.pressedOutside = event.target === this.dialog().nativeElement && this.outside(event);
  }

  protected release(event: MouseEvent): void {
    const pressed = this.pressedOutside;
    this.pressedOutside = false;
    if (event.target === this.dialog().nativeElement && pressed && this.outside(event)) this.cancel();
  }
}
