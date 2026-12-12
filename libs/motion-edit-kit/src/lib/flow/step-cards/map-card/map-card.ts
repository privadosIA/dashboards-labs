import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { hasWordTimingFeature, type Catalog, type Separate } from '@lab/animation-core';
import { ANIMATION } from '@lab/music-motion';
import { Subscription, catchError, of, take } from 'rxjs';

import { LanguageService } from '../../../core/language';
import { textsFor } from '../../../core/texts';
import { execute, failureOf } from '../../execute';
import { FlowStore } from '../../flow.store';
import { HearDialog } from '../../../shared/hear-dialog/hear-dialog';
import { reasonText } from '../../shared/reason-text';
import { type MapSummary, makeMap, transcribePiece } from '../../steps/map';

/** The Song map step: a piece is made from the song with the plan's choices and the prompt; the review shows the map and offers Transcribe when the words are only estimated. */
@Component({
  selector: 'app-map-card',
  imports: [HearDialog],
  templateUrl: './map-card.html',
  styleUrl: './map-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MapCard implements OnInit {
  private readonly store = inject(FlowStore);
  private readonly animation = inject(ANIMATION);
  private readonly destroyed = inject(DestroyRef);
  private readonly lang = inject(LanguageService).lang;
  protected readonly t = textsFor(this.lang).flow.map;
  protected readonly why = (reason?: string) => reasonText(this.lang, reason);
  protected readonly words = textsFor(this.lang).words;

  protected readonly flow = this.store.flow;
  protected readonly step = computed(() => this.flow()?.steps.map);
  protected readonly summary = computed(() => this.step()?.result as MapSummary | undefined);
  protected readonly auto = computed(() => this.flow()?.autoContinue.map === true);
  private readonly catalog = signal<Catalog | null>(null);
  /** The server times the words: hearing again asks first and offers the choice of the voice. */
  protected readonly timing = computed(() => hasWordTimingFeature(this.catalog()));
  /** Hearing again is offered while the words are only estimated, and whenever the server times them. */
  protected readonly canHear = computed(() => this.summary()?.wordsEstimated === true || this.timing());
  protected readonly asking = signal(false);
  /** The choice the plan made about the voice, which the dialog starts from. */
  protected readonly planned = computed<Separate>(() => this.flow()?.plan.animation.choices.separate ?? 'auto');
  protected readonly transcribing = signal(false);
  protected readonly transcribeError = signal('');
  protected readonly busy = signal(false);
  private running: Subscription | undefined;

  protected readonly sent = computed(() => {
    const f = this.flow();
    if (!f) return '';
    const c = f.plan.animation.choices;
    return this.t.sent(f.plan.song.title, c.style, c.level, c.fps, c.resolution);
  });

  ngOnInit(): void {
    this.animation
      .catalog()
      .pipe(take(1), catchError(() => of(null)), takeUntilDestroyed(this.destroyed))
      .subscribe((catalog) => this.catalog.set(catalog));
    if (this.step()?.status === 'pending') this.make();
  }

  protected make(): void {
    const flow = this.flow();
    const key = flow?.refs.libraryKey;
    if (!flow || !key) {
      this.store.run('map');
      this.store.fail('map', 'the song is not in the library');
      return;
    }
    this.running?.unsubscribe();
    this.running = execute(this.store, 'map', () => makeMap(this.animation, key, flow.plan, flow.prompt), { onBusy: (b) => this.busy.set(b) });
    this.destroyed.onDestroy(() => this.running?.unsubscribe());
  }

  /** Hear again: with a server that times the words the person is asked first (and chooses the voice); with another the words are heard as they always were. */
  protected transcribe(): void {
    if (this.transcribing()) return;
    if (this.timing()) this.asking.set(true);
    else this.hear({});
  }

  protected hear(choice: { readonly separate?: Separate }): void {
    this.asking.set(false);
    const id = this.summary()?.pieceId;
    if (!id || this.transcribing()) return;
    this.transcribing.set(true);
    this.transcribeError.set('');
    transcribePiece(this.animation, id, choice.separate)
      .pipe(takeUntilDestroyed(this.destroyed))
      .subscribe({
        next: (summary) => {
          this.transcribing.set(false);
          this.store.setResult('map', { ...summary });
        },
        error: (e: unknown) => {
          this.transcribing.set(false);
          this.transcribeError.set(failureOf(e).reason);
        },
      });
  }

  protected setAuto(on: boolean): void {
    this.store.setAuto('map', on);
  }

  protected continue(): void {
    this.store.continue();
  }
}
