import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

/** How far down the page has to be scrolled before the button shows: a bit more than a screen of a short page. */
const SHOW_AFTER = 320;

/**
 * A round, semi-transparent button at the bottom corner that takes the page back to the top, smoothly, once the person has scrolled down. It sits inside the
 * element that scrolls the pages (the shell's `mat-sidenav-content`, found as its closest ancestor of that kind; the document when there is none) and follows its scroll.
 * With reduced motion the jump is not animated. It is out of the tab order while it is hidden.
 */
@Component({
  selector: 'app-scroll-top',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  templateUrl: './scroll-top.component.html',
  styleUrl: './scroll-top.component.scss',
})
export class ScrollTopComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly shown = signal(false);
  private scroller: HTMLElement | null = null;

  constructor() {
    afterNextRender(() => {
      this.scroller = this.host.nativeElement.closest<HTMLElement>('mat-sidenav-content') ?? (document.scrollingElement as HTMLElement | null);
      if (!this.scroller) return;
      const target: HTMLElement | Document = this.scroller === document.scrollingElement ? document : this.scroller;
      const update = () => this.shown.set((this.scroller?.scrollTop ?? 0) > SHOW_AFTER);
      target.addEventListener('scroll', update, { passive: true });
      this.destroyRef.onDestroy(() => target.removeEventListener('scroll', update));
      update();
    });
  }

  protected top(): void {
    const el = this.scroller;
    if (!el) return;
    const reduce = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (typeof el.scrollTo === 'function') el.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    else el.scrollTop = 0;
  }
}
