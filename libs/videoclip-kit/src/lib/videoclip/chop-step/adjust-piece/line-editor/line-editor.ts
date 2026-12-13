import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { ConfirmDelete, type ConfirmRequest } from '@lab/confirm-ui';

import { formatSeconds } from '../../../../core/format';
import { LanguageService } from '../../../../core/language';
import { textsFor } from '../../../../core/texts';
import { MAX_LINE_LETTERS } from '../../../../port/chop-lines';
import type { ChopLine, ChopPiece } from '../../../../port/model';
import { VideoclipStore } from '../../../videoclip.store';
import { LineTimeline } from '../line-timeline/line-timeline';

type Mode = 'view' | 'edit' | 'times';

/**
 * One line of the piece in the window *Adjust this piece*: the button that plays from it (as before), the verdict or *corrected by hand*, and what the person can do with the line: correct its text
 * (a field with Save and Cancel; Enter saves, Escape closes the field and not the window) or delete it (asked once more in the row, because a deleted line cannot be taken back). The server decides
 * what is possible; the page only stops what cannot be sent (an empty text, an unchanged one, one over 300 letters) and shows the server's words when it refuses (the window does, above the lines).
 */
@Component({
  selector: 'lab-line-editor',
  imports: [ConfirmDelete, LineTimeline],
  templateUrl: './line-editor.html',
  styleUrl: './line-editor.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LineEditor {
  readonly line = input.required<ChopLine>();
  /** The number of the piece and the position of the line in it, from 0. */
  readonly piece = input.required<number>();
  readonly index = input.required<number>();
  /** The sound of the piece can be played from the line. */
  readonly playable = input(false);
  /** The piece the line is in: the times of a line stay inside it, and the strip draws its other lines. */
  readonly span = input<ChopPiece | null>(null);
  /** The sound of the piece, to draw its shape in the strip of times. */
  readonly audioUrl = input<string | null>(null);
  /** The strip took the player to a moment of the song. */
  readonly seek = output<number>();
  /** Hear only the stretch between the two times of the form. */
  readonly preview = output<{ from: number; to: number }>();
  /** The moment of the song the piece's player is at, in seconds, or null while it has not played: the times of a line can be taken from it. */
  readonly now = input<number | null>(null);
  readonly play = output<void>();

  protected readonly store = inject(VideoclipStore);
  protected readonly t = textsFor(inject(LanguageService).lang).chop.adjust;
  protected readonly format = formatSeconds;
  protected readonly mode = signal<Mode>('view');
  protected readonly draft = signal('');
  protected readonly from = signal('');
  protected readonly to = signal('');
  protected readonly working = computed(() => this.store.busy() !== null);
  private readonly field = viewChild<ElementRef<HTMLInputElement>>('field');
  private readonly editButton = viewChild<ElementRef<HTMLButtonElement>>('editButton');

  protected readonly clean = computed(() => this.draft().replace(/\s+/g, ' ').trim());
  /** What stops the text from being sent, in words; null when it can be sent. */
  protected readonly problem = computed<string | null>(() => {
    const text = this.clean();
    if (!text) return this.t.lineEdit.empty;
    const letters = [...text].length;
    if (letters > MAX_LINE_LETTERS) return this.t.lineEdit.tooLong(letters, MAX_LINE_LETTERS);
    if (text === this.line().text) return this.t.lineEdit.unchanged;
    return null;
  });

  /** The moment the player is at, as the fields take it: seconds of the song with two decimals. */
  protected readonly nowSeconds = computed(() => (this.now() === null ? null : Math.round(this.now()! * 100) / 100));

  /** The two times of the form as numbers, for the strip: what is not a number yet is the line's own time. */
  protected readonly fromNumber = computed(() => (this.from().trim() !== '' && Number.isFinite(Number(this.from())) ? Number(this.from()) : this.line().start));
  protected readonly toNumber = computed(() => (this.to().trim() !== '' && Number.isFinite(Number(this.to())) ? Number(this.to()) : this.line().end));

  /** What stops the times from being sent, in words; null when they can be sent. */
  protected readonly timesProblem = computed<string | null>(() => {
    const [a, b] = [Number(this.from()), Number(this.to())];
    const span = this.span();
    if (this.from().trim() === '' || this.to().trim() === '' || !Number.isFinite(a) || !Number.isFinite(b) || b <= a || (span && (a < span.start - 1e-9 || b > span.end + 1e-9))) {
      return this.t.lineEdit.timesOutside(this.format(span?.start ?? 0), this.format(span?.end ?? 0));
    }
    const line = this.line();
    return Math.abs(a - line.start) < 0.005 && Math.abs(b - line.end) < 0.005 ? this.t.lineEdit.retimeUnchanged : null;
  });

  constructor() {
    // The field takes the focus when it appears, and the button that asked for the second press when the question does.
    effect(() => {
      const el = this.field();
      if (el) untracked(() => el.nativeElement.select());
    });
  }

  protected startEdit(): void {
    this.draft.set(this.line().text);
    this.mode.set('edit');
  }

  protected startTimes(): void {
    // A line can be sung across a cut, so its own times may reach outside the piece: the form starts with the part this piece holds.
    const span = this.span();
    this.from.set(String(span ? Math.max(this.line().start, span.start) : this.line().start));
    this.to.set(String(span ? Math.min(this.line().end, span.end) : this.line().end));
    this.mode.set('times');
  }

  protected setRange(range: { from: number; to: number }): void {
    this.from.set(String(range.from));
    this.to.set(String(range.to));
  }

  protected hear(): void {
    if (this.timesProblem() === null || this.timesProblem() === this.t.lineEdit.retimeUnchanged) this.preview.emit({ from: this.fromNumber(), to: this.toNumber() });
  }

  protected take(which: 'from' | 'to'): void {
    const now = this.nowSeconds();
    if (now !== null) (which === 'from' ? this.from : this.to).set(String(now));
  }

  protected saveTimes(event: Event): void {
    event.preventDefault();
    if (this.timesProblem() !== null || this.working()) return;
    this.store.retimeLine(this.piece(), this.index() + 1, this.line().text, Number(this.from()), Number(this.to()), () => this.mode.set('view'));
  }

  protected cancel(event?: Event): void {
    // Escape in a field closes the field, not the window.
    event?.preventDefault();
    event?.stopPropagation();
    this.mode.set('view');
    queueMicrotask(() => this.editButton()?.nativeElement.focus());
  }

  protected save(event: Event): void {
    event.preventDefault();
    if (this.problem() !== null || this.working()) return;
    this.store.editLines({ op: 'edit', piece: this.piece(), line: this.index() + 1, text: this.clean() }, () => this.mode.set('view'));
  }

  /** What the shared confirmation asks before the line is deleted: it names the line, says it leaves a gap and that Undo takes it back. */
  protected deleteRequest(): ConfirmRequest {
    return { thing: this.line().text, noun: this.t.lineEdit.deleteNoun, detail: this.t.lineEdit.gap, undo: true };
  }

  protected remove(): void {
    if (this.working()) return;
    this.store.editLines({ op: 'delete', piece: this.piece(), line: this.index() + 1 }, () => this.mode.set('view'));
  }
}
