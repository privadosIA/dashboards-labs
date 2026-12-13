import type { Observable } from 'rxjs';

import type { Page, PageRequest, PieceCounts, PiecesFilter, SongTrack } from './paging';

import type { ClipOption, MakeClipInput, MakeClipStep, PieceClip, PieceClipMade, PieceModelCopy, PieceModelFile, SceneFrameInput, ScenePieceInput, ScenePieceWritten, LibraryCharacter, LibraryItem, LibraryItemDetail, LibraryItemInput, LibraryKind, PiecePatch, Catalog, Choices, Separate, WordMove, Design, Draft, DraftInput, DraftText, Part, PartText, PiecePreview, Estimate, AssistModels, Piece, PieceDetail, Proposal, ProposeInput, Reference, ReferenceInput, ReferencePatch, Script, Song, SvgInput, AssistedPlan, PlanInput, Preset, PresetInput, Learning, Strictness, SceneBatch, SceneInput, SceneApproval, PieceReview } from './model';

/**
 * Everything the dashboard needs from whoever makes the pieces, and nothing about how it is done. An adapter implements
 * this: the server's, and an in-memory one for tests and for working with no server.
 *
 * Every call does its work when subscribed to. A call the server refuses errors with `AnimationFailure` (its `kind` says
 * what to do, its `reason` is the server's own words) and changes nothing.
 */
