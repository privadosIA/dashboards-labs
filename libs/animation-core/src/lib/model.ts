import type { Part } from '@lab/motion-parts';

/** What the dashboard knows about songs, the catalog and pieces. The adapters turn the server's answers into these. */

export const STYLES = ['typographic', 'illustrated'] as const;
export const LEVELS = ['simple', 'medium', 'advanced'] as const;
export const FRAME_RATES = [24, 30, 60] as const;
export const MODES = ['dark', 'light'] as const;
export const VERSE_STYLES = ['plain', 'highlight', 'karaoke', 'glow'] as const;
export const HIT_STYLES = ['plain', 'metal', 'glow'] as const;
export const DEFAULT_RESOLUTION = '1280x720';

export type Style = (typeof STYLES)[number];
export type Level = (typeof LEVELS)[number];
export type Mode = (typeof MODES)[number];
export type VerseStyle = (typeof VERSE_STYLES)[number];
export type HitStyle = (typeof HIT_STYLES)[number];
export type PieceState = 'draft' | 'queued' | 'running' | 'done' | 'failed';

/** A song of the library: one version of one track of a music project. */
export interface Song {
  /** `project/track/seed`, the identity the library gives it. */
  readonly key: string;
  readonly project: string;
  readonly trackId: string;
  readonly variant: number;
  readonly title: string;
  readonly seconds: number;
  readonly instrumental: boolean;
  /** The address of its audio, when it can be played. */
  readonly audio?: string;
  readonly cover?: string;
}

// The part of the catalog and the form of its parameters are shared with the other dashboards (`@lab/motion-parts`); the rest
// of this dashboard imports them from here, where it always did.
export type { ParamType, Part, PartBands, PartParam } from '@lab/motion-parts';
export { defaultParams, readDefault } from '@lab/motion-parts';

export interface Character {
  readonly name: string;
  readonly description: string;
  readonly poses: readonly string[];
  readonly expressions: readonly string[];
}

export interface Background {
  readonly name: string;
  readonly description: string;
}

/** The two kinds of drawing the library keeps. */
export type LibraryKind = 'character' | 'background';

/** An item of the library as the list shows it: the program's own (`builtin`, read-only) or the person's (`user`). */
export interface LibraryItem {
  readonly name: string;
  readonly description: string;
  readonly source: 'builtin' | 'user';
}

/** A character of the library: what the list shows of it. */
export interface LibraryCharacter extends LibraryItem {
  readonly poses: readonly string[];
  readonly expressions: readonly string[];
}

/** One item read for editing: the server answers its drawings as text (a character: pose → SVG; a background: its one SVG under `file`). */
export interface LibraryItemDetail extends LibraryItem {
  readonly poses?: readonly string[];
  readonly expressions?: readonly string[];
  /** A character's width, height, anchor and defaults, as the server reads them from its folder (absent on a background). */
  readonly width?: number;
  readonly height?: number;
  readonly anchor?: { readonly x: number; readonly y: number };
  readonly defaultPose?: string;
  readonly defaultExpression?: string;
  /** The text of each drawing by its name: a pose, or `background` for a background's one drawing. */
  readonly drawings: Readonly<Record<string, string>>;
}

/** What is sent to add or replace an item: the manifest the library reads from a folder and the text of each drawing it names, by file name. */
export interface LibraryItemInput {
  readonly manifest: Readonly<Record<string, unknown>>;
  readonly files: Readonly<Record<string, string>>;
}

/** A font the server's pages carry (`data:`), as `font_files` lists it. */
export interface FontFile {
  readonly family: string;
  readonly weights: readonly number[];
  readonly licence: string;
}

export interface Catalog {
  readonly parts: readonly Part[];
  readonly characters: readonly Character[];
  readonly backgrounds: readonly Background[];
  readonly levels: readonly Level[];
  readonly styles: readonly Style[];
  readonly frameRates: readonly number[];
  readonly actions: readonly string[];
  readonly fonts: readonly string[];
  /** The CSS stack of each font name, as the server's page sets it. A server that does not say leaves the editor to guess. */
  readonly fontStacks?: Readonly<Record<string, string>>;
  /** Which fonts the server embeds in its pages, with their weights and licence. A font that is not here is a system stack. */
  readonly fontFiles?: Readonly<Record<string, FontFile>>;
  readonly modes: readonly Mode[];
  /** What the server's scripts support beyond the base format (`animate`: keyframes). Empty for a server that says nothing. */
  readonly features: readonly string[];
}

/** What is chosen when a piece is made. */
export interface Choices {
  readonly style: Style;
  readonly level: Level;
  readonly fps: number;
  readonly resolution: string;
  /** Ask the server to hear when each word is sung, instead of spreading the lyrics over the sections. */
  readonly hearWords?: boolean;
  /** The style (preset) the piece starts from. Absent when the piece starts from the fixed rule alone. */
  readonly presetId?: string;
  /** The person's direction for the animation, kept with the piece and read by the assistant (up to `MAX_PROMPT` characters). */
  readonly prompt?: string;
  /** With `hearWords`: whether the voice is separated from the song first. Only sent when the server lists `FEATURE_WORD_TIMING`. */
  readonly separate?: Separate;
  /** The ready reference whose rhythm the piece follows. Only sent when the server lists `FEATURE_REFERENCE_BREAKDOWN`. */
  readonly referenceId?: string;
}

/** Whether the voice is separated from the song before its words are heard: `auto` leaves it to the server. */
export type Separate = 'auto' | boolean;

/** The feature a server lists when it times the words (`words_source`, `heard`/`confidence`/`snapped`, `PATCH .../words`, `separate`). */
export const FEATURE_WORD_TIMING = 'word-timing';
/** The feature a server lists when a reference has a shot list and a rhythm sheet and a piece can follow one. */
export const FEATURE_REFERENCE_BREAKDOWN = 'reference-breakdown';

type Listed = Pick<Catalog, 'features'> | null | undefined;
/** Whether the server times the words (the source, the confidence, moving a word, separating the voice). */
export const hasWordTimingFeature = (catalog: Listed): boolean => !!catalog?.features?.includes(FEATURE_WORD_TIMING);
/** Whether a reference has a shot list and a sheet and a piece can follow one. */
export const hasReferenceBreakdownFeature = (catalog: Listed): boolean => !!catalog?.features?.includes(FEATURE_REFERENCE_BREAKDOWN);

