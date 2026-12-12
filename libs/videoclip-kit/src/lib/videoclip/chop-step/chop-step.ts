import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { DynamicFormComponent } from '@core/dynamic-forms';
import { pickSchema } from '@lab/forms-kit';
import { AutoAnimateDirective } from '@lab/motion-ui';

import { formatSeconds } from '../../core/format';
import { LanguageService } from '../../core/language';
import { textsFor } from '../../core/texts';
import type { ChopOptions, ChopTail, ChopWay } from '../../port/model';
import { VideoclipStore } from '../videoclip.store';
import en from './dynamic/chop-step.en.json';
import es from './dynamic/chop-step.es.json';

type FormModel = Record<string, unknown>;
const num = (v: unknown): number | undefined => (v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? undefined : Number(v));

/** What the form holds as the options of the chop: only what the chosen way takes, and the tail only when the song has a silent end. */
export function toChopOptions(m: FormModel, hasSilence: boolean, hasChop: boolean): ChopOptions {
  const way = (m['way'] as ChopWay | undefined) ?? 'auto';
  const options: ChopOptions = { way };
  if (way === 'auto') {
    const min = num(m['minSeconds']);
    const max = num(m['maxSeconds']);
    if (min !== undefined) options.minSeconds = min;
    if (max !== undefined) options.maxSeconds = max;
  }
  if (way === 'fixed') {
    const every = num(m['everySeconds']);
    if (every !== undefined) options.everySeconds = every;
  }
  const size = String(m['size'] ?? '').trim();
  if (size) options.size = size;
  const fps = num(m['fps']);
  if (fps !== undefined) options.fps = fps;
  if (m['audio'] === 'aac' || m['audio'] === 'pcm') options.audio = m['audio'];
  if (hasSilence && (m['tail'] === 'trim' || m['tail'] === 'outro')) options.tail = m['tail'] as ChopTail;
  if (hasChop && m['keepEdits'] === true) options.keepEdits = true;
  return options;
}

/** The first step: what to do with the song, and what was found when it was cut. */
@Component({
  selector: 'lab-chop-step',
  imports: [DynamicFormComponent, AutoAnimateDirective],
  templateUrl: './chop-step.html',
  styleUrl: './chop-step.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChopStep {
  protected readonly store = inject(VideoclipStore);
  private readonly lang = inject(LanguageService).lang;
  protected readonly t = textsFor(this.lang);
  protected readonly schema = pickSchema('chop-step', { en, es }, this.lang);
  protected readonly format = formatSeconds;

  protected readonly model = signal<FormModel>({});
  protected readonly valid = signal(true);
  protected readonly chop = this.store.chop;
  protected readonly running = computed(() => this.store.busy() === 'chop');
  /** The song has a silent end (the chop found one): only then is there something to choose. */
  protected readonly hasSilence = computed(() => this.chop()?.silence?.tailSeconds !== undefined);

  constructor() {
    // The hidden fields tell the form which choices are worth showing.
    effect(() => {
      const silent = this.hasSilence();
      const has = this.chop() !== null;
      this.model.update((m) => ({ ...m, hasSilence: silent, hasChop: has }));
    });
  }

  protected run(): void {
    if (!this.valid() || this.running()) return;
    this.store.chopSong(toChopOptions(this.model(), this.hasSilence(), this.chop() !== null));
  }

  /** The silent start, which is only reported. */
  protected readonly head = computed(() => this.chop()?.silence?.headSeconds);
  protected readonly tail = computed(() => this.chop()?.silence?.tailSeconds);
}