export interface AnimationPort {
  /** The songs of the library, newest first. This dashboard makes none: it only reads them. */
  songs(): Observable<readonly Song[]>;
  /**
   * The parts, characters, backgrounds and options a piece is made from. Read once. The scenes written for the verses of a piece are not in it unless that piece is
   * named: the editor of one piece asks with its id, so that its scene parts have their parameters and badge; every other screen does not see them.
   */
  catalog(piece?: string): Observable<Catalog>;
  /** The pieces, newest first; emits again whenever one is added, changes or goes away. */
  pieces(): Observable<readonly Piece[]>;
  /** One page of the pieces, newest first, from the server: the search is over the title, the filters keep the pieces of one song (`project`, `track_id`, `variant`) or one client. */
  piecesPage(query: PageRequest & PiecesFilter): Observable<Page<Piece>>;
  /** How many pieces are in each state under the same filters and search as a page, ignoring its `state`, so the chips of a list can say how many each would show. */
  piecesCounts(query: PiecesFilter & { readonly q?: string }): Observable<PieceCounts>;
  /** One page of the library's tracks (each with the versions that match), newest first; the search is over the title, the caption and the lyrics of a version. */
  songsPage(query: PageRequest): Observable<Page<SongTrack>>;
  /** One piece with its design, script and song map. */
  piece(id: string): Observable<PieceDetail>;
  /** Makes a piece from a song. It is complete when it comes back: no wait for a model. */
  create(song: Song, choices: Choices): Observable<PieceDetail>;
  /** Replaces the design; emits what the server saved. */
  saveDesign(id: string, design: Design): Observable<PieceDetail>;
  /** Replaces the script; emits the piece with the script the server saved. */
  saveScript(id: string, script: Script): Observable<PieceDetail>;
  /**
   * Asks the assistant (or the fixed rule) for a new design or script, which replaces what was there. It answers when it is written, with the source,
   * the model and, for the fixed rule, the reason. A `what: 'all'` is written in the background: use `proposeAll`.
   */
  propose(id: string, input: ProposeInput & { readonly what: 'design' | 'script' }): Observable<Proposal>;
  /**
   * Asks for the design and then the script, from the same prompt and model, written in the background: it answers at once with the piece, whose `proposal`
   * is `waiting` or `writing`. Follow it with `followProposal`. A second proposal, or an edit of the piece while one runs, is refused.
   */
  proposeAll(id: string, input: Omit<ProposeInput, 'what'>): Observable<PieceDetail>;
  /** The piece each time its proposal changes, starting with the current one, until it is `done` or `failed`. Unsubscribing stops it. */
  followProposal(id: string): Observable<PieceDetail>;
  /** The models of the assistant that are installed, and the one used when none is named. It errors when the server has no assistant. */
  assistModels(): Observable<AssistModels>;
  /**
   * Writes an SVG from a description with the assistant: the document as text, exactly as the server checked it (not cleaned for the editor). It can take
   * minutes on a CPU, and unsubscribing cancels it. Only a server that lists `svg` in its catalog's `features` has it; a call to one that does not is
   * `unavailable`. `refused` is an empty or over-long text, the model's refusal or an answer that is not a usable SVG (with the server's words), `busy` is a
   * run in progress, `unavailable` is no assistant.
   */
  writeSvg(input: SvgInput): Observable<string>;
  /**
   * A model writes, or changes, the description of the 3D scene of script piece `piece` of piece `id`, for the length of the piece, the song's tempo and design. The description given in `input` is the
   * one that is changed (an editor that has not saved works with what it holds); nothing is saved on the server. Only a server that lists `blender-motion` has it. `refused` is the model's
   * refusal after its tries (the server's words name each fault), `missing` a piece the server does not have (an unsaved one), `busy` a run in progress, `unavailable` no model.
   */
  writeScenePiece?(id: string, piece: string, input: ScenePieceInput): Observable<ScenePieceWritten>;
  /** A frame (a PNG) of the saved piece at song second `t`, drawn as the render draws it (a 3D piece: by Blender, on the CPU, about a second). `refused` is a second outside the piece, `unavailable` no browser or no Blender. */
  pieceFrame?(id: string, t: number): Observable<Blob>;
  /** One frame (a PNG) of a description of a 3D piece that is not saved, drawn by Blender on the server's CPU: `refused` names each fault by its place in the JSON, `unavailable` is no Blender. */
  sceneFrame?(id: string, piece: string, input: SceneFrameInput): Observable<Blob>;
  /** The `.glb` models and the pictures of their textures kept with piece `id`, by name. Only a server that lists `blender-models` has it; a call to one that does not is `unavailable`. */
  pieceModels?(id: string): Observable<readonly PieceModelFile[]>;
  /** Keeps a `.glb` or a picture with the piece: `refused` is a file that is not usable or a name not accepted, `busy` a name that exists or a render in progress. It never replaces a file. */
  uploadPieceModel?(id: string, name: string, file: Blob): Observable<void>;
  /** Removes a file of the piece: `busy` while a render runs or when a saved 3D piece of the script places it (the server's words name the piece), `missing` when it is not there. */
  deletePieceModel?(id: string, name: string): Observable<void>;
  /** Copies a model of the library (`<pack>/<model>`) into the piece, with the pictures it needs; `busy` for another file of that name or a render in progress. */
  addPieceModel?(id: string, from: string, name?: string): Observable<PieceModelCopy>;
  /** The videos piece `id` keeps to put behind its pieces, by name, each with the pieces of the saved script that play it. Only a server that lists `video-track` has it; a call to one that does not is `unavailable`. */
  pieceBackgrounds?(id: string): Observable<readonly PieceClip[]>;
  /** Copies the video of a finished generation (`generation:<id>`) into the piece as a background of its own. `busy` for a name that exists, a generation that is not done or a render or proposal in progress; `refused` for a generation with no video; `missing` for one that is not there. */
  addPieceBackground?(id: string, from: string, name?: string): Observable<PieceClipMade>;
  /** Keeps an uploaded video (`.mp4`, `.mov`, `.webm`, `.mkv`) with the piece; `adult` says it is for adults (the piece becomes one). It never replaces a file (`busy`); `refused` is a body that is not a video, a name that is not accepted or, with `code` `content_not_allowed`, a server that keeps no adult content. */
  uploadPieceBackground?(id: string, name: string, file: Blob, options?: { readonly adult?: boolean }): Observable<PieceClipMade>;
  /** Removes a background of the piece: `busy` while a saved piece plays it (the server's words name the pieces) or a render or proposal runs, `missing` when it is not there. */
  deletePieceBackground?(id: string, name: string): Observable<void>;
  /** The address to play a background in a `<video>` (the dashboard adds its ticket). Reads nothing. */
  backgroundUrl?(id: string, name: string): string;
  /** The address of one PNG strip of `count` pictures (2 to 60) of a clip, each `height` pixels high (16 to 240), to draw it in the lane of the track (the dashboard adds its ticket). Reads nothing. */
  clipThumbsUrl?(id: string, name: string, count: number, height: number): string;
  /** The address of one picture of a clip at second `t` of the file, `width` pixels wide (32 to 1920) (the dashboard adds its ticket). Reads nothing. */
  clipFrameUrl?(id: string, name: string, t: number, width?: number): string;
  /**
   * Cuts the item `item` of the track in two where the song is at `at`. The server applies it to the script it has **saved** and answers the script as saved: the editor saves first. `refused` is a cut outside
   * the item or a script that would not be valid (the script is untouched), `missing` an unknown item, `busy` a render or a proposal in progress. Only a server that lists `video-track` has it.
   */
  splitVideoItem?(id: string, item: string, at: number, ids?: readonly [string, string]): Observable<Script>;
  /** Joins two items that touch, play the same clip at the same speed and take up the file where the first stops; answers the script as saved. Fails like `splitVideoItem`. */
  joinVideoItems?(id: string, first: string, second: string): Observable<Script>;
  /** The ways this machine can make a clip, the available ones first as the server lists them. Empty when the server offers none. */
  clipOptions?(): Observable<readonly ClipOption[]>;
  /**
   * Makes a clip for one piece with the generation API and keeps it in the piece: it starts a generation with the piece's length, follows it (`queued`, `running` with its progress), copies the
   * video into the piece (`copying`) and ends with `done` and the clip's name. Unsubscribing stops following it, not the generation. `refused` is what the generation API refuses (the option, the
   * duration, adult content), `other` a generation that ends `failed`, with the server's reason; the copy can be refused like `addPieceBackground`.
   */
  makePieceClip?(id: string, input: MakeClipInput): Observable<MakeClipStep>;
  /**
   * Plans a whole animation from one sentence: the song's brief, the animation's choices and the parts worth having, checked against the catalog. It makes nothing on the server and can
   * take minutes on a CPU (two assistant calls). Only a server that lists `plan` in its catalog's `features` has it; a call to one that does not is `unavailable`. `refused` is an
   * empty or over-long sentence, an unknown provider, a consent not given or the model's refusal, `busy` is a run in progress, `unavailable` is no assistant.
   */
  plan(input: PlanInput): Observable<AssistedPlan>;
  /**
   * Hears when each word is sung and rebuilds the song map (and the script, if nobody edited it). It can take a third of the
   * song's length: the call stays open until the server answers with the piece.
   */
  transcribe(id: string, options?: { readonly separate?: Separate }): Observable<PieceDetail>;
  /**
   * Moves words of the song map by hand and answers the piece with its map, its sections and, when the server rebuilt it, its script.
   * It is saved at once. A move that crosses a neighbour or leaves the song fails `refused` with the server's reason; a run in progress, `busy`.
   */
  moveWords(id: string, moves: readonly WordMove[]): Observable<PieceDetail>;
  /** Finds the shots of a reference again, and reads them unless `read` is `false`; answers the reference as it is now (`breakdownState` `pending`): follow it with `reference`. */
  breakdownReference(id: string, read?: boolean): Observable<Reference>;
  /** Starts the drawing; emits the forecast. */
  render(id: string): Observable<Estimate>;
  /** The references, newest first; emits again whenever one is added, changes or goes away, and while one is analysing. */
  references(): Observable<readonly Reference[]>;
  /** One page of the references, newest first; `state` keeps the ones that are `analysing`, `ready` or `failed`; the search is over the title. */
  referencesPage(query: PageRequest & { readonly state?: string }): Observable<Page<Reference>>;
  /** One reference with its analysis. */
  reference(id: string): Observable<Reference>;
  /** Adds a reference from an address or a video file; it comes back `analysing`. */
  addReference(input: ReferenceInput): Observable<Reference>;
  editReference(id: string, patch: ReferencePatch): Observable<Reference>;
  /** Removes a reference, stopping its analysis if it is running. */
  removeReference(id: string): Observable<void>;
  /** The part drafts, newest first; emits again whenever one is added, changes or goes away, and while one is being written. */
  drafts(): Observable<readonly Draft[]>;
  /** One page of the part drafts, newest first; `state` keeps the ones that are `writing`, `ready` or `failed`; `kind` keeps the scene drafts a piece's batch writes (`scene`) or the drafts of a part (`part`). */
  draftsPage(query: PageRequest & { readonly state?: string; readonly kind?: 'scene' | 'part' }): Observable<Page<Draft>>;
  /** One draft with its manifest and fragment. */
  draft(id: string): Observable<Draft>;
  /** Asks for a part; the draft comes back `writing`. */
  askDraft(input: DraftInput): Observable<Draft>;
  /** Replaces the manifest and the fragment; a refusal lists the problems and changes nothing. */
  saveDraft(id: string, text: DraftText): Observable<Draft>;
  /**
   * Makes a draft from a manifest and a fragment, with no assistant: it is checked like a saved text, so it comes back `ready` or `failed`
   * with its problems and both texts (to be fixed with `saveDraft`). Refused when a part of the catalog already has the name. From there it is
   * a draft like any other: preview, edit, approve, delete.
   */
  createDraftFromText(text: DraftText): Observable<Draft>;
  /** Another attempt on a failed draft. */
  retryDraft(id: string): Observable<Draft>;
  /** Adds the part of a ready draft to the catalog and deletes the draft; emits the part as the catalog lists it. Every later `catalog()` has it. */
  approveDraft(id: string): Observable<Part>;
  /**
   * The manifest and the fragment of a part, the user's or one that comes with the program (the server reads both). Fails with `missing` for a
   * part that does not exist, for a name that is not a valid one and, in memory, for one that comes with the program: the caller draws a
   * placeholder then.
   */
  partText(name: string): Observable<PartText>;
  /**
   * The pages of a piece as the server builds them, for the saved design and script or for the ones given (which replace them for this call;
   * nothing is saved). Fails with `refused` and the server's reason when one of them is not valid. Only a server adapter has it: where it is
   * missing the editor builds the pages itself.
   */
  previewPages?(id: string, input?: { readonly design?: Design; readonly script?: Script; readonly scenes?: readonly string[] }): Observable<PiecePreview>;
  /**
   * Replaces the manifest and the fragment of an approved part of the user's, checked like an approval; the manifest keeps the part's name. A
   * refusal lists the problems and changes nothing (`refused`); a part that comes with the program is `busy`, one that does not exist is `missing`.
   * Emits the part as the catalog lists it, and every later `catalog()` and `partText()` has the change.
   */
  replacePart(name: string, text: DraftText): Observable<Part>;
  /**
   * Deletes an approved part of the user's. A part that a piece's script (main part, extra or layer item) or a style uses is `busy`, and the
   * reason names them, unless `force`; one that comes with the program is `busy` always. Nothing is changed in what used it.
   */
  removePart(name: string, force?: boolean): Observable<void>;
  /** Removes a draft, stopping its writing. */
  removeDraft(id: string): Observable<void>;
  /**
   * Keeps a part of the user's at once from its manifest and fragment, with no draft and no assistant: it is checked like an approval. Refused (`refused`) with the
   * problems, one to a line, and nothing is kept; `busy` when the catalog already has a part of that name (one of the user's or one that comes with the program);
   * `unavailable` with no browser. Emits the part as the catalog lists it, and every later `catalog()` has it.
   */
  createPart(text: DraftText): Observable<Part>;
  /** The characters (`character`) or the backgrounds (`background`) of the library, the program's and the person's, each with its `source`. */
  libraryItems(kind: 'character'): Observable<readonly LibraryCharacter[]>;
  libraryItems(kind: 'background'): Observable<readonly LibraryItem[]>;
  libraryItems(kind: LibraryKind): Observable<readonly (LibraryItem | LibraryCharacter)[]>;
  /** One page of the characters or of the backgrounds of the library; the search is over the name and the description. */
  libraryPage(kind: LibraryKind, query: PageRequest): Observable<Page<LibraryItem | LibraryCharacter>>;
  /** One page of the parts of the catalog; `source: 'user'` keeps the user's own, `kind: 'vector'` only the parts drawn in the vector editor (the server counts only them); the search is over the name and the description. */
  partsPage(query: PageRequest & { readonly source?: 'user' | 'builtin'; readonly kind?: 'vector' }): Observable<Page<Part>>;
  /** One item with the text of its drawings. `missing` when there is none of that name. */
  libraryItem(kind: LibraryKind, name: string): Observable<LibraryItemDetail>;
  /**
   * Adds an item of the person's. The server checks the drawings (no script, `foreignObject` or event handler, nothing loaded from outside, every file named by the
   * manifest): `refused` with the problems one to a line changes nothing; `busy` is a name the library already has. A later `catalog()` has it.
   */
  addLibraryItem(kind: LibraryKind, input: LibraryItemInput): Observable<LibraryItemDetail>;
  /** Replaces an item of the person's (the manifest keeps the name). One that comes with the program is `refused` (the server says `403`), one that does not exist is `missing`. */
  replaceLibraryItem(kind: LibraryKind, name: string, input: LibraryItemInput): Observable<LibraryItemDetail>;
  /** Deletes an item of the person's; one that comes with the program is `refused`, one that does not exist is `missing`. */
  removeLibraryItem(kind: LibraryKind, name: string): Observable<void>;
  /** Deletes the record of a learning, never the style or the part drafts it made. A learning that is still running is `busy`. */
  removeLearning(id: string): Observable<void>;
  /**
   * Changes the title, client, prompt, world, hook or device of a piece: only the fields given change, `null` clears one that can be cleared. `refused` names a value that is not
   * valid, `busy` is a proposal being written, `missing` a piece that is gone. Emits the piece as it is now.
   */
  editPiece(id: string, patch: PiecePatch): Observable<PieceDetail>;
  /** The presets (the styles a piece can start from), newest first. */
  presets(): Observable<readonly Preset[]>;
  /** One page of the styles made from references, newest first; the search is over the name. */
  presetsPage(query: PageRequest): Observable<Page<Preset>>;
  preset(id: string): Observable<Preset>;
  /** Makes a preset from a ready reference. */
  makePreset(referenceId: string, name?: string): Observable<Preset>;
  /** Replaces a preset; emits what the server saved. */
  savePreset(id: string, preset: PresetInput): Observable<Preset>;
  removePreset(id: string): Observable<void>;
  /**
   * Asks the server to learn from a ready reference: it proposes one style and up to three part drafts that differ from what exists. The learning comes back
   * `running` (or the one that already was); nothing it makes enters the catalog by itself. A reference that is not ready is `busy`, an unknown strictness `refused`.
   */
  learn(referenceId: string, strictness?: Strictness): Observable<Learning>;
  /** One learning with what it kept, discarded and skipped; the drafts are read as they are now. */
  learning(id: string): Observable<Learning>;
  /** The learnings, newest first; of one reference when it is given. */
  learnings(referenceId?: string): Observable<readonly Learning[]>;
  /**
   * Starts writing a scene for every script piece (or the ones named): one draft each, one after the other, reported in the piece's `scenes`. It answers at once with
   * the batch. Only a server that lists `scene` in its catalog's `features` has it. `busy` is a proposal, a render, another batch or a run holding the memory a local model needs;
   * `refused` is a script piece that is not in the script or a piece with no script; `unavailable` is no assistant.
   */
  writeScenes(id: string, input?: SceneInput): Observable<SceneBatch>;
  /** The batch each time it changes, starting with the current one, until it is `done`, `cancelled` or `failed`. Unsubscribing stops it. */
  followScenes(id: string): Observable<SceneBatch>;
  /** Stops the batch after the draft it is writing; emits the batch (`cancelled` once the draft is finished). */
  cancelScenes(id: string): Observable<SceneBatch>;
  /**
   * Approves every ready scene of the batch: each becomes a part and the part of its script piece, and the server saves the script. Refused (`refused`, naming the script
   * piece) when the script changed since the batch started; `busy` while the batch is still writing. The caller reloads the piece.
   */
  approveScenes(id: string): Observable<SceneApproval>;
  /** Grades the whole piece (each scene and the piece as a whole) in the background; answers at once with the review `running`. Only a server that lists `review` has it. */
  reviewPiece(id: string): Observable<PieceReview>;
  /** The review each time it changes, starting with the current one, until it is `done` or `failed`. Unsubscribing stops it. */
  followReview(id: string): Observable<PieceReview>;
  /** Cancels and removes the piece. */
  remove(id: string): Observable<void>;
  /**
   * Each change of one piece, starting with its current state, until it finishes (the last emission is `done` or
   * `failed`). Unsubscribing stops it; removing the piece ends it without a further emission.
   */
  follow(id: string): Observable<Piece>;
}
