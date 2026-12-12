import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { isLocked, trackOf, type PreviewVideoItem, type Script, type VideoItem } from '@lab/animation-core';

import { MOTION_EDITOR_LANG } from '../../provide-motion-editor';
import { motionEditorTexts } from '../../texts';
import { LANE_HEIGHT } from '../constants';
import type { TimeScale } from '../scale';
import type { TimelineEdit } from '../timeline';
import { dragVideoItem, itemAtTime, joinCandidate, type VideoDragKind } from './video-drag';

/** Pixels the pointer must travel before a press becomes a drag, so that a click is still a click. */
const DRAG_PX = 4;
/** Seconds a key press moves a block: Shift for the end, Alt for fine. */
const KEY_STEP = 0.1;
const KEY_FINE = 0.01;

/** What the lane knows of a clip the piece keeps. */
export interface LaneClip {
  readonly seconds: number;
  readonly width: number;
  readonly height: number;
}

/** A block as the lane draws it. */
interface Block {
  readonly item: VideoItem;
  readonly x: number;
  readonly w: number;
  readonly strip: Strip | null;
  readonly repeats: boolean;
  readonly fade: number;
  readonly outside: boolean;
  /** The server locked the item: it stays where it starts and its end only comes in. */
  readonly locked: boolean;
  readonly refused: string;
  readonly join: boolean;
  /** The server's advice about this item, in words (never a refusal), or ''. */
  readonly note: string;
}

/** The strip of a clip as one `<image>` placed inside its block. */
interface Strip {
  readonly href: string;
  readonly x: number;
  readonly width: number;
}

interface Gesture {
  readonly id: string;
  readonly kind: VideoDragKind;
  readonly origin: Script;
  readonly x0: number;
  moving: boolean;
}

/**
 * The lane of the video track under the pieces: each item is a block on the song's time axis with the strip of its clip, a gap is empty. Drag a block to move it, an edge to change when it
 * starts or ends (with Shift, the part of the file it plays), cut at the playhead, join with the next, remove. It never owns the script: it asks its host for each change, like the other lanes.
 */
