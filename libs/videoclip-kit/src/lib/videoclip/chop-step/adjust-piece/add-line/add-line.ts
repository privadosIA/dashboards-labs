import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';

import { formatSeconds } from '../../../../core/format';
import { LanguageService } from '../../../../core/language';
import { textsFor } from '../../../../core/texts';
import { MAX_LINE_LETTERS } from '../../../../port/chop-lines';
import type { ChopPiece } from '../../../../port/model';
import { VideoclipStore } from '../../../videoclip.store';

const round = (n: number): number => Math.round(n * 100) / 100;

/**
 * *Add a line* of the window *Adjust this piece*: a line the lyrics do not have but the model sang. The text, the line it goes after (the first position too) and, optionally, its start and end in seconds of the
 * song, both or neither, inside the piece; with none the server uses the gap between the neighbours and says when there is no room, which the form turns into a request for the times.
 */
@Component({
  selector: 'lab-add-line',
  templateUrl: './add-line.html',
  styleUrl: './add-line.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddLine {
  readonly piece = input.required<ChopPiece>();

  protected readonly store = inject(VideoclipStore);
  protected readonly t = textsFor(inject(LanguageService).lang).chop.adjust;
  protected readonly format = formatSeconds;
  protected readonly text = signal('');
  /** The line it goes after, as the field gives it: `0` the first, `n` after the line n. Empty means after the last one. */
  protected readonly after = signal<string | null>(null);
  protected readonly from = signal('');
  protected readonly to = signal('');
  /** The last try had no times: a refusal then asks for them. */
  private readonly triedBare = signal(false);
  protected readonly working = computed(() => this.store.busy() !== null);

  protected readonly position = computed(() => {
    const n = this.piece().lines.length;
    const chosen = this.after();
    const at = chosen === null ? n : Number(chosen);
    return Number.isInteger(at) && at >= 0 && at <= n ? at : n;
  });
  protected readonly clean = computed(() => this.text().replace(/\s+/g, ' ').trim());
  private readonly both = computed(() => this.from().trim() !== '' && this.to().trim() !== '');
  private readonly none = computed(() => this.from().trim() === '' && this.to().trim() === '');
  protected readonly range = computed(() => ({ from: round(this.piece().start), to: round(this.piece().end) }));

  /** What stops it from being sent, in words; null when it can be sent. Nothing is said before the person has written anything. */
  protected readonly problem = computed<string | null>(() => {
    if (!this.clean()) return null;
    if ([...this.clean()].length > MAX_LINE_LETTERS) return this.t.lineEdit.tooLong([...this.clean()].length, MAX_LINE_LETTERS);
    if (!this.both() && !this.none()) return this.t.lineEdit.timesTogether;
    if (this.both()) {
      const [a, b] = [Number(this.from()), Number(this.to())];
      const r = this.range();
      if (!Number.isFinite(a) || !Number.isFinite(b) || a < r.from - 1e-9 || b > r.to + 1e-9 || b <= a) return this.t.lineEdit.timesOutside(this.format(r.from), this.format(r.to));
    }
    return null;
  });
  protected readonly canAdd = computed(() => this.clean() !== '' && this.problem() === null && !this.working());
  /** The server had no room for a line without times: the form says the times are needed. */
  protected readonly needTimes = computed(() => this.triedBare() && this.store.editFailure()?.status === 422);

  protected type(target: 'text' | 'from' | 'to', event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this[target].set(value);
    if (target !== 'text') this.triedBare.set(false);
  }

  protected add(event: Event): void {
    event.preventDefault();
    if (!this.canAdd()) return;
    const timed = this.both();
    this.triedBare.set(!timed);
    this.store.editLines(
      { op: 'add', piece: this.piece().n, after: this.position(), text: this.clean(), ...(timed ? { start: Number(this.from()), end: Number(this.to()) } : {}) },
      () => {
        this.text.set('');
        this.from.set('');
        this.to.set('');
        this.after.set(null);
        this.triedBare.set(false);
      },
    );
  }
}
