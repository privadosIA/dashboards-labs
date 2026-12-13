import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, input, signal, viewChild } from '@angular/core';

import { LanguageService } from '../../../core/language';
import { textsFor, type Texts } from '../../../core/texts';
import type { ChopOptions } from '../../../port/model';
import { VideoclipStore } from '../../videoclip.store';

type ResetTexts = Texts['chop']['reset'];
type Pending = 'undoAll' | 'automatic';

/**
 * The options a new chop would use, in words, for the confirmation of *Back to the automatic cuts*: what the chop on the server says it was made with wins and the form's value fills what the server does not keep.
 * The length of a chop cut every so many seconds is not kept by the server: when it was worked out from the pieces the sentence says so.
 */
export function optionsInWords(stored: ChopOptions | undefined, inferred: readonly string[], form: ChopOptions, t: ResetTexts): string {
  const o: ChopOptions = { ...form, ...(stored ?? {}) };
  const way = o.way ?? 'auto';
  const parts: string[] = [];
  if (way === 'auto') parts.push(o.minSeconds !== undefined && o.maxSeconds !== undefined ? t.way.auto(`${o.minSeconds} s`, `${o.maxSeconds} s`) : t.way.autoNoLimits);
  else if (way === 'fixed') {
    if (o.everySeconds === undefined) parts.push(t.way.fixedUnknown);
    else parts.push(`${t.way.fixed(`${o.everySeconds} s`)}${inferred.includes('everySeconds') ? ` (${t.worked})` : ''}`);
  } else parts.push(t.way[way]);
  if (o.size) parts.push(o.size);
  if (o.fps !== undefined) parts.push(t.frames(o.fps));
  parts.push(t.sound[o.audio ?? 'aac']);
  if (o.tail) parts.push(t.tail[o.tail]);
  return parts.join(', ');
}

/**
 * The two ways back from the cuts made by hand: *Undo all* (every step of the history of this visit, one after another) and *Back to the automatic cuts* (a new chop with the options of the chop on the server,
 * which works after the page was opened again). Each asks for confirmation in the page, not in a browser dialog, and says what it will do.
 */
@Component({
  selector: 'lab-chop-reset',
  templateUrl: './chop-reset.html',
  styleUrl: './chop-reset.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChopReset {
  /** The options of the form: what the new chop uses for what the chop on the server does not keep. */
  readonly formOptions = input.required<ChopOptions>();

  protected readonly store = inject(VideoclipStore);
  protected readonly t = textsFor(inject(LanguageService).lang).chop.reset;
  protected readonly pending = signal<Pending | null>(null);
  private readonly cancelButton = viewChild<ElementRef<HTMLButtonElement>>('noButton');

  protected readonly busy = computed(() => this.store.busy() !== null);
  protected readonly showUndoAll = computed(() => this.store.undoCount() >= 2);
  protected readonly showAutomatic = computed(() => this.store.chop()?.edited === true || this.store.chop()?.linesEdited === true);
  private readonly run = this.store.undoAllRun;
  protected readonly working = computed(() => {
    const r = this.run();
    return r !== null && r.undone < r.total && this.store.busy() === 'chop-edit' && this.store.editFailure() === null;
  });
  /** What *Undo all* did, said when it ends (and kept until the next step of the history). */
  protected readonly result = computed(() => {
    const r = this.run();
    if (!r || this.working()) return null;
    return r.undone === r.total ? this.t.undone(r.undone, r.total) : this.t.stopped(r.undone, r.total);
  });
  protected readonly question = computed(() => {
    const p = this.pending();
    if (p === 'undoAll') return this.t.undoAllConfirm(this.store.undoCount());
    if (p === 'automatic') {
      const chop = this.store.chop();
      const said = this.t.automaticConfirm(optionsInWords(chop?.options, chop?.inferred ?? [], this.formOptions(), this.t));
      return chop?.linesEdited ? `${said} ${this.t.linesLost}` : said;
    }
    return '';
  });

  constructor() {
    // The safe answer has the focus when the question appears.
    effect(() => {
      if (this.pending()) queueMicrotask(() => this.cancelButton()?.nativeElement.focus());
    });
    // What the question was about is gone (a step ran, the history ended): the question goes with it.
    effect(() => {
      if ((this.pending() === 'undoAll' && !this.showUndoAll()) || (this.pending() === 'automatic' && !this.showAutomatic())) this.pending.set(null);
    });
  }

  protected ask(what: Pending): void {
    if (!this.busy()) this.pending.set(what);
  }

  protected cancel(): void {
    this.pending.set(null);
  }

  protected confirm(): void {
    const what = this.pending();
    this.pending.set(null);
    if (what === 'undoAll') this.store.undoAll();
    else if (what === 'automatic') this.store.resetCuts(this.formOptions());
  }
}