/** The most the server keeps of a piece's prompt. */
export const MAX_PROMPT = 2000;

/** The feature a server lists when it can write an SVG from a description (`POST /api/assist/svg`). */
export const FEATURE_SVG = 'svg';
/** The longest description the server takes for a drawing. */
export const MAX_SVG_TEXT = 2000;

/** The feature a server lists when it can plan a whole animation from one sentence (`POST /api/assist/plan`). */
export const FEATURE_PLAN = 'plan';
/** The longest sentence the server takes for a plan. */
export const MAX_PLAN_TEXT = 2000;

/** What is asked for a plan: the sentence and, optionally, the song's generator, the language, and the provider and model that write it (for this call only). */
export interface PlanInput {
  readonly text: string;
  readonly generator?: string;
  /** ISO 639-1 code of the sentence, when known. */
  readonly language?: string;
  readonly provider?: string;
  readonly model?: string;
}

/** A part the plan suggests: whether the catalog has it and, when it does not, the sentence that asks for its draft. */
export interface AssistedPart {
  readonly name: string;
  readonly exists: boolean;
  readonly request?: string;
}

/**
 * What the server plans from one sentence. A value it could not fill, or one the catalog does not offer, comes empty (0 for the numbers) with an entry in `warnings`; nothing is created.
 */
export interface AssistedPlan {
  readonly song: { readonly title: string; readonly caption: string; readonly lyrics: string; readonly tags: string; readonly instrumental: boolean; readonly seconds: number };
  readonly animation: { readonly style: string; readonly level: string; readonly fps: number; readonly mode: string; readonly concept: string; readonly prompt: string };
  readonly parts: readonly AssistedPart[];
  readonly warnings: readonly string[];
}

/** What is asked for a drawing: the description and, optionally, the installed model that writes it (without one the server's usual routing). */
export interface SvgInput {
  readonly text: string;
  readonly model?: string;
  /** The id of a saved provider that writes it instead of the routing, for this call only; `model` then names one of its models. */
  readonly provider?: string;
}

export interface Design {
  readonly dark: string;
  readonly light: string;
  readonly accent: string;
  readonly display: string;
  readonly body: string;
  readonly defaultMode: Mode;
  /** The mode of each section tag, in lowercase. */
  readonly modes: Readonly<Record<string, Mode>>;
  readonly concept: string;
  /** How a verse is marked while it is sung. Absent means plain. A value this dashboard does not know is kept as the server wrote it. */
  readonly verseStyle?: VerseStyle | (string & {});
  /** How a word hit looks. Absent means plain. A value this dashboard does not know is kept as the server wrote it. */
  readonly hitStyle?: HitStyle | (string & {});
  /** Where the verse goes and how large. Absent keeps its usual place. Needs the `video-track` feature. */
  readonly verseLayout?: VerseLayout;
  /** What the piece shares across its pages: a stylesheet, small drawings and four corner labels. Needs the `theme` feature. */
  readonly theme?: Theme;
  /** The crossfade between the pieces, in seconds (0 to 2; absent is a cut). Needs the `theme` feature. */
  readonly transitionSeconds?: number;
}

/** The server's limits on a theme. */
export const THEME_CSS_MAX = 20480;
export const THEME_ASSETS_MAX = 5;
export const THEME_ASSET_BYTES = 51200;
export const THEME_HUD_MAX = 40;
export const TRANSITION_MAX = 2;
export const THEME_ASSET_NAME = /^[a-z][a-z0-9_]{0,31}$/;

export interface ThemeHud {
  readonly tl?: string;
  readonly tr?: string;
  readonly bl?: string;
  readonly br?: string;
}

export interface Theme {
  /** A stylesheet injected after the page's own. */
  readonly css?: string;
  /** SVG drawings by name; a part places one with `{{asset:name}}`. */
  readonly assets?: Readonly<Record<string, string>>;
  readonly hud?: ThemeHud;
}

/** The features a server lists for scenes, the theme and reviews. */
export const FEATURE_SCENE = 'scene';
export const FEATURE_THEME = 'theme';
export const FEATURE_REVIEW = 'review';

export type Origin = 'assistant' | 'fallback' | 'user';

export interface StoredDesign {
  readonly design: Design;
  readonly source: Origin;
  /** Set by the user: a new proposal does not overwrite it unless asked. */
  readonly edited: boolean;
}

export interface ScriptLine {
  readonly line?: number;
  readonly text?: string;
  readonly start?: number;
  readonly end?: number;
  readonly keyword?: string;
}

export interface WordHit {
  readonly word: string;
  readonly at: number;
  readonly length: number;
}

export interface StageCharacter {
  readonly character: string;
  readonly pose?: string;
  readonly expression?: string;
  readonly action?: string;
  /** Percent of the width, where the anchor goes. */
  readonly x: number;
  /** Percent of the height, from the top. */
  readonly y: number;
  /** The character's height as a percent of the frame's. */
  readonly size: number;
}

export interface Stage {
  readonly background?: string;
  readonly characters?: readonly StageCharacter[];
}

/** How a value travels from a keyframe to the next one. */
export const EASES = ['linear', 'in', 'out', 'in-out', 'step'] as const;
export type Ease = (typeof EASES)[number];

/** A value of a parameter at a second of its piece (0 is the piece's start). */
export interface Keyframe {
  readonly t: number;
  readonly value: string | number | boolean;
  /** How the value travels from this keyframe to the next; absent means linear, and the last keyframe's is not used. */
  readonly ease?: Ease;
}

/** The keyframes of the parameters that change over a piece, by parameter name. */
export type Animate = Readonly<Record<string, readonly Keyframe[]>>;

/** The feature a server lists when its scripts take `animate`. */
export const FEATURE_ANIMATE = 'animate';

/** An extra part drawn beside the main one of a script piece. The script keeps the server's own names. */
export interface PartRef {
  readonly part: string;
  readonly params?: Readonly<Record<string, unknown>>;
  /** The parameters of this extra that change over the piece. */
  readonly animate?: Animate;
}