@Component({
  selector: 'lab-video-lane',
  templateUrl: './video-lane.html',
  styleUrl: './video-lane.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VideoLane {
  readonly script = input.required<Script>();
  /** The song's length, in seconds. */
  readonly duration = input.required<number>();
  readonly scale = input.required<TimeScale>();
  /** The width of the lanes, in pixels. */
  readonly width = input.required<number>();
  readonly playhead = input(0);
  /** The seconds in view: the strip of a block out of it is not asked for. */
  readonly visible = input<{ readonly from: number; readonly to: number } | null>(null);
  readonly selected = input<string | null>(null);
  readonly locked = input(false);
  /** The clips the piece keeps, by name; a clip that is not here is drawn plain. */
  readonly clips = input<ReadonlyMap<string, LaneClip>>(new Map());
  /** The address of the strip of a clip (`count` pictures `height` pixels high), with the ticket, or null when this host cannot draw one. */
  readonly thumbUrl = input<((clip: string, count: number, height: number) => string | null) | null>(null);
  /** The track as the server's preview lists it: the repeats and the file's mapped time. */
  readonly preview = input<readonly PreviewVideoItem[]>([]);
  /** Why the server or the editor refused an item, by id. */
  readonly problems = input<Readonly<Record<string, string>>>({});
  /** The ids of the items that fall outside the song. */
  readonly outside = input<readonly string[]>([]);
  /** The server's advice about an item (the clip leaves the accent hard to read), by id, in words: a mark in the colour of advice, never of an error. */
  readonly notes = input<Readonly<Record<string, string>>>({});
  /** Where a drag puts a time: on the beat or a cut when the magnet is on and Alt is not held. */
  readonly snap = input<(t: number, alt: boolean) => number>((t) => t);

  readonly edit = output<TimelineEdit>();
  readonly pick = output<string | null>();
  readonly cut = output<{ readonly item: string; readonly at: number }>();
  readonly join = output<{ readonly first: string; readonly second: string }>();
  readonly remove = output<string>();
  /** A press on a gap: the host offers the clips the piece keeps for it. */
  readonly pickGap = output<{ readonly start: number; readonly end: number }>();

  protected readonly t = motionEditorTexts(inject(MOTION_EDITOR_LANG));
  protected readonly height = LANE_HEIGHT.video;
  /** The clips whose strip the server could not draw. */
  protected readonly failed = signal<ReadonlySet<string>>(new Set());
  private gesture: Gesture | null = null;

  protected readonly blocks = computed((): readonly Block[] => {
    const scale = this.scale();
    const view = this.visible();
    const clips = this.clips();
    const make = this.thumbUrl();
    const problems = this.problems();
    const outside = new Set(this.outside());
    const notes = this.notes();
    const preview = new Map(this.preview().map((v) => [v.id, v]));
    return trackOf(this.script()).map((item): Block => {
      const x = scale.xOf(item.start);
      const w = Math.max(1, scale.widthOf(item.end - item.start));
      const clip = clips.get(item.clip);
      const shown = !view || (item.end >= view.from && item.start <= view.to);
      const strip = clip && make && shown && !this.failed().has(item.clip) ? this.stripOf(item, clip, w, make, preview.get(item.id)) : null;
      return { item, x, w, strip, repeats: preview.get(item.id)?.repeats === true, fade: item.transition_seconds ?? 0, outside: outside.has(item.id), locked: isLocked(item), refused: problems[item.id] ?? '', join: joinCandidate(this.script(), item.id) !== null, note: notes[item.id] ?? '' };
    });
  });

  /** The gaps the track leaves in the song, to offer a clip for them. */
  protected readonly gaps = computed(() => {
    const out: { start: number; end: number }[] = [];
    let at = 0;
    for (const it of [...trackOf(this.script())].sort((a, b) => a.start - b.start)) {
      if (it.start - at > 0.05) out.push({ start: at, end: it.start });
      at = Math.max(at, it.end);
    }
    if (this.duration() - at > 0.05) out.push({ start: at, end: this.duration() });
    return out.map((g) => ({ ...g, x: this.scale().xOf(g.start), w: Math.max(1, this.scale().widthOf(g.end - g.start)) }));
  });

  /** The strip of the whole file, stretched so that the part the item plays fills the block; the count of pictures follows the width and is rounded so that near zooms share one picture. */
  private stripOf(item: VideoItem, clip: LaneClip, blockWidth: number, make: (clip: string, count: number, height: number) => string | null, previewItem: PreviewVideoItem | undefined): Strip | null {
    const from = previewItem?.from ?? item.clip_start ?? 0;
    const to = previewItem?.to ?? (item.clip_end !== undefined && item.clip_end < clip.seconds ? item.clip_end : clip.seconds);
    const part = to - from;
    if (!(clip.seconds > 0) || !(part > 0)) return null;
    const imageWidth = (blockWidth * clip.seconds) / part;
    const frame = (this.height * clip.width) / Math.max(1, clip.height);
    const count = Math.min(60, Math.max(2, Math.round(imageWidth / Math.max(8, frame) / 4) * 4 || 2));
    const href = make(item.clip, count, this.height);
    return href ? { href, x: -(from / clip.seconds) * imageWidth, width: imageWidth } : null;
  }

  /** The little wedge at the start of a block that crossfades from the one before. */
  protected fadePath(b: Block): string {
    const reach = Math.min(b.w / 2, b.fade * 10 + 6);
    return `M1,${this.height - 3} L${reach},3 V${this.height - 3} Z`;
  }

  protected seconds(t: number): string {
    return `${t.toFixed(1)} s`;
  }

  protected label(b: Block): string {
    const text = this.t.video.block(b.item.id, b.item.clip, this.seconds(b.item.start), this.seconds(b.item.end));
    return b.locked ? `${text}. ${this.t.video.locked}` : text;
  }

  protected stripFailed(clip: string): void {
    this.failed.update((set) => new Set([...set, clip]));
  }

  // --- the pointer -----------------------------------------------------------------------------------------------------------------------------

  protected down(event: PointerEvent, id: string, kind: VideoDragKind): void {
    if (event.button !== 0) return;
    event.stopPropagation();
    if ((event.target as Element).closest('.close, .cut')) return;
    // a locked item is only picked, or has its end taken in: it never moves and its start and its clip stay
    const lockedItem = isLocked(trackOf(this.script()).find((it) => it.id === id));
    if (this.locked() || (lockedItem && kind !== 'end')) {
      this.pick.emit(id);
      return;
    }
    try {
      (event.currentTarget as Element).setPointerCapture?.(event.pointerId);
    } catch {
      // a pointer that cannot be captured still drags while it stays over the lane
    }
    const shiftEdge = !lockedItem && event.shiftKey && (kind === 'start' || kind === 'end');
    this.gesture = { id, kind: shiftEdge ? (kind === 'start' ? 'clip-start' : 'clip-end') : kind, origin: this.script(), x0: event.clientX, moving: false };
  }

  protected move(event: PointerEvent): void {
    const g = this.gesture;
    if (!g) return;
    if (!g.moving && Math.abs(event.clientX - g.x0) < DRAG_PX) return;
    if (!g.moving) {
      g.moving = true;
      this.edit.emit({ phase: 'begin' });
    }
    const delta = this.scale().tOf(event.clientX - g.x0);
    const clip = this.dragClip(g);
    const moved = dragVideoItem(g.origin, g.id, g.kind, delta, this.duration(), (t) => this.snap()(t, event.altKey), clip);
    this.edit.emit({ phase: 'update', change: () => moved });
  }

  protected up(): void {
    const g = this.gesture;
    this.gesture = null;
    if (!g) return;
    if (g.moving) this.edit.emit({ phase: 'end' });
    else this.pick.emit(g.id);
  }

  private dragClip(g: Gesture): { fileSeconds: number; speed: number } | undefined {
    const item = trackOf(g.origin).find((it) => it.id === g.id);
    if (!item) return undefined;
    const file = this.clips().get(item.clip)?.seconds ?? 0;
    const speed = this.preview().find((v) => v.id === g.id)?.speed ?? item.clip_speed ?? 1;
    return file > 0 ? { fileSeconds: file, speed } : undefined;
  }

  // --- the keys and the buttons ---------------------------------------------------------------------------------------------------------------

  protected key(event: KeyboardEvent, id: string): void {
    if (this.locked()) return;
    const lockedItem = isLocked(trackOf(this.script()).find((it) => it.id === id));
    if (lockedItem && !(event.shiftKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) && event.key !== 'Enter' && event.key !== ' ') {
      // the arrows with Shift take the end in; nothing else is done to a locked item
      if (event.key.startsWith('Arrow')) event.preventDefault();
      return;
    }
    const step = event.altKey ? KEY_FINE : event.ctrlKey ? 1 : KEY_STEP;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      const delta = (event.key === 'ArrowLeft' ? -1 : 1) * step;
      const origin = this.script();
      const moved = dragVideoItem(origin, id, event.shiftKey ? 'end' : 'move', delta, this.duration());
      if (moved !== origin) this.edit.emit({ phase: 'apply', change: (s) => dragVideoItem(s, id, event.shiftKey ? 'end' : 'move', delta, this.duration()) });
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      this.remove.emit(id);
    } else if (event.key === 'c' || event.key === 'C') {
      event.preventDefault();
      this.cutAtPlayhead(id);
    } else if (event.key === 'j' || event.key === 'J') {
      event.preventDefault();
      this.joinNext(id);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.pick.emit(id);
    }
  }

  protected canCut(id: string): boolean {
    return itemAtTime(this.script(), this.playhead()) === id;
  }

  protected cutAtPlayhead(id: string): void {
    if (this.canCut(id)) this.cut.emit({ item: id, at: this.playhead() });
  }

  protected joinNext(id: string): void {
    const second = joinCandidate(this.script(), id);
    if (second) this.join.emit({ first: id, second });
  }

  protected removeItem(event: Event, id: string): void {
    event.stopPropagation();
    this.remove.emit(id);
  }

  protected gapPress(event: Event, gap: { start: number; end: number }): void {
    event.stopPropagation();
    if (!this.locked()) this.pickGap.emit({ start: gap.start, end: gap.end });
  }
}
