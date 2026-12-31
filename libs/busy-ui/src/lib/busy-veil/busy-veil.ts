import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, Injector, afterNextRender, computed, inject, input } from '@angular/core';
import { EASE_LAB_POINTS, fadeUp, prefersReducedMotion } from '@lab/motion-ui';
import { animate, stagger } from 'motion';

import type { BusyActive } from '../busy.model';
import { BUSY_UI_OPTIONS } from '../provide-busy-ui';
import { busyTexts } from '../texts';

/**
 * What the person sees while a blocking job runs: a card over the part of the screen the job owns, with the sentence of what is being done, a small looping indicator made with `motion`
 * (a still one when the system asks for reduced motion), the progress when the job gives it, "taking longer than usual", and **Cancel** or **Stop waiting**. It takes the focus when it appears.
 * It draws only with the host dashboard's `--lab-*` tokens.
 */
@Component({
  selector: 'lab-busy-veil',
  templateUrl: './busy-veil.html',
  styleUrl: './busy-veil.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BusyVeil {
  readonly job = input.required<BusyActive>();
  /** The job is over and the veil is fading out: it blocks nothing meanwhile. */
  readonly leaving = input(false);
  /** The scope is the whole application: the veil covers the viewport. */
  readonly page = input(false);

  protected readonly t = busyTexts(inject(BUSY_UI_OPTIONS).lang);
  protected readonly cancel = computed(() => this.job().cancel);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    afterNextRender(
      () => {
        const root = this.host.nativeElement;
        // The button when there is one, else the card itself, so the focus is inside the veil and Enter on the covered part does nothing.
        (root.querySelector<HTMLElement>('[data-testid="busy-cancel"]') ?? root.querySelector<HTMLElement>('[data-testid="busy-card"]'))?.focus({ preventScroll: true });
        void fadeUp(root.querySelectorAll('.card'), { offset: 8, duration: 0.35 });
        this.loop(Array.from(root.querySelectorAll<HTMLElement>('.bar')));
      },
      { injector: this.injector },
    );
  }

  /** The bars rise and fall one after another with the family's easing; still, at a middle height, with reduced motion. */
  private loop(bars: HTMLElement[]): void {
    if (bars.length === 0) return;
    if (prefersReducedMotion()) {
      for (const bar of bars) bar.style.transform = 'scaleY(0.6)';
      return;
    }
    const controls = animate(bars, { transform: ['scaleY(0.35)', 'scaleY(1)', 'scaleY(0.35)'] }, { duration: 1.3, ease: EASE_LAB_POINTS, repeat: Infinity, delay: stagger(0.12) });
    this.destroyRef.onDestroy(() => controls.stop());
  }

  protected progressText(): string | null {
    const p = this.job().progress();
    return p ? this.t.progress(p.done, p.of) : null;
  }
}