/** What a script piece replaces of the song's design for itself alone: every field is optional (the server's names). */
export interface PieceDesign {
  readonly dark?: string;
  readonly light?: string;
  readonly accent?: string;
  readonly display?: string;
  readonly body?: string;
  readonly verse_style?: VerseStyle | (string & {});
  readonly hit_style?: HitStyle | (string & {});
  /** Where this piece's verse goes and how large. */
  readonly verse_layout?: VerseLayout;
}

export const MAX_EXTRA_PARTS = 3;

/** The 3D scene a piece is made of: the JSON of a scene Blender draws for the length of the piece (contract version 1 of the Blender engine). */
export interface PieceScene {
  readonly description: Readonly<Record<string, unknown>>;
}

/** What is asked to write or change the 3D scene of a piece: the idea, and the description to change when there is one (the one the editor holds, saved or not). */
export interface ScenePieceInput {
  readonly idea: string;
  readonly description?: Readonly<Record<string, unknown>>;
  readonly provider?: string;
}

/** The description a model wrote for a piece, who wrote it and how many tries it took; nothing of it is saved. */
export interface ScenePieceWritten {
  readonly description: Readonly<Record<string, unknown>>;
  readonly resolved?: Readonly<Record<string, unknown>>;
  readonly provider: string;
  readonly model: string;
  readonly attempts: number;
}

/** A frame of a description of a 3D piece: the second of the piece (0 to its length) and, at most, 960 pixels of width. */
export interface SceneFrameInput {
  readonly description: Readonly<Record<string, unknown>>;
  readonly t: number;
  readonly width?: number;
}

/** The feature a server lists when a script piece can be a 3D scene (`blender` instead of a part). */
export const FEATURE_BLENDER_MOTION = 'blender-motion';

/** The feature a server lists when the 3D pieces of a script can place `.glb` models kept with their piece (`blender-models`, apart from `blender-motion`). */
export const FEATURE_BLENDER_MODELS = 'blender-models';

/** A file kept with a piece for its 3D scenes: a `.glb` model (with what was read of it) or a picture a model's textures name. */
export interface PieceModelFile {
  readonly name: string;
  readonly kind: 'model' | 'picture';
  readonly size: number;
  readonly clips?: readonly string[];
  readonly triangles?: number;
  readonly needs?: readonly string[];
}

/** What copying a model of the library into a piece answers: its name there and the pictures it brought. */
export interface PieceModelCopy {
  readonly name: string;
  readonly pictures: readonly string[];
}

/** The feature a server lists when its scripts take a video track (`video`) under the pieces and each part of the catalog says `over_video`. */
export const FEATURE_VIDEO_TRACK = 'video-track';

/** The feature a server lists when it advises where the verse is hard to read (`verse_notes`) and says where each part paints (`bands`). */
export const FEATURE_VERSE_LEGIBILITY = 'verse-legibility';

/** A third of the frame: where the verse is drawn and the bands a part paints. */
export type VerseBand = 'top' | 'center' | 'bottom';

/** Advice about a piece: its verse is drawn on `band`, which its main part `part` paints by `share` (0 to 1), and the band `free` is clear. Never a refusal. */
export interface PieceVerseNote {
  readonly piece: string;
  readonly part: string;
  readonly band: VerseBand;
  readonly share: number;
  readonly free: VerseBand;
}

/** Advice about an item of the track: its clip leaves the accent at `contrast`:1 (under 3:1) on `band`. */
export interface ItemVerseNote {
  readonly item: string;
  readonly band: VerseBand;
  readonly contrast: number;
}

export type VerseNote = PieceVerseNote | ItemVerseNote;

/** Whether a note is about a piece (it names `piece`) or an item of the track. */
export const isPieceNote = (n: VerseNote): n is PieceVerseNote => 'piece' in n;

/** The range of `clip_speed` and of `scrim` the server accepts, and the scrim it uses when none is set. */
export const CLIP_SPEED_MIN = 0.25;
export const CLIP_SPEED_MAX = 4;
export const SCRIM_MAX = 0.8;
export const SCRIM_DEFAULT = 0.3;
/** The most items a video track holds. */
export const MAX_VIDEO_ITEMS = 64;

/**
 * A clip played behind the pieces, in the time of the song. The names are the server's: the script is kept as it comes, and a field the person has not touched is left out.
 * Items are in order and never overlap; a gap is drawn in the colour of the design's background.
 */
export interface VideoItem {
  /** Lower case letters, digits and dashes; unique in the track. */
  readonly id: string;
  /** A video the piece keeps (see `pieceBackgrounds`). */
  readonly clip: string;
  /** Seconds of the song where the item starts and ends. */
  readonly start: number;
  readonly end: number;
  /** The part of the file it plays, in seconds (the whole file when neither is set). */
  readonly clip_start?: number;
  readonly clip_end?: number;
  /** 0.25 to 4; without it the part is slowed to fill the item by at most 2x, and a part that is still short repeats from its start. */
  readonly clip_speed?: number;
  /** How much of the design's background colour is laid over the video, 0 to 0.8 (0.3 when absent), so the verse reads. */
  readonly scrim?: number;
  /** The crossfade into this item from the one before when the two touch; without it, a cut. */
  readonly transition_seconds?: number;
  /**
   * Set by the server on the video of a lyric video made over a person's own video: the item stays where it is (it starts at 0, plays that file at speed 1), its end may only come in
   * and its veil may change. The editor never sets it on an item.
   */
  readonly locked?: boolean;
}

/** Where the verse is drawn and how large; a field not set keeps the place the verse always had (bottom, centred, scale 1). */
export const VERSE_POSITIONS = ['top', 'center', 'bottom'] as const;
export const VERSE_ALIGNS = ['left', 'center', 'right'] as const;
export const VERSE_SCALE_MIN = 0.6;
export const VERSE_SCALE_MAX = 1.6;
export interface VerseLayout {
  readonly position?: (typeof VERSE_POSITIONS)[number];
  readonly scale?: number;
  readonly align?: (typeof VERSE_ALIGNS)[number];
}

/** A video a piece keeps to put behind its pieces. */
export interface PieceClip {
  readonly name: string;
  readonly seconds: number;
  readonly width: number;
  readonly height: number;
  readonly fps: number;
  readonly sizeBytes: number;
  /** Where it came from: `upload` or `generation:<id>`. */
  readonly source: string;
  /** The pieces of the saved script that play it; an empty list for one that no piece uses. */
  readonly usedBy: readonly string[];
}

