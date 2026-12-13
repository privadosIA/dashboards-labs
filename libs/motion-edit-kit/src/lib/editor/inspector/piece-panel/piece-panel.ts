import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { ConfirmDelete, type ConfirmRequest } from '@lab/confirm-ui';
import { FEATURE_BLENDER_MOTION, hasVerseLegibilityFeature, hasVideoTrackFeature, itemNotesUnder, itemsTouching, moveVerseTo, pieceNotes, type VerseBand, type VerseNote, type PreviewVideoItem, isSceneEmpty, isScenePiece, setScene, addExtra, extraChoices, removeExtra, setExtraParams, setExtraPart, setMode, setParams, setPart, setPieceDesign, setStage, type Catalog, type Design, type Mode, type PieceReview, type ReviewScene, verdictOf, type PieceDesign, type Script, type ScriptPiece, type SongMap, type Stage } from '@lab/animation-core';
import { modeFor, motionEditorTexts, warningText, type Warning } from '@lab/motion-editor';
import { PartParams, type Part, type PartLevel } from '@lab/motion-parts';
import { BLENDER_AVAILABLE, BlenderScene } from '@lab/blender-scene-kit';
import { ANIMATION, PieceDesignForm, StageEditor } from '@lab/music-motion';

import { LanguageService } from '../../../core/language';
import { removeRequest } from '../../../core/confirm-request';
import { textsFor } from '../../../core/texts';
import { sceneTextsFor } from '../../scenes/texts';
import { hasSceneFeature, hasThemeFeature } from '../../scenes/features';
import { withPieceTransition } from '../theme/theme-edit';
import { onScript, type EditRequest } from '../edit';
import { AnimatePanel } from '../animate/animate-panel';
import { HitEditor } from '../hit-editor/hit-editor';
import { Collapsible } from '../../../shared/collapsible/collapsible';
import { LinesEditor } from '../lines-editor/lines-editor';
import { PartBandsView } from './part-bands/part-bands';
import { VerseNotes } from './verse-notes/verse-notes';
import { VideoBlock } from './video-block/video-block';
import { videoTextsFor } from './video-block/texts';

/**
 * Everything a script piece is made of, editable: its part and parameters, its mode, the lyrics it shows, its full-screen word, its extra
 * parts, its stage and its own design (with the typefaces). With `extra` set, only that extra part. Each change is a request for the page,
 * which owns the document.
 */
