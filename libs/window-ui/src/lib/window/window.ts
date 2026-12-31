import { OverlayContainer } from '@angular/cdk/overlay';
import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, computed, effect, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { BusyScope } from '@lab/busy-ui';

import { WINDOW_UI_LANG } from '../provide-window-ui';
import { windowTexts } from '../texts';
import type { WindowSize } from '../window.model';

/** Under this width a window fills the screen: there is nothing to move or resize on a phone. */
const PHONE = 640;

/**
 * The window every modal that is not a question uses: a native `<dialog>` opened with `showModal()` (top layer, focus held inside, Esc and the dark area for free) with a **bar** that moves it (title, an
 * optional note, maximize, ×), a **corner** that resizes it, a **maximize** that fills the screen and a body that scrolls on its own. It takes only the dashboard's `--lab-*` tokens. Spec `window-ui-kit`.
 *
 * ```html
 * <lab-window [open]="n() !== null" [title]="'Adjust piece ' + n()" [note]="span()" size="large" (closed)="n.set(null)"> …what it holds… </lab-window>
 * ```
 *
 * `[labWindowFooter]` projects buttons pinned under the body. To open a component in a window by code, use `LabWindowService`.
 */
@Component({
  selector: 'lab-window',
  imports: [BusyScope, NgTemplateOutlet],
  templateUrl: './window.html',
  styleUrl: './window.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LabWindow implements OnDestroy {
  /** The window is open while this is true. */
  readonly open = input(true);
  readonly title = input.required<string>();
  /** A small note next to the title. */
  readonly note = input('');
  readonly size = input<WindowSize>('medium');
  /** It opens filling the screen; restoring it gives the `size`. */
  readonly startMaximized = input(false);
  /** The `data-testid` of the dialog, and (unless `parts` says another) the prefix of the ones of its bar: `-bar`, `-title`, `-note`, `-maximize`, `-close`. */
  readonly testid = input('window');
  readonly parts = input<string | null>(null);
  /** The window is a busy scope (`busyScope()`): a job started from inside veils the window and not the page. */
  readonly scoped = input(false);
  /** A class for the dialog, for styles a kit scopes to it. */
  readonly windowClass = input('');
  /** The content has no padding and does not scroll by itself: it lays out its own columns. */
  readonly flush = input(false);
  /** The words of the buttons and of the bar's hint, when the dashboard says them its own way (default: `provideWindowUi({ lang })`). */
  readonly maximizeLabel = input<string | null>(null);
  readonly restoreLabel = input<string | null>(null);
  readonly closeLabel = input<string | null>(null);
  readonly dragHint = input<string | null>(null);
  /** The dialog closed, by the ×, Esc, the dark area or because `open` went false. */
  readonly closed = output<void>();

  private readonly words = windowTexts(inject(WINDOW_UI_LANG));
  private readonly overlays = inject(OverlayContainer);
  /** Where the container of the overlays was before this window took it in (the page, or the window below). */
  private overlayHome: HTMLElement | null = null;
  private overlayContainer: HTMLElement | null = null;
  protected readonly maximizeText = computed(() => this.maximizeLabel() ?? this.words.maximize);
  protected readonly restoreText = computed(() => this.restoreLabel() ?? this.words.restore);
  protected readonly closeText = computed(() => this.closeLabel() ?? this.words.close);
  protected readonly hint = computed(() => this.dragHint() ?? this.words.dragHint);

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  /** The busy scope of a `scoped` window, for the store that hands its jobs to it. */
  readonly busyScope = viewChild(BusyScope);

  /** The window fills the screen. Its size and place are kept in the element, so that restoring it puts it back where the person left it. */
  protected readonly maximized = signal(false);
  /** The window was put where it is with a style (not centred by the browser any more): it can be moved and resized from its corner. */
  private pinned = false;
  /** A press began outside the window (on the dark area): only then may the click that follows close it, so that ending a resize or a move over the dark area does not. */
  private pressedOutside = false;

  constructor() {
    effect(() => {
      const el = this.dialog().nativeElement;
      const open = this.open();
      if (open && !el.open) {
        untracked(() => this.fresh(el));
        el.showModal();
        untracked(() => this.takeOverlays(el));
      } else if (!open && el.open) el.close();
    });
  }

  ngOnDestroy(): void {
    this.giveOverlaysBack();
  }

  /**
   * A modal `<dialog>` makes everything that is not inside it inert: a select, a menu or a Material dialog opened from inside the window would be drawn above it (see `provideWindowUi`) and could not be
   * pressed. So while the window is open the container of the CDK overlays lives inside it, and goes back where it was when it closes.
   */
  private takeOverlays(el: HTMLDialogElement): void {
    const container = this.overlays.getContainerElement();
    if (container.parentElement === el) return;
    this.overlayHome = container.parentElement;
    this.overlayContainer = container;
    el.appendChild(container);
  }

  private giveOverlaysBack(): void {
    const container = this.overlayContainer;
    if (!container || !this.overlayHome) return;
    this.overlayHome.appendChild(container);
    this.overlayHome = null;
    this.overlayContainer = null;
  }

  protected part(name: string): string {
    return `${this.parts() ?? this.testid()}-${name}`;
  }

  /** Closes the window (as the × does). */
  close(): void {
    const el = this.dialog().nativeElement;
    el.close();
    // The `closed` output does not wait for the event of the browser (it comes a task later; a stand-in `<dialog>` of a test may never send it): it is said once either way.
    this.closedNow();
  }

  private said = false;

  /** The dialog closed by any means. */
  protected closedNow(): void {
    if (this.said) return;
    this.said = true;
    this.giveOverlaysBack();
    this.closed.emit();
  }

  /** Each opening starts clean: where the browser centres it, at the size it asks for (filling the screen on a phone). */
  private fresh(el: HTMLDialogElement): void {
    this.said = false;
    this.pinned = false;
    for (const name of ['inset', 'margin', 'left', 'top', 'width', 'height'] as const) el.style[name] = '';
    this.maximized.set(untracked(this.startMaximized) || globalThis.innerWidth < PHONE);
  }

  private outside(event: MouseEvent): boolean {
    const r = this.dialog().nativeElement.getBoundingClientRect();
    return event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom;
  }

  protected outsideStart(event: PointerEvent): void {
    // A press on the window may start resizing it from its corner: from then on it keeps the place it has (it stays centred, and grows with its content, until the first press).
    if (!this.pinned && event.target === this.dialog().nativeElement && !this.outside(event)) this.settle();
    this.pressedOutside = event.target === this.dialog().nativeElement && this.outside(event);
  }

  protected backdrop(event: MouseEvent): void {
    const pressed = this.pressedOutside;
    this.pressedOutside = false;
    if (event.target === this.dialog().nativeElement && pressed && this.outside(event)) this.close();
  }

  /** Puts the window where the browser centred it with a style, so that moving and resizing it do not make it jump back to the middle. It is done at the first press on the window, not when it opens: until then it stays centred while its content loads. */
  private settle(): void {
    const el = this.dialog().nativeElement;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return;
    this.place(el, r.left, r.top, r.width, r.height);
  }

  private place(el: HTMLDialogElement, left: number, top: number, width: number, height: number): void {
    const view = { w: globalThis.innerWidth, h: globalThis.innerHeight };
    el.style.inset = 'auto';
    el.style.margin = '0';
    el.style.left = `${Math.round(Math.min(Math.max(0, left), Math.max(0, view.w - width)))}px`;
    el.style.top = `${Math.round(Math.min(Math.max(0, top), Math.max(0, view.h - Math.min(height, 48))))}px`;
    this.pinned = true;
  }

  protected toggleMaximized(): void {
    this.maximized.update((on) => !on);
  }

  /** A double click on the bar (not on its buttons) maximizes the window and restores it. */
  protected barDoubleClick(event: MouseEvent): void {
    if (!(event.target as HTMLElement).closest('button')) this.toggleMaximized();
  }

  /** Moves the window with the bar: the pointer is captured by it, so it follows over anything and ends where it is let go. The window keeps part of its bar on the screen. */
  protected dragStart(event: PointerEvent): void {
    if (event.button !== 0 || this.maximized() || (event.target as HTMLElement).closest('button')) return;
    const el = this.dialog().nativeElement;
    const bar = event.currentTarget as HTMLElement;
    const r = el.getBoundingClientRect();
    if (!this.pinned) this.place(el, r.left, r.top, r.width, r.height);
    const offset = { x: event.clientX - r.left, y: event.clientY - r.top };
    if (typeof bar.setPointerCapture === 'function') bar.setPointerCapture(event.pointerId);
    const move = (m: PointerEvent): void => {
      const maxLeft = Math.max(0, globalThis.innerWidth - Math.min(r.width, 96));
      const maxTop = Math.max(0, globalThis.innerHeight - 48);
      el.style.left = `${Math.min(Math.max(-(r.width - 96), m.clientX - offset.x), maxLeft)}px`;
      el.style.top = `${Math.min(Math.max(0, m.clientY - offset.y), maxTop)}px`;
    };
    const end = (): void => {
      bar.removeEventListener('pointermove', move);
      bar.removeEventListener('pointerup', end);
      bar.removeEventListener('pointercancel', end);
    };
    bar.addEventListener('pointermove', move);
    bar.addEventListener('pointerup', end);
    bar.addEventListener('pointercancel', end);
  }
}