/** What copying or uploading a video into a piece answers. */
export interface PieceClipMade {
  readonly name: string;
  readonly seconds: number;
  readonly width: number;
  readonly height: number;
  readonly fps: number;
}

/** What is asked to make a clip for one piece of a script: the idea, the way to make it and the piece's own length and shape. */
export interface MakeClipInput {
  /** The id of the script piece (`p1`): the clip is as long as it and is named after it. */
  readonly piece: string;
  readonly prompt: string;
  /** One of the ids `GET /api/generation/options` lists as available. */
  readonly option: string;
  /** The length of the script piece, in seconds. */
  readonly seconds: number;
  /** `16:9` for the 1280x720 of a piece; derived from the piece's frame. */
  readonly aspectRatio: string;
  /** `draft`, `normal` or `high` (the generation API's own); `normal` when absent. */
  readonly quality?: 'draft' | 'normal' | 'high';
  /** The video is for adults (the piece becomes one). */
  readonly adult?: boolean;
}

/** The steps of making a clip: `queued` and `running` carry the generation's progress, `copying` is the video being kept in the piece, `done` says its name. */
export type MakeClipStep =
  | { readonly state: 'queued' | 'running'; readonly progress: number; readonly generation: string }
  | { readonly state: 'copying'; readonly generation: string }
  | { readonly state: 'done'; readonly generation: string; readonly clip: PieceClipMade };

/** One way of making a clip this machine offers: what `GET /api/generation/options` lists. */
export interface ClipOption {
  readonly id: string;
  readonly name: string;
  readonly available: boolean;
  readonly reason?: string;
  /** How long a clip the model makes by itself, in seconds: a longer piece repeats it. */
  readonly clipSeconds: number;
  /** The range of `duration` the option accepts, in seconds. */
  readonly minSeconds: number;
  readonly maxSeconds: number;
  /** The one the server uses when none is asked for. */
  readonly isDefault: boolean;
}

export interface ScriptPiece {
  readonly id: string;
  readonly start: number;
  readonly end: number;
  readonly section?: string;
  /** The part of the catalog the piece is made from; absent in a 3D piece (`blender`), which takes none of the part's fields. */
  readonly part?: string;
  /** Makes the piece a 3D scene. Never together with a part, parameters, keyframes, extra parts, design, mode, lines, hit or stage. */
  readonly blender?: PieceScene;
  readonly params?: Readonly<Record<string, unknown>>;
  /** The parameters of the main part that change over the piece. */
  readonly animate?: Animate;
  readonly mode?: Mode;
  readonly lines?: readonly ScriptLine[];
  readonly hit?: WordHit;
  readonly stage?: Stage;
  /** Up to three extra parts drawn beside the main one, in this order, none repeated. */
  readonly with?: readonly PartRef[];
  /** Replaces the song's design for this piece alone. */
  readonly design?: PieceDesign;
  /** The crossfade into this piece from the one before (0 is a cut); without it, the design's. Written as the server writes it: the script is kept as it comes. */
  readonly transition_seconds?: number;
}

/** Whether a piece is a 3D scene (it has no part, and none of the fields that go with one). */
export const isScenePiece = (piece: Pick<ScriptPiece, 'blender'> | undefined): boolean => piece?.blender !== undefined;

/** A 3D piece whose description was not written yet (the server refuses it until it is). */
export const isSceneEmpty = (piece: Pick<ScriptPiece, 'blender'>): boolean => !!piece.blender && Object.keys(piece.blender.description).length === 0;

/** The feature a server lists when its scripts take `layers`. */
export const FEATURE_LAYERS = 'layers';

/** The server's limits on layers: lanes in a script, items in a lane, and parts one page draws (main, extras and the items that touch the piece). */
export const MAX_LAYERS = 4;
export const MAX_LAYER_ITEMS = 32;
export const MAX_PAGE_PARTS = 8;

/** A part drawn from `start` to `end`, in song seconds, in the page of every piece it touches. Its keyframes are in seconds from `start`. */
export interface LayerItem {
  readonly part: string;
  readonly params?: Readonly<Record<string, unknown>>;
  readonly start: number;
  readonly end: number;
  readonly animate?: Animate;
}

/** A lane of items that follow one another and never overlap. Lanes are drawn in order, the last on top of the pieces' parts. */
export interface Layer {
  /** Lower case letters, digits and dashes, up to 24 characters; unique in the script. */
  readonly id: string;
  readonly items: readonly LayerItem[];
}

export interface Script {
  readonly version: 1;
  readonly pieces: readonly ScriptPiece[];
  /** Lanes of parts drawn over the sequence of pieces; absent for a script without any. */
  readonly layers?: readonly Layer[];
  /** The video track, under the pieces; absent for a script without one. Needs the `video-track` feature. */
  readonly video?: readonly VideoItem[];
}

export interface SongMapSection {
  readonly tag: string;
  readonly start: number;
  readonly end: number;
}

export interface SongMapWord {
  readonly text: string;
  readonly start: number;
  readonly end: number;
  readonly line: number;
  /** The word took its time from a word that was heard; `false` for one whose time was made up between its neighbours. Absent in a map from an older server. */
  readonly heard?: boolean;
  /** How sure the model was of the word it heard, from 0 to 1; 0 when it was not heard. */
  readonly confidence?: number;
  /** Present when the start of the word was moved onto an attack of the voice or a beat. */
  readonly snapped?: 'attack' | 'beat';
}

/** Where the times of the words come from. */
export type WordsSource = 'estimated' | 'heard' | 'heard-voice' | 'edited';

/** A hand move of one word: where it starts and, optionally, where it ends (it keeps its length without it). */
export interface WordMove {
  /** The position of the word in `SongMap.words`. */
  readonly index: number;
  readonly start: number;
  readonly end?: number;
}

export interface SongMap {
  readonly duration: number;
  readonly bpm: number;
  readonly beats: readonly number[];
  /** The number of the first beat in `beats`: a slice of a song starts counting where the song was, not at 0. */
  readonly beatBase: number;
  /** The grid was found where the beat falls; when not, it starts at 0. */
  readonly gridAnchored: boolean;
  readonly sections: readonly SongMapSection[];
  readonly words: readonly SongMapWord[];
  /** The word times were spread over the sections, not heard. */
  readonly wordsEstimated: boolean;
  /** Where the times of the words come from; absent for a map from an older server (`wordsEstimated` says what it can). */
  readonly wordsSource?: WordsSource;
  /** How many attacks of the separated voice were found when the words were placed; 0 when the mix was heard. */
  readonly attacks?: number;
  readonly loudnessHop: number;
  readonly loudness: readonly number[];
}

