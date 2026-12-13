import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, input, output, signal, untracked, viewChild } from '@angular/core';

import { LanguageService } from '../../../../core/language';
import { textsFor } from '../../../../core/texts';
import type { ChopPiece } from '../../../../port/model';

/** The least a line can last when its ends are dragged, in seconds. */
const MIN_LENGTH = 0.1;
/** How many bars the sound is drawn with. */
const BINS = 240;

const round = (n: number): number => Math.round(n * 100) / 100;

/**
 * The piece as a strip, to set where a line starts and ends by looking and dragging instead of typing seconds: the shape of the sound (when the browser can read it), the other lines as thin bars, the line being
 * set as a tinted stretch with an end to drag at each side, the moment the player is at, and what the stretch lasts, in words. A press on the strip takes the player there. The ends are sliders: the arrows move
 * them a little and Shift a lot. The strip writes nothing by itself: it says the stretch the person made (`rangeChange`) and the host decides.
 */
@Component({
  selector: 'lab-line-timeline',
  templateUrl: './line-timeline.html',
  styleUrl: './line-timeline.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LineTimeline {
  readonly piece = input.required<ChopPiece>();
  /** The position, from 0, of the line being set among the lines of the piece. */
  readonly index = input.required<number>();
  readonly from = input.required<number>();
  readonly to = input.required<number>();
  /** The moment of the song the player is at, or null before it plays. */
  readonly now = input<number | null>(null);
  /** The sound of the piece, to draw its shape; null draws the strip without it. */
  readonly audioUrl = input<string | null>(null);
  readonly rangeChange = output<{ from: number; to: number }>();
  readonly seek = output<number>();

  private readonly lang = inject(LanguageService).lang;
  protected readonly t = textsFor(this.lang).chop.adjust.lineEdit;
  private readonly strip = viewChild.required<ElementRef<HTMLElement>>('strip');
  private readonly peaks = signal<readonly number[]>([]);
  private loading = 0;

  protected readonly start = computed(() => this.piece().start);
  protected readonly length = computed(() => Math.max(0.01, this.piece().end - this.piece().start));
  private readonly clamp = (t: number): number => Math.min(Math.max(t, this.piece().start), this.piece().end);
  protected readonly pct = (t: number): number => ((this.clamp(t) - this.start()) / this.length()) * 100;

  protected readonly fromPct = computed(() => this.pct(this.from()));
  protected readonly toPct = computed(() => this.pct(this.to()));
  protected readonly nowPct = computed(() => (this.now() === null ? null : this.pct(this.now()!)));
  protected readonly others = computed(() =>
    this.piece()
      .lines.map((line, i) => ({ i, text: line.text, left: this.pct(line.start), width: Math.max(0.6, this.pct(line.end) - this.pct(line.start)) }))
      .filter((o) => o.i !== this.index()),
  );
  /** The shape of the sound as one path, mirrored around the middle of the strip; empty until the sound is read. */
  protected readonly wave = computed(() => {
    const p = this.peaks();
    if (!p.length) return '';
    const top = p.map((v, i) => `${i} ${50 - Math.max(1.5, v * 48)}`);
    const bottom = p.map((v, i) => `${i} ${50 + Math.max(1.5, v * 48)}`).reverse();
    return `M${top.join(' L')} L${bottom.join(' L')} Z`;
  });

  protected readonly seconds = (n: number): string => n.toLocaleString(this.lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  /** A moment of the song as the person reads it: minutes, seconds and tenths. */
  protected readonly clock = (t: number): string => {
    const whole = Math.max(0, t);
    const minutes = Math.floor(whole / 60);
    return `${minutes}:${this.seconds(whole - minutes * 60).padStart(4, '0')}`;
  };
  protected readonly summary = computed(() => this.t.timelineSummary(this.clock(this.from()), this.clock(this.to()), this.seconds(Math.max(0, this.to() - this.from()))));

  constructor() {
    effect(() => {
      const url = this.audioUrl();
      untracked(() => void this.readSound(url));
    });
  }

  /** Reads the sound and keeps its loudness in `BINS` bars. Anything that goes wrong (no decoder, a server that does not allow it) leaves the strip without the shape. */
  private async readSound(url: string | null): Promise<void> {
    const id = ++this.loading;
    this.peaks.set([]);
    if (!url || typeof OfflineAudioContext === 'undefined') return;
    try {
      const response = await fetch(url);
      if (!response.ok) return;
      const audio = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(await response.arrayBuffer());
      if (id !== this.loading) return;
      const data = audio.getChannelData(0);
      const step = Math.max(1, Math.floor(data.length / BINS));
      const bars: number[] = [];
      for (let b = 0; b < BINS; b++) {
        let peak = 0;
        for (let i = b * step; i < Math.min(data.length, (b + 1) * step); i += 8) peak = Math.max(peak, Math.abs(data[i]));
        bars.push(peak);
      }
      const loudest = Math.max(...bars, 0.001);
      this.peaks.set(bars.map((v) => v / loudest));
    } catch {
      // the strip is drawn without the shape of the sound
    }
  }

  private at(clientX: number): number {
    const r = this.strip().nativeElement.getBoundingClientRect();
    return this.clamp(this.start() + ((clientX - r.left) / Math.max(1, r.width)) * this.length());
  }

  private set(which: 'from' | 'to', value: number): void {
    const [from, to] = [this.from(), this.to()];
    if (which === 'from') this.rangeChange.emit({ from: round(Math.min(this.clamp(value), to - MIN_LENGTH)), to });
    else this.rangeChange.emit({ from, to: round(Math.max(this.clamp(value), from + MIN_LENGTH)) });
  }

  /** A press on the strip (not on an end) takes the player to that moment. */
  protected press(event: PointerEvent): void {
    if ((event.target as HTMLElement).closest('.handle')) return;
    this.seek.emit(round(this.at(event.clientX)));
  }

  protected drag(event: PointerEvent, which: 'from' | 'to'): void {
    if (event.button !== 0) return;
    event.preventDefault();
    const handle = event.currentTarget as HTMLElement;
    if (typeof handle.setPointerCapture === 'function') handle.setPointerCapture(event.pointerId);
    handle.focus();
    const move = (m: PointerEvent): void => this.set(which, this.at(m.clientX));
    const end = (): void => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', end);
      handle.removeEventListener('pointercancel', end);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  }

  protected key(event: KeyboardEvent, which: 'from' | 'to'): void {
    const step = event.shiftKey ? 0.5 : 0.05;
    const delta = event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? -step : event.key === 'ArrowRight' || event.key === 'ArrowUp' ? step : 0;
    if (!delta) return;
    event.preventDefault();
    this.set(which, (which === 'from' ? this.from() : this.to()) + delta);
  }
}
