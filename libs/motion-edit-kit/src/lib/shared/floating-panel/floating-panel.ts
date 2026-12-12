import { MatIcon } from '@angular/material/icon';
import { ChangeDetectionStrategy, Component, ElementRef, HostListener, afterNextRender, inject, input, output, signal } from '@angular/core';

const STORAGE_KEY = 'lab.motion-edit.floating-panel';
const WIDTH = 760;
const TOP = 0.1; // of the window's height, where a panel that was never moved opens
const MARGIN = 8;

interface Spot {
  readonly x: number;
  readonly y: number;
}

interface Size {
  readonly w: number;
  readonly h: number;
}

const MIN_W = 320;
const MIN_H = 160;

/**
 * A window that floats over the page without blocking it: the timeline and the preview stay usable while it is open. It is moved by its
 * title (it opens centred, wide), grows to nearly the whole screen with the expand button and closes with the X or Esc. Its content is projected. The spot it was
 * left in is remembered in this browser.
 */
@Component({
  selector: 'app-floating-panel',
  imports: [MatIcon],
  templateUrl: './floating-panel.html',
  styleUrl: './floating-panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FloatingPanel {
  readonly title = input.required<string>();
  readonly closeLabel = input.required<string>();
  readonly expandLabel = input.required<string>();
  readonly shrinkLabel = input.required<string>();
  readonly testid = input('floating-panel');
  readonly closed = output<void>();

  protected readonly spot = signal<Spot>({ x: MARGIN, y: 120 });
  /** The size the person gave it with the grip; null while it has its own (the width above and the height of its content). */
  protected readonly size = signal<Size | null>(null);
  protected readonly expanded = signal(false);
  protected readonly dragging = signal(false);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private grab: { readonly dx: number; readonly dy: number } | null = null;
  private stretch: { readonly x: number; readonly y: number; readonly from: Size } | null = null;

  constructor() {
    afterNextRender(() => {
      this.spot.set(this.clamp(this.stored() ?? { x: (window.innerWidth - WIDTH) / 2, y: window.innerHeight * TOP }));
    });
  }

  protected press(event: PointerEvent): void {
    if (this.expanded() || event.button !== 0 || (event.target as HTMLElement).closest('button')) return;
    const spot = this.spot();
    this.grab = { dx: event.clientX - spot.x, dy: event.clientY - spot.y };
    this.dragging.set(true);
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    event.preventDefault();
  }

  protected move(event: PointerEvent): void {
    if (!this.grab) return;
    this.spot.set(this.clamp({ x: event.clientX - this.grab.dx, y: event.clientY - this.grab.dy }));
  }

  protected release(): void {
    if (!this.grab) return;
    this.grab = null;
    this.dragging.set(false);
    this.remember(this.spot());
  }

  protected gripPress(event: PointerEvent): void {
    if (event.button !== 0) return;
    const box = (event.currentTarget as HTMLElement).closest('.panel')!.getBoundingClientRect();
    this.stretch = { x: event.clientX, y: event.clientY, from: { w: box.width, h: box.height } };
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    event.preventDefault();
    event.stopPropagation();
  }

  protected gripMove(event: PointerEvent): void {
    if (!this.stretch) return;
    const { x, y } = this.spot();
    const w = this.stretch.from.w + event.clientX - this.stretch.x;
    const h = this.stretch.from.h + event.clientY - this.stretch.y;
    this.size.set({
      w: Math.min(Math.max(MIN_W, w), window.innerWidth - x - MARGIN),
      h: Math.min(Math.max(MIN_H, h), window.innerHeight - y - MARGIN),
    });
  }

  protected gripRelease(): void {
    this.stretch = null;
  }

  @HostListener('keydown.escape', ['$event'])
  protected escape(event: Event): void {
    event.stopPropagation();
    this.closed.emit();
  }

  @HostListener('window:resize')
  protected resized(): void {
    this.spot.update((s) => this.clamp(s));
    this.size.update((z) => (z ? { w: Math.min(z.w, window.innerWidth - 2 * MARGIN), h: Math.min(z.h, window.innerHeight - 2 * MARGIN) } : z));
  }

  /** Keeps the title bar inside the window, so the panel can always be taken back. */
  private clamp(s: Spot): Spot {
    const width = Math.min(WIDTH, window.innerWidth - 2 * MARGIN);
    return {
      x: Math.min(Math.max(MARGIN, s.x), Math.max(MARGIN, window.innerWidth - width - MARGIN)),
      y: Math.min(Math.max(MARGIN, s.y), Math.max(MARGIN, window.innerHeight - 56)),
    };
  }

  private stored(): Spot | null {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<Spot> | null;
      return raw && typeof raw.x === 'number' && typeof raw.y === 'number' ? { x: raw.x, y: raw.y } : null;
    } catch {
      return null;
    }
  }

  private remember(s: Spot): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
    } catch {
      // the spot is only a convenience
    }
  }
}