/** The pages the server builds for a piece, each ready for a sandboxed frame, exactly as the render would draw them. */
export interface PiecePreview {
  readonly width: number;
  readonly height: number;
  readonly fps: number;
  readonly scenes: readonly {
    readonly id: string;
    readonly start: number;
    readonly end: number;
    readonly html: string;
    readonly blender?: boolean;
    /** An item of the video track is under this piece: its page is on a transparent background, to be laid over the video. */
    readonly layer?: boolean;
  }[];
  /** The video track as the render builds it, so each clip can be played under the transparent pages. Absent for a script without a track. */
  readonly video?: readonly PreviewVideoItem[];
  /** The pieces whose part was swapped for the level. */
  readonly replacements: readonly { readonly piece: string; readonly from: string; readonly to: string }[];
}

/** An item of the track as the server's preview lists it: the item with the file's own time mapped already. */
export interface PreviewVideoItem {
  readonly id: string;
  readonly clip: string;
  /** Where to play the clip (the dashboard adds its ticket); absent when the server could not give one. */
  readonly url?: string;
  readonly mediaType?: string;
  /** How long the file lasts (0 when it cannot be read). */
  readonly fileSeconds: number;
  readonly start: number;
  readonly end: number;
  /** How long the item is built: its own length and the crossfade into the next item. */
  readonly buildSeconds: number;
  readonly scrim: number;
  /** The crossfade into this item that applies (0 for a cut or a gap). */
  readonly transitionSeconds: number;
  /** Seconds of the file where the part starts and ends. */
  readonly from: number;
  readonly to: number;
  readonly speed: number;
  /** The part is shorter than the item and repeats from its start. */
  readonly repeats: boolean;
  /** Strips of the design's colour over the band where the verse is drawn, derived by the server and never saved: draw them over the video. Absent for none. */
  readonly localScrims?: readonly LocalScrim[];
}

/** A strip of the design's background colour over a band of the frame: its flat part is `scrim` (0 to 0.8) of the colour over the rows of the verse. */
export interface LocalScrim {
  readonly band: VerseBand;
  readonly scrim: number;
}

/** The two files of a part of the user's, as the server keeps them: what the preview needs to draw it. */
export interface PartText {
  readonly name: string;
  /** The content of `manifest.json`, as text. */
  readonly manifest: string;
  /** The content of `part.html`. */
  readonly fragment: string;
}

/** A forecast of the drawing time. It is always a forecast. */
export interface Estimate {
  readonly seconds: number;
  readonly frames: number;
}

/** A piece as the list shows it. */
export interface Piece {
  readonly id: string;
  readonly title: string;
  readonly state: PieceState;
  readonly progress: number;
  readonly source: { readonly project: string; readonly trackId: string; readonly variant: number };
  readonly style: Style;
  readonly level: Level;
  readonly fps: number;
  readonly width: number;
  readonly height: number;
  readonly createdAt: number;
  readonly estimate: Estimate;
  readonly sizeBytes: number;
  /** The piece is for adults (the server says so; a server that does not show them leaves the piece out of its lists). Absent on a server that does not say. */
  readonly adult?: boolean;
  /** The address of the video, when it is done. */
  readonly video?: string;
  /** The clip of the piece that is the person's own video (a lyric video made over it): its item is locked and the rendered video keeps its own sound. Absent for any other piece. */
  readonly ownVideo?: string;
  readonly error?: string;
}

/** A piece with everything: its design, script and song map. */
export interface PieceDetail extends Piece {
  readonly design: StoredDesign;
  readonly script: Script;
  readonly scriptSource: Origin;
  readonly songMap: SongMap;
  /** Advice about where the verse is read, about the **saved** script (the server works it out on every read). Only with `verse-legibility`. */
  readonly verseNotes?: readonly VerseNote[];
  /** Why the words were not heard when they were asked for. Only in the answer that causes it. */
  readonly notice?: string;
  /** An edited script was kept and may need adjusting to the new sections. Only in the answer that causes it. */
  readonly scriptWarning?: string;
  /** The style the piece started from, when it was made with one. */
  readonly preset?: string;
  /** The direction kept with the piece, which the proposals that send none read. */
  readonly prompt?: string;
  /** The reference whose rhythm the piece follows. */
  readonly referenceId?: string;
  /** The dashboard that made the piece, as the server keeps it; absent when it says none. */
  readonly client?: string;
  /** The storyline of the plan the piece was made from: where the video happens; absent without a plan. */
  readonly world?: string;
  /** The storyline's hook; absent without a plan. */
  readonly hook?: string;
  /** The storyline's device; absent without a plan. */
  readonly device?: string;
  /** For a fallback script: the pieces that still use a part the fixed rule chose (no scene of their own). Absent for any other script. */
  readonly fallbackPieces?: readonly string[];
  /** The last proposal written in the background, while it runs or after it ran. */
  readonly proposal?: ProposalState;
  /** The last batch of scenes written for the script. */
  readonly scenes?: SceneBatch;
  /** The last review of the whole piece. */
  readonly review?: PieceReview;
}

export type SceneBatchState = 'writing' | 'done' | 'cancelled' | 'failed';
export type SceneDraftState = 'pending' | 'writing' | 'ready' | 'failed' | 'approved';

export interface SceneBatchDraft {
  readonly scriptPiece: string;
  /** Empty while pending. */
  readonly draftId?: string;
  readonly state: SceneDraftState;
  readonly error?: string;
}

export interface SceneBatch {
  readonly state: SceneBatchState;
  readonly done: number;
  readonly total: number;
  readonly drafts: readonly SceneBatchDraft[];
  readonly model?: string;
  readonly provider?: string;
  readonly briefMode: BriefMode;
  readonly review?: ReviewAsk;
  readonly error?: string;
}

export type BriefMode = 'metaphor' | 'literal';
export const BRIEF_MODES: readonly BriefMode[] = ['metaphor', 'literal'];

