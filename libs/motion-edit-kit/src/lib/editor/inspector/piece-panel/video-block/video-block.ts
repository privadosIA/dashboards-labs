import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { DynamicFormComponent } from '@core/dynamic-forms';
import {
  AnimationFailure,
  SCRIM_DEFAULT,
  addTrackItemUnderPiece,
  contrastText,
  hidingParts,
  isLocked,
  itemFieldProblem,
  itemsTouching,
  partsOverVideo,
  removeTrackItem,
  setPart,
  setTrackItemFields,
  type Catalog,
  type Design,
  type ItemVerseNote,
  type ItemPatch,
  type PieceClip,
  type PreviewVideoItem,
  type Script,
  type VideoItem,
} from '@lab/animation-core';
import { pickSchema } from '@lab/forms-kit';
import { ANIMATION } from '@lab/music-motion';

import { LanguageService } from '../../../../core/language';
import { onScript, type EditRequest } from '../../edit';
import { Backgrounds } from './backgrounds/backgrounds';
import { ClipMaker } from './clip-maker/clip-maker';
import { verseTextsFor } from '../verse-notes/texts';
import { videoTextsFor } from './texts';
import en from './dynamic/video.en.json';
import es from './dynamic/video.es.json';
import enLocked from './dynamic/video-locked.en.json';
import esLocked from './dynamic/video-locked.es.json';

/** The shapes of frame the generation API takes, as numbers, to name the piece's own. */
const ASPECTS: readonly (readonly [string, number])[] = [['16:9', 16 / 9], ['9:16', 9 / 16], ['1:1', 1], ['4:3', 4 / 3], ['3:4', 3 / 4]];

/**
 * The video under one piece of the script, with the lyric drawn over it: the item of the video track that is selected (or the first one that plays under the piece) with its clip, the part of the
 * clip it plays, its speed, the scrim and the crossfade into it; the videos the piece keeps (upload, play, delete); a clip made for this piece with the generation API; and the server's own frame as
 * the reference of what the render draws. Only for a server that lists `video-track`; a piece that uses a part that would hide the video is told which, and offered the parts that leave it visible.
 * Each change is a request for the page, which owns the document.
 */
