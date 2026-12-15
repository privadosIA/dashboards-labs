import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, computed, effect, inject, signal, untracked } from '@angular/core';
import { DynamicFormComponent } from '@core/dynamic-forms';
import { pickSchema } from '@lab/forms-kit';
import { AutoAnimateDirective } from '@lab/motion-ui';

import { formatSeconds } from '../../core/format';
import { LanguageService } from '../../core/language';
import { textsFor } from '../../core/texts';
import type { ChopOptions, ChopTail, ChopWay } from '../../port/model';
import { AdjustPiece } from './adjust-piece/adjust-piece';
import { ChopHistory } from './chop-history/chop-history';
import { ChopReset } from './chop-reset/chop-reset';
import { HearWords } from './hear-words/hear-words';
import { lineWhatOf, type LineStep } from '../line-history';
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

/** The inverse of `toChopOptions`: what the form shows for the options of a chop. A field the options do not have keeps what the form has. */
export function toFormModel(options: ChopOptions, current: FormModel): FormModel {
  const next: FormModel = { ...current };
  if (options.way) next['way'] = options.way;
  if (options.minSeconds !== undefined) next['minSeconds'] = options.minSeconds;
  if (options.maxSeconds !== undefined) next['maxSeconds'] = options.maxSeconds;
  if (options.everySeconds !== undefined) next['everySeconds'] = options.everySeconds;
  if (options.size) next['size'] = options.size;
  if (options.fps !== undefined) next['fps'] = options.fps;
  if (options.audio) next['audio'] = options.audio;
  if (options.tail) next['tail'] = options.tail;
  return next;
}

/** The first step: what to do with the song, and what was found when it was cut. */
@Component({
  selector: 'lab-chop-step',
  imports: [DynamicFormComponent, AutoAnimateDirective, AdjustPiece, ChopHistory, ChopReset, HearWords],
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

  /** The piece whose window is open, or null. */
  protected readonly adjusting = signal<number | null>(null);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private wasEdited = false;
  private lastRead = 0;
  /** The form was filled from the chop on the server (the page read the song): a note says so until the person chops. */
  protected readonly filledFromChop = signal(false);

  constructor() {
    // Sent here to see a piece (the launch summary does): it is shown once, when the step is drawn.
    afterNextRender(() => {
      const piece = this.store.takeFocus();
      if (piece !== null) this.host.nativeElement.querySelector(`[data-piece="${piece}"]`)?.scrollIntoView?.({ block: 'center' });
    });
    // Once the cuts are by hand, a new chop would replace them: the choice to keep them is ticked for the person (who can untick it).
    effect(() => {
      const edited = this.chop()?.edited === true || this.chop()?.linesEdited === true;
      if (edited && !this.wasEdited) this.model.update((m) => ({ ...m, keepEdits: true }));
      // The cuts made by hand are gone (a reset): there is nothing to keep.
      if (!edited && this.wasEdited) this.model.update((m) => ({ ...m, keepEdits: false }));
      this.wasEdited = edited;
    });
    // The page read the song (it opened it or read it anew): the form shows the options of the chop that is on the server, not its defaults. What the person types afterwards is theirs.
    effect(() => {
      const read = this.store.optionsRead();
      if (read === this.lastRead) return;
      this.lastRead = read;
      const options = untracked(() => this.store.storedOptions());
      if (!options) return;
      untracked(() => {
        this.model.update((m) => toFormModel(options, m));
        this.filledFromChop.set(true);
      });
    });
    // The hidden fields tell the form which choices are worth showing.
    effect(() => {
      const silent = this.hasSilence();
      const has = this.chop() !== null;
      this.model.update((m) => ({ ...m, hasSilence: silent, hasChop: has }));
    });
  }

  /** What the chop is made with again after the words are heard again: the choices of the form. */
  protected readonly hearOptions = computed(() => toChopOptions(this.model(), this.hasSilence(), this.chop() !== null));

  /** The chop has cuts or lines the person put right by hand. */
  protected readonly handWork = computed(() => this.chop()?.edited === true || this.chop()?.linesEdited === true);
  /** A chop that would throw the hand work away is waiting for the person to say it is meant. */
  protected readonly confirming = signal(false);

  protected run(): void {
    if (!this.valid() || this.running()) return;
    // A new chop that does not keep what was corrected by hand throws it away for good: it is asked first, in the page.
    if (this.handWork() && this.model()['keepEdits'] !== true) {
      this.confirming.set(true);
      return;
    }
    this.chopNow();
  }

  protected keepAndChop(): void {
    this.model.update((m) => ({ ...m, keepEdits: true }));
    this.chopNow();
  }

  protected replaceAndChop(): void {
    this.chopNow();
  }

  protected cancelChop(): void {
    this.confirming.set(false);
  }

  private chopNow(): void {
    this.confirming.set(false);
    this.filledFromChop.set(false);
    this.store.chopSong(toChopOptions(this.model(), this.hasSilence(), this.chop() !== null));
  }

  /** The change of the lines of a piece that its Undo in the list takes back, to say in the button which one it is. */
  protected lineUndo(n: number): LineStep | null {
    return this.store.lineUndoOf(n);
  }

  protected lineWhat(step: LineStep): string {
    return lineWhatOf(step, this.t.chop.adjust.lineEdit);
  }

  protected undoLines(n: number): void {
    this.store.undoLines(n);
  }

  protected adjust(n: number): void {
    this.adjusting.set(n);
  }

  /** The window closed: the button that opened it gets the focus back. */
  protected closeAdjust(): void {
    const n = this.adjusting();
    this.adjusting.set(null);
    if (n !== null) queueMicrotask(() => this.host.nativeElement.querySelector<HTMLElement>(`[data-testid="chop-adjust"][data-n="${n}"]`)?.focus());
  }

  /** The silent start, which is only reported. */
  protected readonly head = computed(() => this.chop()?.silence?.headSeconds);
  protected readonly tail = computed(() => this.chop()?.silence?.tailSeconds);
}