export type Verdict = 'pass' | 'weak' | 'fail';

/** What a draft or a batch asks the review to do: a draft under `min` is rewritten with the notes, up to `attempts` times (at most 3). */
export interface ReviewAsk {
  readonly min?: number;
  readonly attempts?: number;
}

export const REVIEW_ATTEMPTS_MAX = 3;
export const SCENE_BRIEF_MAX = 500;

export interface SceneInput {
  /** Script piece ids; empty writes every piece. */
  readonly scriptPieces?: readonly string[];
  readonly briefMode?: BriefMode;
  readonly model?: string;
  readonly provider?: string;
  /** `true` asks for a review, `false` for none, an object for a review with a minimum. */
  readonly review?: boolean | ReviewAsk;
}

export interface ApprovedScene {
  readonly scriptPiece: string;
  readonly part: string;
  readonly draftId: string;
}

export interface NotApprovedScene {
  readonly scriptPiece: string;
  readonly draftId: string;
  readonly state: string;
  readonly error?: string;
}

/** What approving a batch did: the scenes that became the parts of their script pieces, the ones that did not, and the script the server saved. */
export interface SceneApproval {
  readonly approved: readonly ApprovedScene[];
  readonly notApproved: readonly NotApprovedScene[];
  readonly script: Script;
}

export interface ReviewScene {
  readonly scriptPiece: string;
  readonly score: number;
  readonly verdict?: Verdict;
  readonly notes: readonly string[];
  readonly error?: string;
}

export interface ReviewOverall {
  readonly score?: number;
  readonly notes: readonly string[];
  /** Groups of script pieces that use the same metaphor. */
  readonly repeated: readonly (readonly string[])[];
  readonly error?: string;
}

export type ReviewState = 'running' | 'done' | 'failed';

/** The grade of a whole piece, scene by scene and as a whole. */
export interface PieceReview {
  readonly state: ReviewState;
  readonly model?: string;
  readonly scenes: readonly ReviewScene[];
  /** The script pieces the review left out because Blender draws them (a 3D scene is not a page to grade). */
  readonly skipped?: readonly string[];
  readonly overall?: ReviewOverall;
  readonly error?: string;
}

/** The grade of a draft: a score out of ten, a verdict and what to fix; `attempts` is the climb when it was rewritten from its review. */
export interface DraftReview {
  readonly score?: number;
  readonly verdict?: Verdict;
  readonly notes: readonly string[];
  readonly model?: string;
  readonly attempts: readonly { readonly score?: number; readonly verdict?: string; readonly notes: readonly string[] }[];
  /** Why there is no grade; the draft is still `ready`. */
  readonly error?: string;
}

/** The verdict of a score, as the server draws the line: from 7 pass, 5 and 6 weak, under 5 fail. */
export const verdictOf = (score: number): Verdict => (score >= 7 ? 'pass' : score >= 5 ? 'weak' : 'fail');

export type ProposalWhat = 'design' | 'script' | 'all';

export interface Replacement {
  readonly piece: string;
  readonly from: string;
  readonly to: string;
}

/** What is asked of the assistant: the part, the direction (it replaces the one kept with the piece) and the model (the routing's when absent). */
export interface ProposeInput {
  readonly what: ProposalWhat;
  readonly prompt?: string;
  readonly model?: string;
  /** The id of a saved provider (`GET /api/providers`) that writes this proposal instead of the routing, for this call only; `model` then names one of its models. */
  readonly provider?: string;
  /** The ready reference the proposal follows the rhythm of; it replaces the one kept with the piece and `''` clears it. Only with `FEATURE_REFERENCE_BREAKDOWN`. */
  readonly referenceId?: string;
}

/** What carries the video, as a plan's storyline says it: the seven the server accepts for `device`. */
export const PIECE_DEVICES = ['type carries the argument', 'a character does the work', 'one object across the song', 'life before and after', 'a number lands', 'the result first', 'a question the song answers'] as const;

/** The most characters of the details of a piece, as the server takes them. */
export const MAX_TITLE = 200;
export const MAX_STORYLINE = 300;

/** The details of a piece that can be changed after it is made: only the fields given change; `null` clears `client`, `prompt`, `world`, `hook` and `device`. */
export interface PiecePatch {
  readonly title?: string;
  readonly client?: string | null;
  readonly prompt?: string | null;
  readonly world?: string | null;
  readonly hook?: string | null;
  readonly device?: string | null;
}

export interface Proposal {
  readonly what: ProposalWhat;
  /** For a fallback script: the pieces whose part the fixed rule chose. */
  readonly fallbackPieces?: readonly string[];
  /** `fallback` means the fixed rule answered: not an error. */
  readonly source: 'assistant' | 'fallback';
  /** Why the fixed rule wrote it; only when `source` is `fallback`. */
  readonly fallbackReason?: string;
  /** The model that wrote it, or the one asked for when it failed. */
  readonly model?: string;
  /** The provider that wrote it when the call named one; absent when the routing's own did. */
  readonly provider?: string;
  readonly replacements: readonly Replacement[];
  /** The piece as it is after the proposal replaced what was there. */
  readonly piece: PieceDetail;
}

/** Who wrote a part of a background proposal, and why the assistant did not when the fixed rule did. */
export interface ProposalSource {
  readonly source: 'assistant' | 'fallback';
  readonly reason?: string;
}

export type ProposalPhase = 'waiting' | 'writing' | 'done' | 'failed';

/** A proposal written in the background (`what: all`, or asked to be): followed on the piece until it is done or failed. */
export interface ProposalState {
  readonly state: ProposalPhase;
  readonly what: ProposalWhat;
  readonly model?: string;
  /** Milliseconds since the epoch. */
  readonly startedAt: number;
  readonly finishedAt?: number;
  readonly design?: ProposalSource;
  readonly script?: ProposalSource;
  /** The pieces of a fallback script, all of them. */
  readonly fallbackPieces?: readonly string[];
  readonly error?: string;
}

/** A model of the assistant that is installed, with whether it passes the server's memory rule right now. */
export interface AssistModel {
  readonly name: string;
  readonly sizeBytes: number;
  readonly fits: boolean;
}

export interface AssistModels {
  /** The model used when a request names none. */
  readonly default: string;
  readonly models: readonly AssistModel[];
}

