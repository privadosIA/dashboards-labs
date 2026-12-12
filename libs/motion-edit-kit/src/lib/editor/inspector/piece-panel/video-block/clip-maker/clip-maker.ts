import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { DynamicFormComponent, type DfFormSchema } from '@core/dynamic-forms';
import { AnimationFailure, clipSecondsFor, type ClipOption, type MakeClipStep } from '@lab/animation-core';
import { pickSchema } from '@lab/forms-kit';
import { ANIMATION } from '@lab/music-motion';
import type { Subscription } from 'rxjs';

import { LanguageService } from '../../../../../core/language';
import { videoTextsFor } from '../texts';
import en from './dynamic/clip.en.json';
import es from './dynamic/clip.es.json';

type Node = DfFormSchema['fields'][number];

/**
 * Makes a clip for one piece of the script: a prompt and a model that can make video on this machine, the length of the piece and the shape of its frame. It shows the generation's
 * progress, and when the video is made and kept in the piece it says its name. One request per piece, with the person's own prompt: nothing here writes a prompt or chains clips.
 */
@Component({
  selector: 'app-clip-maker',
  imports: [DynamicFormComponent],
  templateUrl: './clip-maker.html',
  styleUrl: './clip-maker.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClipMaker {
  /** The piece on the server (its id). */
  readonly pieceId = input.required<string>();
  /** The script piece the clip is for (`p1`): it names the clip and gives its length. */
  readonly scriptPiece = input.required<string>();
  /** The length of the script piece, in seconds. */
  readonly seconds = input.required<number>();
  /** The shape of the piece's frame, as the generation API names it (`16:9`). */
  readonly aspect = input('16:9');
  readonly locked = input(false);
  /** A clip was made and kept in the piece: its name. */
  readonly made = output<string>();

  private readonly port = inject(ANIMATION);
  private readonly destroyed = inject(DestroyRef);
  private readonly lang = inject(LanguageService).lang;
  protected readonly t = computed(() => videoTextsFor(this.lang).maker);
  private readonly base = computed(() => pickSchema('motion-edit-clip', { en, es }, this.lang));

  protected readonly options = signal<readonly ClipOption[]>([]);
  protected readonly loaded = signal(false);
  protected readonly value = signal<Record<string, unknown>>({ prompt: '', option: '', adult: false });
  protected readonly valid = signal(false);
  protected readonly step = signal<MakeClipStep | null>(null);
  protected readonly making = signal(false);
  protected readonly message = signal('');
  protected readonly problem = signal('');

  /** Only the models that can run now are offered. */
  protected readonly available = computed(() => this.options().filter((o) => o.available));
  protected readonly option = computed(() => this.available().find((o) => o.id === this.value()['option']) ?? this.available().find((o) => o.isDefault) ?? this.available()[0]);
  /** The length asked for: the piece's, within what the model makes. */
  protected readonly asked = computed(() => {
    const o = this.option();
    return o ? clipSecondsFor(this.seconds(), o.minSeconds, o.maxSeconds) : this.seconds();
  });
  protected readonly askedText = computed(() => String(Math.round(this.asked() * 100) / 100));
  protected readonly longer = computed(() => !!this.option() && this.seconds() > this.option()!.maxSeconds + 0.001);
  protected readonly schema = computed<DfFormSchema>(() => {
    const options = this.available().map((o) => ({ value: o.id, label: o.name }));
    const fields = this.base().fields.map((f): Node => ((f as { key?: string }).key === 'option' ? ({ ...f, options, defaultValue: this.option()?.id } as Node) : f));
    return { ...this.base(), fields };
  });
  protected readonly progress = computed(() => {
    const s = this.step();
    if (!s) return '';
    const t = this.t();
    if (s.state === 'done') return t.done(s.clip.name);
    if (s.state === 'copying') return t.copying;
    return s.state === 'queued' ? t.queued : t.running(s.progress);
  });
  protected readonly canMake = computed(() => !this.locked() && !this.making() && this.valid() && !!this.option());

  private running?: Subscription;

  constructor() {
    effect(() => {
      const id = this.pieceId();
      untracked(() => this.load(id));
    });
    this.destroyed.onDestroy(() => this.running?.unsubscribe());
  }

  private load(id: string): void {
    this.loaded.set(false);
    const call = this.port.clipOptions?.();
    if (!call || !id) {
      this.options.set([]);
      this.loaded.set(true);
      return;
    }
    call.subscribe({
      next: (options) => {
        this.options.set(options);
        // The form starts on the model the server uses by default, or the first one that can run.
        const first = options.filter((o) => o.available);
        const chosen = (first.find((o) => o.isDefault) ?? first[0])?.id ?? '';
        this.value.update((v) => (first.some((o) => o.id === v['option']) ? v : { ...v, option: chosen }));
      },
      error: () => {
        this.options.set([]);
        this.loaded.set(true);
      },
      complete: () => this.loaded.set(true),
    });
  }

  protected make(): void {
    const option = this.option();
    const make = this.port.makePieceClip;
    if (!option || !make || !this.canMake()) return;
    const v = this.value();
    this.problem.set('');
    this.message.set('');
    this.step.set(null);
    this.making.set(true);
    this.running?.unsubscribe();
    this.running = make
      .call(this.port, this.pieceId(), { piece: this.scriptPiece(), prompt: String(v['prompt'] ?? '').trim(), option: option.id, seconds: this.asked(), aspectRatio: this.aspect(), ...(v['adult'] === true ? { adult: true } : {}) })
      .subscribe({
        next: (s) => {
          this.step.set(s);
          if (s.state === 'done') {
            this.message.set(this.t().done(s.clip.name));
            this.made.emit(s.clip.name);
          }
        },
        error: (e) => {
          this.making.set(false);
          this.step.set(null);
          const t = this.t();
          this.problem.set(e instanceof AnimationFailure && e.code === 'content_not_allowed' ? t.adultNotKept : t.failed(e instanceof Error ? e.message : String(e)));
        },
        complete: () => this.making.set(false),
      });
  }

  /** Stops watching the generation (the server keeps making it; its video can be copied later from the generation). */
  protected stop(): void {
    this.running?.unsubscribe();
    this.making.set(false);
    this.step.set(null);
  }
}
