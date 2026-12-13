import { ChangeDetectionStrategy, Component, ElementRef, Injector, afterNextRender, computed, effect, inject, input, output, signal } from '@angular/core';
import { ConfirmDelete, type ConfirmRequest } from '@lab/confirm-ui';
import { addLine, availableLines, isScenePiece, lineEnd, lineStart, lineText, relinkLine, relinkTarget, removeLine, setLineKeyword, setLineText, setLineTimes, wordsOfText, type ScriptPiece, type SongMap } from '@lab/animation-core';

import { LanguageService } from '../../../core/language';
import { removeRequest } from '../../../core/confirm-request';
import { textsFor } from '../../../core/texts';
import { onScript, type EditRequest } from '../edit';

interface LineRow {
  readonly n: number;
  readonly text: string;
  readonly start: number;
  readonly end: number;
  readonly keyword: string;
  /** The line of the song this text of its own could go back to. */
  readonly relink: boolean;
  readonly words: readonly string[];
}

/** The lyrics a piece shows: each line's text, when it is on screen and its keyword; add a line of the song or a text of your own, or remove one. */
@Component({
  selector: 'app-lines-editor',
  imports: [ConfirmDelete],
  templateUrl: './lines-editor.html',
  styleUrl: './lines-editor.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LinesEditor {
  readonly piece = input.required<ScriptPiece>();
  /** Where the piece is in the script. */
  readonly index = input.required<number>();
  readonly script = input.required<{ readonly version: 1; readonly pieces: readonly ScriptPiece[] }>();
  readonly songMap = input.required<Pick<SongMap, 'words'>>();
  readonly locked = input(false);
  /** The text chosen on the timeline: its row is marked, brought into view and its field takes the focus. */
  readonly chosen = input<number | undefined>(undefined);
  readonly edit = output<EditRequest>();
  /** The person chose another piece for a text: the page moves it and chooses it there. */
  readonly moveTo = output<{ readonly piece: string; readonly line: number; readonly to: string }>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  constructor() {
    effect(() => {
      const n = this.chosen();
      this.piece();
      if (n === undefined) return;
      afterNextRender(
        () => {
          const row = this.host.nativeElement.querySelectorAll<HTMLElement>('li.line')[n];
          row?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
          row?.querySelector<HTMLInputElement>('input.text')?.focus({ preventScroll: true });
        },
        { injector: this.injector },
      );
    });
  }

  protected readonly t = textsFor(inject(LanguageService).lang).editing;
  protected readonly rows = computed<readonly LineRow[]>(() =>
    (this.piece().lines ?? []).map((l, n) => {
      const text = lineText(l, this.songMap());
      return { n, text, start: lineStart(l, this.songMap()) ?? this.piece().start, end: lineEnd(l, this.songMap()) ?? this.piece().end, keyword: l.keyword ?? '', relink: relinkTarget(this.script(), this.index(), n, this.songMap()) !== null, words: [...new Set(wordsOfText(text))] };
    }),
  );
  protected readonly available = computed(() => availableLines(this.script(), this.index(), this.songMap()));
  protected readonly freeOpen = signal(false);
  /** The pieces a text can be moved to: the ones that draw a part (a 3D piece takes no text). */
  protected readonly pieces = computed(() => this.script().pieces.filter((p) => !isScenePiece(p)).map((p) => ({ id: p.id, label: `${p.id} · ${p.part ?? ''} · ${p.start.toFixed(1)}–${p.end.toFixed(1)} s` })));

  protected move(n: number, to: string): void {
    if (to && to !== this.piece().id) this.moveTo.emit({ piece: this.piece().id, line: n, to });
  }

  protected setText(n: number, value: string): void {
    if (value.trim()) this.edit.emit(onScript((s) => setLineText(s, this.index(), n, value, this.songMap()), `line-text-${this.piece().id}-${n}`));
  }

  protected setTimes(n: number, start: string, end: string): void {
    this.edit.emit(onScript((s) => setLineTimes(s, this.index(), n, Number(start), Number(end), this.songMap()), `line-times-${this.piece().id}-${n}`));
  }

  protected setKeyword(n: number, value: string): void {
    this.edit.emit(onScript((s) => setLineKeyword(s, this.index(), n, value, this.songMap())));
  }

  protected relink(n: number): void {
    this.edit.emit(onScript((s) => relinkLine(s, this.index(), n, this.songMap())));
  }

  protected remove(n: number): void {
    this.edit.emit(onScript((s) => removeLine(s, this.index(), n, this.songMap())));
  }

  protected addFromSong(value: string): void {
    if (value === '') return;
    this.edit.emit(onScript((s) => addLine(s, this.index(), { line: Number(value) }, this.songMap())));
  }

  protected addFree(text: string): void {
    const p = this.piece();
    if (!text.trim()) return;
    const start = Math.round(p.start * 100) / 100;
    const end = Math.round(Math.min(p.end, p.start + Math.max(1, Math.min(4, (p.end - p.start) / 2))) * 100) / 100;
    this.edit.emit(onScript((s) => addLine(s, this.index(), { text: text.trim(), start, end }, this.songMap())));
    this.freeOpen.set(false);
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement | HTMLSelectElement).value;
  }

  private readonly confirmTexts = textsFor(inject(LanguageService).lang).confirm;

  /** What the shared confirmation asks before a text of the piece is removed: the editor has its Undo for it. */
  protected removeAsk(): ConfirmRequest {
    return removeRequest(this.confirmTexts, 'line', { undo: true });
  }
}