/** Whether a proposal is being written, so what the server would refuse (`409`) is off. */
export const isProposing = (p: Pick<PieceDetail, 'proposal'>): boolean => p.proposal?.state === 'waiting' || p.proposal?.state === 'writing';

export const isFinished = (p: Pick<Piece, 'state'>): boolean => p.state === 'done' || p.state === 'failed';
export const isBusy = (p: Pick<Piece, 'state'>): boolean => p.state === 'queued' || p.state === 'running';

export type ReferenceState = 'analysing' | 'ready' | 'failed';

/** A colour of a video and the part of its pixels it covers (0 to 1). */
export interface Colour {
  readonly hex: string;
  readonly share: number;
}

/** What the server read of a reference video. The video itself is not kept: only its key frames and this. */
export interface Analysis {
  readonly duration: number;
  readonly fps: number;
  readonly width: number;
  readonly height: number;
  /** The addresses of the key frames, in order, ready to be opened (with the server's ticket). */
  readonly frames: readonly string[];
  readonly colours: readonly Colour[];
  /** The dominant colours of each third of the video. */
  readonly thirds: readonly (readonly Colour[])[];
  readonly cuts: number;
  /** The mean length of a shot, in seconds. */
  readonly meanShot: number;
  readonly tempo?: number;
  readonly key?: string;
  readonly description?: string;
  /** Why there is no description. */
  readonly descriptionNote?: string;
  /** The shots of the video; absent for a reference analysed before shots existed. */
  readonly shots?: readonly Shot[];
  /** The sheet made from the shots. */
  readonly rhythm?: Rhythm;
  /** The sheet as one short paragraph, in the server's English. */
  readonly rhythmText?: string;
  /** Where the reading of the shots by the vision model is. */
  readonly breakdownState?: BreakdownState;
  /** Why the reading was skipped or failed. */
  readonly breakdownNote?: string;
}

export type BreakdownState = 'pending' | 'reading' | 'done' | 'skipped' | 'failed';

/** What the vision model saw in a shot; each field is `unknown` when it could not say. */
export interface ShotReading {
  readonly subject: 'typography' | 'figure' | 'chart' | 'ui' | 'photo' | 'abstract' | 'empty' | 'unknown';
  readonly text: 'none' | 'word' | 'line' | 'block' | 'unknown';
  readonly textSize: 'small' | 'medium' | 'huge' | 'unknown';
  readonly entrance: 'cut' | 'fade' | 'slide' | 'scale' | 'letter' | 'word' | 'unknown';
  readonly camera: 'static' | 'zoom' | 'pan' | 'shake' | 'unknown';
  /** Why the reading is unknown. */
  readonly note?: string;
}

/** One shot of a reference video. */
export interface Shot {
  readonly index: number;
  /** Seconds from the start of the video. */
  readonly start: number;
  readonly end: number;
  /** How much the picture moves, from 0 (still) to 1; under 0.02 counts as static. */
  readonly motion: number;
  /** Its dominant colour (#rrggbb). */
  readonly colour?: string;
  /** Whether the cut that starts the shot falls within 60 ms of a beat; absent for the first shot and without a clear tempo. */
  readonly beatCut?: boolean;
  readonly read?: ShotReading;
}

/** The window of ten seconds with most cuts, or the longest shot after the first third. */
export interface RhythmSpan {
  readonly start: number;
  readonly end: number;
}

/** The sheet of a reference made from its shots. */
export interface Rhythm {
  /** In each third of the video. */
  readonly cutsPerMinute: readonly [number, number, number];
  /** Seconds; absent when the video has no cut. */
  readonly firstCut?: number;
  /** The window of ten seconds with most cuts; absent with fewer than two cuts. */
  readonly burst?: RhythmSpan & { readonly cuts: number };
  /** The longest shot after the first third. */
  readonly hold?: RhythmSpan;
  readonly longestShot: number;
  readonly medianShot: number;
  readonly medianShotByThird: readonly [number, number, number];
  /** The share of the cuts on the beat, among those whose beat is known; absent without a tempo. */
  readonly beatCutShare?: number;
  readonly staticShare: number;
  /** Only when the shots were read. */
  readonly textLedShare?: number;
  readonly entrances?: Readonly<Record<string, number>>;
  readonly subjects?: Readonly<Record<string, number>>;
}

/** A video given as an example of a good piece. */
export interface Reference {
  readonly id: string;
  readonly title: string;
  readonly notes: string;
  readonly tags: readonly string[];
  /** The YouTube address; missing for an uploaded video. */
  readonly source?: string;
  readonly state: ReferenceState;
  /** Why the analysis failed. */
  readonly error?: string;
  readonly createdAt: number;
  readonly analysis?: Analysis;
}

/** What is given to add a reference: an address or a video file, and optionally a title, notes and tags. */
export interface ReferenceInput {
  readonly url?: string;
  readonly file?: File;
  readonly title?: string;
  readonly notes?: string;
  readonly tags?: readonly string[];
}

/** What is changed of a reference: a field that is missing stays as it was. */
export interface ReferencePatch {
  readonly title?: string;
  readonly notes?: string;
  readonly tags?: readonly string[];
}

export const MIN_RHYTHM = 2;
export const MAX_RHYTHM = 15;

/** A design, a rhythm and a set of parts taken from a reference, to start a piece from. */
export interface Preset {
  readonly id: string;
  readonly name: string;
  /** The reference it came from; it may no longer exist. */
  readonly referenceId?: string;
  readonly createdAt: number;
  readonly design: Design;
  /** How long a piece of the script lasts, in seconds. */
  readonly rhythm: number;
  /** The parts of the catalog it suits; empty means all the usual ones. */
  readonly parts: readonly string[];
  /** What had to change of the video's colours for the design to be valid. */
  readonly adjustments: readonly string[];
}

/** How far from what exists a proposal has to be to count as new. */
export type Strictness = 'low' | 'normal' | 'high';
export const STRICTNESSES: readonly Strictness[] = ['low', 'normal', 'high'];

/** The closest style, part or draft to a proposal, with how far it is (from 0, the same, to 1, nothing in common). */
export interface LearnSimilar {
  readonly kind: 'style' | 'part' | 'draft';
  readonly id?: string;
  readonly name: string;
  readonly distance: number;
  readonly reason: string;
}