@Component({
  selector: 'app-video-block',
  imports: [Backgrounds, ClipMaker, DynamicFormComponent],
  templateUrl: './video-block.html',
  styleUrl: './video-block.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VideoBlock {
  readonly script = input.required<Script>();
  /** The index of the piece in the script. */
  readonly index = input.required<number>();
  readonly catalog = input.required<Catalog>();
  /** The song's design: its verse style decides whether karaoke is suggested. */
  readonly design = input.required<Design>();
  /** The piece on the server (its id) and the size of its frame. */
  readonly serverId = input.required<string>();
  readonly frame = input.required<{ readonly width: number; readonly height: number }>();
  /** Where the playhead is, in song seconds: the server's frame is asked there. */
  readonly playhead = input(0);
  readonly locked = input(false);
  /** The item of the track the lane has selected; the block edits it when it plays under this piece. */
  readonly selectedItem = input<string | null>(null);
  /** The song's length: where a clip put under a piece may go. */
  readonly song = input(0);
  /** The server's advice about the items that play under this piece (the clip leaves the accent hard to read). */
  readonly notes = input<readonly ItemVerseNote[]>([]);
  /** The track as the server's preview lists it: how often an item repeats its part. */
  readonly preview = input<readonly PreviewVideoItem[]>([]);
  readonly edit = output<EditRequest>();
  /** The person chose another of the items that play under this piece. */
  readonly pickItem = output<string>();

  private readonly port = inject(ANIMATION);
  private readonly lang = inject(LanguageService).lang;
  protected readonly t = computed(() => videoTextsFor(this.lang));
  private readonly schema = computed(() => pickSchema('motion-edit-video', { en, es }, this.lang));
  private readonly lockedSchema = computed(() => pickSchema('motion-edit-video-locked', { en: enLocked, es: esLocked }, this.lang));
  protected readonly formSchema = computed(() => (this.own() ? this.lockedSchema() : this.schema()));

  protected readonly clips = signal<readonly PieceClip[]>([]);
  protected readonly loadProblem = signal('');
  /** The video the person chose while the piece's part hides it: it is put behind the piece once a part that leaves it visible is chosen. */
  protected readonly pending = signal('');
  protected readonly model = signal<Record<string, unknown>>({});
  protected readonly karaokeDone = signal(false);

  protected readonly piece = computed(() => this.script().pieces[this.index()]);
  /** The items of the track that play under this piece. */
  protected readonly touching = computed(() => itemsTouching(this.script(), this.index()));
  /** The item this block edits: the selected one when it plays under this piece, else the first that does. */
  protected readonly item = computed((): VideoItem | undefined => {
    const touching = this.touching();
    const chosen = this.selectedItem();
    return touching.find((it) => it.id === chosen) ?? touching[0];
  });
  /** The item is the video of a lyric video made over the person's own video, which the server locked: only its veil and a shorter end change. */
  protected readonly own = computed(() => isLocked(this.item()));
  protected readonly clip = computed(() => this.clips().find((c) => c.name === this.item()?.clip));
  /** What the server says of the clip of the item this block edits, in words: advice, never a refusal. */
  protected readonly advice = computed(() => {
    const note = this.notes().find((n) => n.item === this.item()?.id);
    if (!note) return '';
    const t = verseTextsFor(this.lang);
    return t.item(t.band[note.band], contrastText(note.contrast));
  });
  protected readonly seconds = computed(() => {
    const p = this.piece();
    return p ? Math.round((p.end - p.start) * 1000) / 1000 : 0;
  });
  /** The names of the parts of this piece that would hide a video. */
  protected readonly hides = computed(() => hidingParts(this.script(), this.index(), this.catalog()));
  protected readonly overParts = computed(() => partsOverVideo(this.catalog()).map((p) => p.name));
  /** The hiding part is the piece's main one, which a click can swap; an extra or a layer item is for the person to change. */
  protected readonly mainHides = computed(() => !!this.piece()?.part && this.hides().includes(this.piece()!.part!));
  /** How many times the item plays the part it uses over its length (above 1: the same movement repeats, since clips are not chained); 0 when the preview has not said. */
  protected readonly repeats = computed(() => {
    const it = this.item();
    const v = it ? this.preview().find((x) => x.id === it.id) : undefined;
    const part = v ? v.to - v.from : 0;
    return it && v && v.repeats && part > 0 ? ((it.end - it.start) * v.speed) / part : 0;
  });
  protected readonly repeatsText = computed(() => (Math.round(this.repeats() * 10) / 10).toString());
  protected readonly aspect = computed(() => {
    const { width, height } = this.frame();
    const ratio = width > 0 && height > 0 ? width / height : 16 / 9;
    return ASPECTS.reduce((best, a) => (Math.abs(a[1] - ratio) < Math.abs(best[1] - ratio) ? a : best))[0];
  });
  /** The style that draws the verse for this piece: its own design's, or the song's. */
  protected readonly verseStyle = computed(() => this.piece()?.design?.verse_style ?? this.design().verseStyle ?? 'plain');
  protected readonly suggestKaraoke = computed(() => !!this.item() && this.verseStyle() === 'plain' && !this.karaokeDone());
  protected readonly fieldProblem = computed(() => {
    const it = this.item();
    return it ? itemFieldProblem(it, this.clip()?.seconds) : '';
  });
  /** Why a clip could not be put under the piece (no room in the track), until the next change. */
  protected readonly noRoom = signal(false);

  // The server's frame, drawn as the render draws it, at the playhead.
  protected readonly frameUrl = signal('');
  protected readonly frameAt = signal(0);
  protected readonly framing = signal(false);
  protected readonly frameProblem = signal('');
  protected readonly canFrame = computed(() => !!this.port.pieceFrame && !!this.item());

  constructor() {
    effect(() => {
      const id = this.serverId();
      untracked(() => this.reload(id));
    });
    // The numbers of the form follow the script (an undo, another piece chosen): only when the script says something other than the form.
    effect(() => {
      const it = this.item();
      untracked(() => this.model.set(it ? { clip_start: it.clip_start ?? null, clip_end: it.clip_end ?? null, clip_speed: it.clip_speed ?? null, scrim: it.scrim ?? SCRIM_DEFAULT, transition_seconds: it.transition_seconds ?? null } : {}));
    });
  }

  /** Reads the list of videos the piece keeps. */
  protected reload(id = this.serverId()): void {
    const list = this.port.pieceBackgrounds?.(id);
    if (!list || !id) {
      this.clips.set([]);
      return;
    }
    list.subscribe({
      next: (clips) => {
        this.clips.set(clips);
        this.loadProblem.set('');
      },
      error: (e) => this.loadProblem.set(e instanceof AnimationFailure ? e.reason : String(e)),
    });
  }

  /** Puts the clip under the piece (in the item that plays there, or in a new one that spans the piece), or asks first for a part that leaves it visible. */
  protected useClip(name: string): void {
    if (!name) {
      this.pending.set('');
      return this.clear();
    }
    if (this.hides().length > 0) {
      this.pending.set(name);
      return;
    }
    this.pending.set('');
    this.put(name, false);
  }

  /** Writes the clip: into the item this block edits, or as a new item under the piece (the track may have no room for one). */
  private put(name: string, withPart: false | string): void {
    const i = this.index();
    const it = this.item();
    const catalog = this.catalog();
    const song = this.song();
    this.noRoom.set(false);
    if (!it && addTrackItemUnderPiece(this.script(), i, name, song) === null) {
      this.noRoom.set(true);
      return;
    }
    const part = (s: Script): Script => (withPart ? setPart(s, i, withPart, catalog) : s);
    this.edit.emit(
      onScript((s) => {
        const base = part(s);
        if (it) return setTrackItemFields(base, it.id, { clip: name });
        return addTrackItemUnderPiece(base, i, name, song)?.script ?? base;
      }, `video-clip-${this.piece()?.id}`),
    );
  }

  /** Swaps the main part for one that goes over a video and puts the pending clip under the piece. */
  protected useOver(part: string): void {
    const name = this.pending();
    if (!part || !name) return;
    this.pending.set('');
    this.put(name, part);
  }

  /** Takes the item away from the track (the clip stays in the piece). */
  protected clear(): void {
    const it = this.item();
    if (it) this.edit.emit(onScript((s) => removeTrackItem(s, it.id)));
  }

  /** The numbers changed in the form: only the ones that differ from the item go in the script, and an empty one takes its field out. */
  protected changed(value: Record<string, unknown>): void {
    const it = this.item();
    if (!it) return;
    const num = (key: string): number | undefined => {
      const v = value[key];
      return typeof v === 'number' && Number.isFinite(v) ? v : undefined;
    };
    const patch: Record<string, number | undefined> = {};
    for (const key of this.own() ? [] : (['clip_start', 'clip_end', 'clip_speed', 'transition_seconds'] as const)) {
      if ((num(key) ?? null) !== (it[key] ?? null)) patch[key] = num(key);
    }
    const scrim = num('scrim');
    if (scrim !== undefined && scrim !== (it.scrim ?? SCRIM_DEFAULT)) patch['scrim'] = scrim;
    if (Object.keys(patch).length === 0) return;
    this.edit.emit(onScript((s) => setTrackItemFields(s, it.id, patch as ItemPatch), `video-values-${it.id}`));
  }

  /** Sets the song's verse style to karaoke: the lyric is marked word by word as it is sung. */
  protected useKaraoke(): void {
    this.karaokeDone.set(true);
    this.edit.emit({ fn: (d) => ({ ...d, design: { ...d.design, verseStyle: 'karaoke' } }) });
  }

  /** Asks the server for its frame at the playhead. */
  protected showFrame(): void {
    const frame = this.port.pieceFrame;
    if (!frame) return;
    const t = Math.max(0, this.playhead());
    this.framing.set(true);
    this.frameProblem.set('');
    frame.call(this.port, this.serverId(), t).subscribe({
      next: (blob) => {
        this.closeFrame();
        this.frameUrl.set(URL.createObjectURL(blob));
        this.frameAt.set(t);
        this.framing.set(false);
      },
      error: (e) => {
        this.framing.set(false);
        const text = this.t().frame;
        this.frameProblem.set(e instanceof AnimationFailure && e.kind === 'unavailable' ? text.unavailable : text.failed(e instanceof Error ? e.message : String(e)));
      },
    });
  }

  protected closeFrame(): void {
    const url = this.frameUrl();
    if (url) URL.revokeObjectURL(url);
    this.frameUrl.set('');
  }

  protected secondsText(value: number): string {
    return (Math.round(value * 100) / 100).toString();
  }

  /** A clip was made for this piece and kept: the list is read again and the piece plays it. */
  protected made(name: string): void {
    this.reload();
    this.useClip(name);
  }
}
