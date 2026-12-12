import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import type { LibraryCharacter, LibraryItem, LibraryKind } from '@lab/animation-core';
import { ANIMATION } from '../../animation/tokens';
import { LanguageService } from '../../core/language';
import { textsFor } from '../../core/texts';
import { pictureOf } from '../library-item';
import { backdropOf } from '../paint';

/** One character or background of the library: its drawing (read when the card appears), name, description, whose it is, and Edit and Delete for the person's own. */
@Component({
  selector: 'app-library-card',
  templateUrl: './library-card.html',
  styleUrl: './library-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LibraryCard implements OnInit {
  private readonly port = inject(ANIMATION);
  private readonly destroyed = inject(DestroyRef);
  protected readonly t = textsFor(inject(LanguageService).lang).library;

  readonly kind = input.required<LibraryKind>();
  readonly item = input.required<LibraryItem | LibraryCharacter>();
  readonly edit = output<void>();
  readonly duplicate = output<void>();
  readonly preview = output<void>();
  readonly remove = output<void>();

  /** Whether the person made it: only theirs can be changed. */
  protected readonly mine = computed(() => this.item().source === 'user');
  protected readonly counts = computed(() => {
    const item = this.item();
    return 'poses' in item ? [this.t.poses(item.poses.length), this.t.expressions(item.expressions.length)] : [];
  });
  /** The colour the picture is shown on (the dark background of a piece). */
  protected readonly backdrop = backdropOf('dark');
  /** The address of its drawing, `null` until it is read or when it has none. */
  protected readonly picture = signal<string | null>(null);

  /** Read once, for the item the card was made for: a card is drawn again when the list changes. */
  ngOnInit(): void {
    const { name } = this.item();
    this.port
      .libraryItem(this.kind(), name)
      .pipe(takeUntilDestroyed(this.destroyed))
      .subscribe({
        next: (detail) => {
          const drawings = detail.drawings;
          const text = (detail.defaultPose ? drawings[detail.defaultPose] : undefined) ?? Object.values(drawings)[0] ?? '';
          this.picture.set(pictureOf(text));
        },
        // No picture is not worth an alert: the card says there is none.
        error: () => this.picture.set(null),
      });
  }
}