/** A style or a part draft a learning kept. `state` is what it is now: `ready` for a style, the draft's state for a part, `gone` when it no longer exists. */
export interface LearnedItem {
  readonly id: string;
  readonly name: string;
  readonly novel: boolean;
  readonly similarTo?: LearnSimilar;
  readonly state: string;
  readonly reason?: string;
}

/** A proposal the learning did not make because it is too similar to what exists. */
export interface LearnDiscarded {
  readonly kind: 'style' | 'part';
  readonly name: string;
  /** The sentence of a part idea. */
  readonly idea?: string;
  readonly similarTo: LearnSimilar;
  readonly reason: string;
}

/** What a learning could not do, and why (what is missing). */
export interface LearnSkipped {
  /** `style`, `parts` or `part <name>`. */
  readonly what: string;
  readonly reason: string;
}

export type LearningState = 'running' | 'ready' | 'failed';

/** What the server learned from a reference: nothing in it enters the catalog by itself. */
export interface Learning {
  readonly id: string;
  readonly referenceId: string;
  readonly state: LearningState;
  /** Why it failed. */
  readonly reason?: string;
  readonly strictness: Strictness;
  readonly createdAt: number;
  readonly finishedAt?: number;
  readonly styles: readonly LearnedItem[];
  readonly partDrafts: readonly LearnedItem[];
  readonly discarded: readonly LearnDiscarded[];
  readonly skipped: readonly LearnSkipped[];
}

/** Whether a learning is still being made. */
export const isLearning = (l: Pick<Learning, 'state'>): boolean => l.state === 'running';

/** What is saved of a preset. */
export interface PresetInput {
  readonly name: string;
  readonly design: Design;
  readonly rhythm: number;
  readonly parts: readonly string[];
}

export const isAnalysing = (r: Pick<Reference, 'state'>): boolean => r.state === 'analysing';

/** The shots of a ready reference are being found or read again: the reference can still be used, but its sheet is about to change. */
export const isBreakingDown = (r: Pick<Reference, 'analysis'>): boolean => r.analysis?.breakdownState === 'pending' || r.analysis?.breakdownState === 'reading';


export type DraftState = 'writing' | 'ready' | 'failed';

/** What the program repaired in a scene draft's last answer before the checks: a kind (`colour`, `font`, `clock`, `typo`, `size`, `cut`, `overlap`) and in how many places. */
export interface DraftRepair {
  readonly kind: string;
  readonly count: number;
}

/** The most characters of the phrase a part is asked for with, and the biggest picture the server takes. */
export const MAX_REQUEST = 500;
export const MAX_PICTURE_BYTES = 20 * 1024 * 1024;
export const PICTURE_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;

/** A part the assistant is writing or has written, which is not in the catalog until it is approved. */
export interface Draft {
  readonly id: string;
  readonly state: DraftState;
  /** What the part has to do, in the person's words. */
  readonly request: string;
  /** Whether it was asked for with a picture. */
  readonly withPicture: boolean;
  /** Where the picture came from: `upload`, or `reference:<id>/<frame>`. */
  readonly source?: string;
  /** What the vision model saw in the picture. */
  readonly description?: string;
  readonly attempts: number;
  /** The part's name, once it is ready. */
  readonly name?: string;
  /** What failed in the last attempt. */
  readonly problems: readonly string[];
  /** Why it failed. */
  readonly error?: string;
  readonly createdAt: number;
  /** The addresses of the preview frames, ready to be opened (with the server's ticket). */
  readonly preview: readonly string[];
  /** The part whose text the assistant was asked to change: the draft may keep that name although the catalog has it. */
  readonly replaces?: string;
  /** The model the person chose to write it; absent when the server's own did. A retry keeps it. */
  readonly model?: string;
  /** The provider the person chose to write it; absent when the routing's own did. A retry keeps it. */
  readonly provider?: string;
  /** The text of `manifest.json` and of `part.html`; only when one draft is read. */
  readonly manifest?: string;
  readonly fragment?: string;
  /** Set on a draft asked for with `scene`: the piece and the script piece it is written for. */
  readonly scene?: { readonly piece: string; readonly scriptPiece: string };
  /** The idea a scene was asked for with. */
  readonly brief?: string;
  /** What the request asked of the review; a retry keeps it. */
  readonly reviewAsk?: ReviewAsk;
  readonly review?: DraftReview;
  /** What the checks let pass but the person should know (an `{{asset:}}` slot the theme has no drawing for). */
  readonly warnings?: readonly string[];
  /** A scene draft: what the program repaired before the checks. Absent when nothing was repaired. */
  readonly repairs?: readonly DraftRepair[];
}

/** What a part is asked for with: a phrase and, if wished, one picture: a key frame of a reference, or a file. */
export interface DraftInput {
  readonly request: string;
  readonly referenceId?: string;
  readonly frame?: string;
  readonly file?: File;
  /** The text to change: the request is then an instruction, and the assistant starts from this text instead of from nothing. Not with a picture. */
  readonly base?: DraftText;
  /** The installed model that writes the part (see `assistModels`); without one the server's own. One that is not installed is refused. */
  readonly model?: string;
  /** The id of a saved provider that writes the part instead of the routing, for this draft only; `model` then names one of its models. The draft keeps it and a retry uses the same one. */
  readonly provider?: string;
  /** Asks for a scene for one script piece of one piece (no picture, no reference, no base text); `request` may then be empty. */
  readonly scene?: { readonly piece: string; readonly scriptPiece: string; readonly brief?: string };
  /** Asks for the draft to be reviewed, and rewritten from the notes when it scores under `min`. */
  readonly review?: boolean | ReviewAsk;
}

/** The two texts of a draft. */
export interface DraftText {
  readonly manifest: string;
  readonly fragment: string;
}

export const isWriting = (d: Pick<Draft, 'state'>): boolean => d.state === 'writing';

/** A failed draft whose picture the server did not keep (the age check): it cannot be tried again. The server says so in the error. */
export const pictureLost = (d: Pick<Draft, 'state' | 'withPicture' | 'error'>): boolean => d.state === 'failed' && d.withPicture && /\b(picture|image|imagen|minor|menor|age|edad)\b/i.test(d.error ?? '');
