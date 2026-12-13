import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { LAB_WINDOW_DATA, LabWindowClose, setWindowTitle } from '@lab/window-ui';

import { AnimationFailure, type LibraryItem, type LibraryItemDetail, type LibraryKind } from '@lab/animation-core';
import { ANIMATION } from '../../animation/tokens';
import { LanguageService } from '../../core/language';
import { textsFor } from '../../core/texts';
import { failureText } from '../../shared/failure-text';
import { pictureOf } from '../library-item';
import { backdropOf, type PreviewMode } from '../paint';

export interface PreviewData {
  readonly kind: LibraryKind;
  readonly name: string;
}

/** How long each pose stays while Play goes through them. */
export const POSE_MS = 800;

/**
 * An item of the library large and painted with the colours of a piece (dark or light). A character has a button for each pose and each expression, a Play that goes through the poses and a choice of
 * backdrop (a background of the library) to see it on a stage. Play does not start by itself and is off for a person who asked for reduced motion.
 */
@Component({
  selector: 'app-library-preview-dialog',
  imports: [LabWindowClose],
  templateUrl: './preview-dialog.html',
  styleUrl: './preview-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PreviewDialog implements OnInit {
  protected readonly data = inject<PreviewData>(LAB_WINDOW_DATA);
  private readonly port = inject(ANIMATION);
  private readonly destroyed = inject(DestroyRef);
  protected readonly texts = textsFor(inject(LanguageService).lang);
  protected readonly t = this.texts.library.preview;
  protected readonly windowTitle = setWindowTitle(`${this.t.title} · ${this.data.name}`);

  protected readonly item = signal<LibraryItemDetail | null>(null);
  protected readonly error = signal('');
  protected readonly mode = signal<PreviewMode>('dark');
  protected readonly pose = signal('');
  protected readonly expression = signal('');
  protected readonly playing = signal(false);
  /** The backgrounds of the library, to see a character on one, and the one chosen (`''`: none). */
  protected readonly backgrounds = signal<readonly LibraryItem[]>([]);
  protected readonly backdropName = signal('');
  private readonly backdropDrawing = signal('');
  /** A person who asked for reduced motion: Play is off. */
  protected readonly reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  private timer?: ReturnType<typeof setInterval>;

  protected readonly isCharacter = computed(() => this.data.kind === 'character');
  protected readonly poses = computed(() => Object.keys(this.item()?.drawings ?? {}));
  protected readonly expressions = computed(() => this.item()?.expressions ?? []);
  protected readonly canvas = computed(() => backdropOf(this.mode()));
  /** The picture of the item: the pose and the expression chosen, painted. */
  protected readonly picture = computed(() => {
    const item = this.item();
    if (!item) return null;
    const drawing = this.isCharacter() ? item.drawings[this.pose()] : item.drawings['background'];
    return drawing ? pictureOf(drawing, { mode: this.mode(), ...(this.isCharacter() && this.expression() ? { expression: this.expression() } : {}) }) : null;
  });
  /** The background chosen, as a picture. */
  protected readonly backdrop = computed(() => (this.backdropDrawing() ? pictureOf(this.backdropDrawing(), { mode: this.mode() }) : null));

  constructor() {
    this.destroyed.onDestroy(() => this.pause());
  }

  ngOnInit(): void {
    this.port
      .libraryItem(this.data.kind, this.data.name)
      .pipe(takeUntilDestroyed(this.destroyed))
      .subscribe({
        next: (item) => {
          this.item.set(item);
          this.pose.set(item.defaultPose && item.drawings[item.defaultPose] ? item.defaultPose : (Object.keys(item.drawings)[0] ?? ''));
          this.expression.set(item.defaultExpression ?? item.expressions?.[0] ?? '');
        },
        error: (e) => this.error.set(e instanceof AnimationFailure && e.kind === 'missing' ? this.t.gone : failureText(e, this.texts)),
      });
    if (this.data.kind === 'character') {
      this.port
        .libraryItems('background')
        .pipe(takeUntilDestroyed(this.destroyed))
        .subscribe({ next: (list) => this.backgrounds.set(list), error: () => this.backgrounds.set([]) });
    }
  }

  protected choosePose(name: string): void {
    this.pause();
    this.pose.set(name);
  }

  protected chooseBackdrop(name: string): void {
    this.backdropName.set(name);
    this.backdropDrawing.set('');
    if (!name) return;
    this.port
      .libraryItem('background', name)
      .pipe(takeUntilDestroyed(this.destroyed))
      .subscribe({ next: (b) => this.backdropDrawing.set(b.drawings['background'] ?? ''), error: () => this.backdropDrawing.set('') });
  }

  /** Goes through the poses, one after the other, until Pause. Never on its own, and not for reduced motion. */
  protected play(): void {
    const poses = this.poses();
    if (this.reduced || this.playing() || poses.length < 2) return;
    this.playing.set(true);
    this.timer = setInterval(() => this.pose.update((now) => poses[(poses.indexOf(now) + 1) % poses.length]), POSE_MS);
  }

  protected pause(): void {
    clearInterval(this.timer);
    this.timer = undefined;
    this.playing.set(false);
  }
}
