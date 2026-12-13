import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { ConfirmDelete, type ConfirmRequest } from '@lab/confirm-ui';
import { AutoAnimateDirective } from '@lab/motion-ui';
import { LabWindow } from '@lab/window-ui';

import { formatSeconds } from '../../../core/format';
import { LanguageService } from '../../../core/language';
import { textsFor } from '../../../core/texts';
import type { ChopLine, ChopPiece } from '../../../port/model';
import { lineWhatOf, type LineStep } from '../../line-history';
import { VideoclipStore } from '../../videoclip.store';
import { ChopHistory } from '../chop-history/chop-history';
import { AddLine } from './add-line/add-line';
import { LineEditor } from './line-editor/line-editor';
import { PiecePlayer } from './piece-player/piece-player';

const round = (n: number): number => Math.round(n * 100) / 100;

/**
 * The window to adjust one piece of a chop: its lines with what the server heard of each, which the person can correct, delete and add to (`lab-line-editor`, `lab-add-line`),
 * and the four things the server lets the person do with the cuts (move the start of the piece, split it, join it with the next one, delete the cut that starts it). The server decides
 * what is possible: the window only stops what cannot be sent (a time outside the piece, an empty text), shows the server's own words when it refuses and stays open.
 */
@Component({
  selector: 'lab-adjust-piece',
  imports: [AutoAnimateDirective, AddLine, ChopHistory, ConfirmDelete, LabWindow, LineEditor, PiecePlayer],
  templateUrl: './adjust-piece.html',
  styleUrl: './adjust-piece.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdjustPiece {
  /** The number of the piece to adjust, or null while the window is closed. */
  readonly n = input.required<number | null>();
  readonly closed = output<void>();
  /** The window goes to another piece: the one a deleted cut left the piece joined to. */
  readonly moved = output<number>();

  protected readonly store = inject(VideoclipStore);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly t = textsFor(inject(LanguageService).lang).chop.adjust;
  protected readonly format = formatSeconds;
  /** What the page says after the person stopped waiting for a job started from this window. */
  protected readonly stoppedText = textsFor(inject(LanguageService).lang).busy.stopped;
  /** The window it is drawn in: its busy scope takes the jobs the window starts. */
  private readonly window = viewChild(LabWindow);

  private readonly chop = this.store.chop;
  protected readonly pieces = computed(() => this.chop()?.pieces ?? []);
  protected readonly piece = computed<ChopPiece | null>(() => this.pieces().find((p) => p.n === this.n()) ?? null);
  protected readonly before = computed(() => (this.piece() ? (this.pieces().find((p) => p.n === this.piece()!.n - 1) ?? null) : null));
  protected readonly next = computed(() => (this.piece() ? (this.pieces().find((p) => p.n === this.piece()!.n + 1) ?? null) : null));
  protected readonly frame = computed(() => 1 / (this.chop()?.fps ?? 25));
  protected readonly working = computed(() => this.store.busy() === 'chop-edit');
  /** Some line of this piece was corrected or added by hand: the window says its words are lit at an even pace. */
  protected readonly hasCorrected = computed(() => this.piece()?.lines.some((l) => l.edited) === true);

  /** The sound of the piece, built by the port; another piece (or the same one after an edit) is another sound. */
  protected readonly audio = computed(() => {
    const p = this.piece();
    return p ? this.store.pieceAudio(p) : null;
  });
  private readonly player = viewChild(PiecePlayer);
  private wasOpen = false;
  /** The moment of the song the sound is at (null before it plays), for the lines to take their times from. */
  protected readonly now = computed(() => this.player()?.songTime() ?? null);
  /** The line being sung at the moment the sound is at: the last one whose time contains it, or -1 before it plays. */
  protected readonly lit = computed(() => {
    const now = this.player()?.songTime() ?? null;
    const p = this.piece();
    return now === null || !p ? -1 : p.lines.findIndex((l) => l.start <= now && now < l.end);
  });

  /** The window is open while a piece is chosen and it exists. */
  protected readonly isOpen = computed(() => this.n() !== null && this.piece() !== null);
  /** What the bar says of the piece: where it starts and ends. */
  protected readonly span = computed(() => {
    const p = this.piece();
    return p ? `${this.format(p.start)} – ${this.format(p.end)}` : '';
  });

  protected readonly moveAt = signal('');
  protected readonly splitAt = signal('');
  protected readonly noSnap = signal(false);

  /** What the piece's start can be: a frame after the start of the piece before and a frame before its own end. */
  protected readonly moveRange = computed(() => {
    const p = this.piece();
    const b = this.before();
    return p && b ? { from: round(b.start + this.frame()), to: round(p.end - this.frame()) } : null;
  });
  protected readonly splitRange = computed(() => {
    const p = this.piece();
    return p ? { from: round(p.start + this.frame()), to: round(p.end - this.frame()) } : null;
  });
  private readonly inside = (value: string, range: { from: number; to: number } | null): boolean => {
    const v = Number(value);
    return range !== null && value.trim() !== '' && Number.isFinite(v) && v >= range.from - 1e-9 && v <= range.to + 1e-9;
  };
  protected readonly canMove = computed(() => this.moveRange() !== null && this.inside(this.moveAt(), this.moveRange()) && !this.working());
  protected readonly canSplit = computed(() => this.inside(this.splitAt(), this.splitRange()) && !this.working());
  protected readonly canJoin = computed(() => this.next() !== null && !this.next()!.outro && !this.working());
  protected readonly canDelete = computed(() => this.before() !== null && !this.working());

  constructor() {
    // While the window is open its scope takes the jobs it starts (a hand edit, a line, an undo): they veil this window.
    effect(() => {
      const scope = this.window()?.busyScope() ?? null;
      untracked(() => this.store.windowScope.set(scope));
    });
    this.destroyRef.onDestroy(() => this.store.windowScope.set(null));
    effect(() => {
      const p = this.piece();
      if (!p) return;
      untracked(() => {
        this.moveAt.set(String(p.start));
        this.splitAt.set(String(round((p.start + p.end) / 2)));
      });
    });
    effect(() => {
      if (this.n() !== null) untracked(() => this.store.editFailure.set(null));
    });
    // What the last step said belongs to the window that made it: opening on a piece starts clean (a deleted cut moves the window to the piece before, which is not opening it).
    effect(() => {
      const open = this.n() !== null;
      if (open && !this.wasOpen) untracked(() => this.store.lastStep.set(null));
      this.wasOpen = open;
    });
  }

  /** The window was closed (Esc, the button, the dark area): the step gives the focus back to what opened it. */
  protected onClose(): void {
    this.closed.emit();
  }

  /** What the last change of the lines did and what taking it back would do, as the label of its button. */
  protected lineWhat(step: LineStep): string {
    return lineWhatOf(step, this.t.lineEdit);
  }

  /** The change of the lines of THIS piece that Undo takes back and the one Redo does again: another piece's changes are taken back from that piece. */
  protected readonly lineUndo = computed(() => (this.n() === null ? null : this.store.lineUndoOf(this.n()!)));
  protected readonly lineRedo = computed(() => (this.n() === null ? null : this.store.lineRedoOf(this.n()!)));

  /** Ctrl or Cmd + Z takes back the last change of the lines and with Shift does it again (not inside a field, which has its own). */
  protected shortcut(event: KeyboardEvent): void {
    if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'z') return;
    if ((event.target as HTMLElement).closest('input, textarea, select')) return;
    event.preventDefault();
    const n = this.n();
    if (n === null) return;
    if (event.shiftKey) this.store.redoLines(n);
    else this.store.undoLines(n);
  }

  /** What the shared confirmation asks before the cut that starts a piece is deleted: the piece joins the one before, and Undo brings the cut back. */
  protected deleteCutRequest(n: number): ConfirmRequest {
    return { question: this.t.deleteCutQuestion(n), confirmLabel: this.t.deleteCut, lost: [this.t.deleteCutLost(n)], undo: true };
  }

  /** Takes the sound to a moment of the song without playing it. */
  protected seekTo(songSeconds: number): void {
    this.player()?.seekTo(songSeconds);
  }

  /** Plays only the stretch of a line's times, to hear whether they are right. */
  protected hearRange(range: { from: number; to: number }): void {
    this.player()?.playRange(range.from, range.to);
  }

  /** Plays the piece from the start of a line, to hear it against its written words. */
  protected playFrom(line: ChopLine): void {
    this.player()?.playFrom(line.start);
  }

  protected nudge(frames: number): void {
    const v = Number(this.moveAt());
    if (Number.isFinite(v)) this.moveAt.set(String(round(v + frames * this.frame())));
  }

  protected type(signalOf: 'move' | 'split', event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    (signalOf === 'move' ? this.moveAt : this.splitAt).set(value);
  }

  protected move(): void {
    const p = this.piece();
    if (p && this.canMove()) this.store.editChop({ op: 'move', piece: p.n, at: Number(this.moveAt()), ...(this.noSnap() ? { noSnap: true } : {}) });
  }

  protected split(): void {
    const p = this.piece();
    if (p && this.canSplit()) this.store.editChop({ op: 'split', piece: p.n, at: Number(this.splitAt()), ...(this.noSnap() ? { noSnap: true } : {}) });
  }

  protected join(): void {
    const p = this.piece();
    if (p && this.canJoin()) this.store.editChop({ op: 'join', piece: p.n });
  }

  /** Deleting the cut that starts a piece joins it with the one before: the window follows the piece it became part of. */
  protected deleteCut(): void {
    const p = this.piece();
    if (p && this.canDelete()) this.store.editChop({ op: 'delete_cut', piece: p.n }, () => this.moved.emit(p.n - 1));
  }
}