@Component({
  selector: 'app-piece-panel',
  imports: [ConfirmDelete, AnimatePanel, BlenderScene, Collapsible, HitEditor, LinesEditor, PartBandsView, PartParams, PieceDesignForm, StageEditor, VerseNotes, VideoBlock],
  templateUrl: './piece-panel.html',
  styleUrl: './piece-panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PiecePanel {
  readonly script = input.required<Script>();
  readonly songDesign = input.required<Design>();
  readonly songMap = input.required<SongMap>();
  readonly level = input.required<PartLevel>();
  readonly catalog = input.required<Catalog>();
  readonly pieceId = input.required<string>();
  /** The index in `with` of the extra part being edited, or `undefined` for the piece itself. */
  readonly extra = input<number | undefined>(undefined);
  readonly locked = input(false);
  /** The piece on the server (its id) and the size of its frame: what the video behind a piece is kept and asked for with. */
  readonly serverId = input('');
  /** The piece is for adults: its title says so. */
  readonly adult = input(false);
  readonly frame = input<{ readonly width: number; readonly height: number }>({ width: 1280, height: 720 });
  /** The text of the piece chosen on the timeline: the list of texts opens and marks it. */
  readonly line = input<number | undefined>(undefined);
  /** The list of texts is open (a text chosen on the timeline opens it). */
  protected readonly linesOpen = signal(true);
  /** Why the server refused this piece, in its own words. */
  readonly refused = input('');
  /** What the live checks found in the draft: the ones about this piece are listed. */
  readonly warnings = input<readonly Warning[]>([]);
  /** Where the playhead is, in song seconds: an animated parameter shows the value it has there. */
  readonly playhead = input(0);
  /** The item of the video track the lane has selected, and the track as the server's preview lists it. */
  readonly videoItem = input<string | null>(null);
  /** The server's advice about the saved script (only with `verse-legibility`) and whether the document has changes that are not saved. */
  readonly verseNotes = input<readonly VerseNote[] | undefined>(undefined);
  readonly dirty = input(false);
  readonly videoPreview = input<readonly PreviewVideoItem[]>([]);
  /** The person chose another of the items that play under this piece. */
  readonly pickVideoItem = output<string>();
  /** The last review of the piece: this block's grade and notes are shown. */
  readonly review = input<PieceReview | null>(null);
  /** The keyframe selected on the timeline, when it is one of this part's. */
  readonly keyframe = input<{ readonly param: string; readonly keyframe: number } | null>(null);
  readonly edit = output<EditRequest>();
  /** A text was given another piece in the list of texts. */
  readonly moveLine = output<{ readonly piece: string; readonly line: number; readonly to: string }>();
  /** A keyframe was chosen in the panel. */
  readonly pick = output<{ readonly param: string; readonly keyframe: number }>();
  /** Scene…: write a scene for this block. */
  readonly writeScene = output<string>();
  /** Edit scene…: change the texts of the scene that is this block's part (its name). */
  readonly editScene = output<{ readonly piece: string; readonly part: string }>();

  private readonly lang = inject(LanguageService).lang;
  protected readonly t = textsFor(this.lang).editing;
  protected readonly ti = textsFor(this.lang).inspector;
  protected readonly ts = sceneTextsFor(this.lang);
  protected readonly tv = computed(() => videoTextsFor(this.lang));
  private readonly port = inject(ANIMATION, { optional: true });
  /** The server keeps a video behind a piece (and this adapter has the routes): the Video block is drawn. */
  protected readonly videoOn = computed(() => !!this.serverId() && hasVideoTrackFeature(this.catalog()) && !!this.port?.pieceBackgrounds && this.extra() === undefined && !this.isScene());
  /** The piece has a video behind it: only the parts that leave it visible are offered. */
  /** The server advises about the verse: the notes, the bands of the chosen part and the one-click fix are offered. */
  private readonly legible = computed(() => hasVerseLegibilityFeature(this.catalog()));
  protected readonly notes = computed(() => (this.legible() ? pieceNotes(this.verseNotes(), this.script(), this.pieceId()) : []));
  protected readonly itemNotes = computed(() => (this.legible() ? itemNotesUnder(this.verseNotes(), this.script(), this.index()) : []));
  /** Where the chosen part (the main one or an extra) paints, when the server says. */
  protected readonly bands = computed(() => (this.legible() ? this.part()?.bands : undefined));
  protected readonly overVideoOnly = computed(() => this.hasVideo());
  /** An item of the video track plays under this piece. */
  private readonly hasVideo = computed(() => itemsTouching(this.script(), this.index()).length > 0);
  /** The server writes scenes: the Scene button and the badge are drawn only then. */
  /** What the review said of this block, with its verdict. */
  protected readonly graded = computed(() => {
    const scene: ReviewScene | undefined = this.extra() === undefined ? this.review()?.scenes.find((x) => x.scriptPiece === this.pieceId()) : undefined;
    return scene ? { ...scene, verdict: scene.verdict ?? verdictOf(scene.score) } : null;
  });
  /** The server carries a theme and a crossfade: a piece may have a crossfade of its own. */
  protected readonly themed = computed(() => hasThemeFeature(this.catalog()));
  /** The crossfade into this piece, when it has one of its own. */
  protected readonly ownTransition = computed(() => this.piece()?.transition_seconds);
  /** The crossfade that is drawn: the piece's own, or the design's. */
  protected readonly shownTransition = computed(() => this.ownTransition() ?? this.songDesign().transitionSeconds ?? 0);
  protected readonly sceneOn = computed(() => hasSceneFeature(this.catalog()));
  private readonly tm = motionEditorTexts(this.lang);
  protected readonly marks = computed(() => this.warnings().filter((w) => w.piece === this.pieceId() && (this.extra() === undefined || w.extra === undefined || w.extra === this.extra())).map((w) => ({ text: warningText(this.tm, w), soft: w.severity === 'info' })));

  /** What the part choice says for a piece that is a 3D scene (a name no part of the catalog has). */
  protected readonly sceneChoice = '@scene';
  private readonly blenderReady = inject(BLENDER_AVAILABLE);
  /** The server takes 3D pieces. */
  private readonly sceneListed = computed(() => (this.catalog().features ?? []).includes(FEATURE_BLENDER_MOTION));
  /** The server has 3D pieces and the machine has Blender: a piece may be one. */
  protected readonly sceneOn3d = computed(() => this.sceneListed() && this.blenderReady());
  /** The server takes them but the machine has no Blender: a 3D piece stays, read-only. */
  protected readonly sceneNoBlender = computed(() => this.sceneListed() && !this.blenderReady());
  protected readonly isScene = computed(() => isScenePiece(this.piece()));
  /** The length of the piece: the one the description is checked against, so the block has no field for it. */
  protected readonly length = computed(() => {
    const p = this.piece();
    return p ? Math.round((p.end - p.start) * 1000) / 1000 : 0;
  });
  /** The description the block starts from: the piece's when it is chosen or turns 3D, not each time the block edits it. */
  protected readonly seed = signal<Record<string, unknown> | null>(null);

  protected readonly index = computed(() => this.script().pieces.findIndex((p) => p.id === this.pieceId()));
  protected readonly piece = computed<ScriptPiece | undefined>(() => this.script().pieces[this.index()]);
  protected readonly partName = computed(() => {
    const p = this.piece();
    const k = this.extra();
    return p ? (k === undefined ? (p.part ?? '') : (p.with?.[k]?.part ?? '')) : '';
  });
  protected readonly part = computed<Part | undefined>(() => this.catalog().parts.find((x) => x.name === this.partName()));
  protected readonly values = computed(() => {
    const p = this.piece();
    const k = this.extra();
    return p ? (k === undefined ? p.params : p.with?.[k]?.params) : undefined;
  });
  /** The parts that can be chosen here: for the main part every one the extras do not draw; for an extra, the ones the piece does not draw. */
  protected readonly choices = computed(() => {
    const p = this.piece();
    if (!p) return [];
    const k = this.extra();
    const visible = (names: readonly string[]): readonly string[] => (this.hasVideo() ? names.filter((n) => n === (k === undefined ? p.part : p.with?.[k]?.part) || this.partFor(n)?.overVideo === true) : names);
    if (k !== undefined) return visible(extraChoices(p, this.catalog(), p.with?.[k]?.part));
    const taken = new Set((p.with ?? []).map((w) => w.part));
    return visible(this.catalog().parts.map((x) => x.name).filter((n) => n === p.part || !taken.has(n)));
  });
  protected readonly supported = computed(() => (this.part() ? this.part()!.levels.includes(this.level()) : true));
  protected readonly extras = computed(() => this.piece()?.with ?? []);
  protected readonly addable = computed(() => {
    const p = this.piece();
    if (!p) return [];
    const all = extraChoices(p, this.catalog());
    return this.hasVideo() ? all.filter((n) => this.partFor(n)?.overVideo === true) : all;
  });
  protected readonly full = computed(() => this.extras().length >= 3);
  protected readonly sectionMode = computed(() => {
    const p = this.piece();
    return modeFor(this.songDesign(), p?.section);
  });

  constructor() {
    effect(() => {
      if (this.line() !== undefined) this.linesOpen.set(true);
    });
    effect(() => {
      const id = this.pieceId();
      const scene = this.isScene();
      const piece = this.piece();
      // A piece just made 3D has no description yet: the block starts empty instead of drawing a frame of `{}` and refusing it.
      untracked(() => this.seed.set(scene && id && piece && !isSceneEmpty(piece) ? ((piece.blender?.description ?? null) as Record<string, unknown> | null) : null));
    });
  }

  private at(): number {
    return this.index();
  }

  /** The block holds another description: the script takes it. An empty one says nothing. */
  protected changeScene(description: Record<string, unknown>): void {
    this.edit.emit(onScript((s) => setScene(s, this.at(), description), `scene-${this.pieceId()}`));
  }

  protected choose(name: string): void {
    const k = this.extra();
    const cat = this.catalog();
    if (k === undefined && name === this.sceneChoice) {
      if (!this.isScene()) this.edit.emit(onScript((s) => setScene(s, this.at(), {})));
      return;
    }
    this.edit.emit(onScript((s) => (k === undefined ? setPart(s, this.at(), name, cat) : setExtraPart(s, this.at(), k, name, cat))));
  }

  protected params(values: Record<string, unknown>, extra = this.extra()): void {
    this.edit.emit(onScript((s) => (extra === undefined ? setParams(s, this.at(), values) : setExtraParams(s, this.at(), extra, values)), `params-${this.pieceId()}-${extra ?? 'main'}`));
  }

  protected setMode(value: string): void {
    this.edit.emit(onScript((s) => setMode(s, this.at(), value === 'dark' || value === 'light' ? (value as Mode) : undefined)));
  }

  protected add(name: string): void {
    if (name === '') return;
    const cat = this.catalog();
    this.edit.emit(onScript((s) => addExtra(s, this.at(), name, cat)));
  }

  protected remove(k: number): void {
    this.edit.emit(onScript((s) => removeExtra(s, this.at(), k)));
  }

  protected stage(stage: Stage | null): void {
    this.edit.emit(onScript((s) => setStage(s, this.at(), stage), `stage-${this.pieceId()}`));
  }

  protected design(design: PieceDesign | null): void {
    this.edit.emit(onScript((s) => setPieceDesign(s, this.at(), design), `design-${this.pieceId()}`));
  }

  protected levelsOf(name: string): string {
    return this.catalog().parts.find((p) => p.name === name)?.levels.join(', ') ?? '';
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement | HTMLSelectElement).value;
  }

  protected partFor(name: string): Part | undefined {
    return this.catalog().parts.find((p) => p.name === name);
  }

  protected setTransition(event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    const i = this.index();
    this.edit.emit(onScript((script) => withPieceTransition(script, i, value), `piece-transition-${this.pieceId()}`));
  }

  /** Gives the crossfade back to the design's. */
  protected inheritTransition(): void {
    const i = this.index();
    this.edit.emit(onScript((script) => withPieceTransition(script, i, undefined)));
  }

  /** The person asked to put the verse of this piece on the band the note says is clear: one request, so one step to undo. */
  protected moveVerse(band: VerseBand): void {
    const i = this.index();
    if (i < 0) return;
    this.edit.emit(onScript((s) => moveVerseTo(s, i, band), `verse-move-${this.pieceId()}`));
  }

  /** What the shared confirmation asks before an extra part of the piece is removed: the editor has its Undo for it. */
  protected removeAsk(part: string): ConfirmRequest {
    return removeRequest(textsFor(this.lang).confirm, 'extra', { thing: part, undo: true });
  }
}
