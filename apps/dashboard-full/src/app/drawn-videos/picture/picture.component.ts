import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, effect, inject, input, signal, untracked } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { Observable } from 'rxjs';

import { PictureQueue } from './picture-queue';

/** A picture of the server, asked for only once it is in view. Without an address it is an empty frame. */
@Component({
  selector: 'app-drawn-picture',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  templateUrl: './picture.component.html',
  styleUrl: './picture.component.scss',
})
export class DrawnPictureComponent {
  private readonly queue = inject(PictureQueue);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly address = input<string | null>(null);
  /** What makes it another picture; the address by default. */
  readonly version = input<string>('');
  /** For a picture that is not read from the address, such as one of a plan not saved. When it cannot be had, the one there was stays. */
  readonly get = input<(() => Observable<Blob>) | null>(null);
  readonly alt = input('');

  protected readonly url = signal<string | null>(null);
  private readonly seen = signal(typeof IntersectionObserver === 'undefined');

  constructor() {
    const observer =
      typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((entries) => this.seen.set(entries.some((e) => e.isIntersecting)), { rootMargin: '100px' });
    observer?.observe(this.host.nativeElement);
    inject(DestroyRef).onDestroy(() => observer?.disconnect());
    // Going out of view before its turn takes it out of the queue; a picture already shown stays.
    effect((onCleanup) => {
      const address = this.address();
      const key = `${address}|${this.version()}`;
      if (!address || !this.seen()) return;
      onCleanup(
        untracked(() => {
          const get = this.get() ?? undefined;
          return this.queue.ask(address, key, (url) => (url || !get) && this.url.set(url), get);
        }),
      );
    });
  }
}
