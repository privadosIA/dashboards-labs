import type { Observable } from 'rxjs';

import type { Beat, DrawOptions, Film, ImageModel, FilmRequest, PromptEdit, PromptsOptions, ScoreChoice, Story, StoryText, StoryVoices, Treatment, VoiceChoice, VoiceDownload, AnimationEngine, SongOption, VoiceService, Writer, WriterOption } from './model';

/**
 * What kind of refusal it was, read from the status:
 * `busy` (409: a model is writing in the project, a run is queued or active, something is not approved yet), `refused` (400 and 422: the story, the project or the
 * request cannot be done, and the server says why), `missing` (404), `tooBig` (413), `unavailable` (503: no model can write or draw it now) and `failed` (the rest,
 * and a server that cannot be reached).
 */
export type FailureKind = 'busy' | 'refused' | 'missing' | 'tooBig' | 'unavailable' | 'failed';

/**
 * The server refused or could not do something of the story. `message` is the server's own sentence, untouched: the server gives no machine-readable reason, so a screen
 * that wants to explain more reads its own condition (what is installed, what was asked) and shows this sentence under its own words.
 */
export class StoryFailed extends Error {
  constructor(
    readonly kind: FailureKind,
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'StoryFailed';
  }
}

/** The story of a video project, made into a film step by step. Every operation but the three said apart answers the whole story, with `next`. */
export interface StoryPort {
  /** The story and the step it is at. */
  load(project: string): Observable<Story>;
  /** Gives the story and has the director write the treatment (it starts unapproved). */
  give(project: string, story: StoryText): Observable<Story>;
  /** Saves the treatment as the person edited it; `treatment.approved` says whether they accept it. */
  saveTreatment(project: string, treatment: Treatment): Observable<Story>;
  /** Throws the whole story away so the project has none (`DELETE …/story`: the text, the treatment, the beats, the voices, the prompts and the score; what the film already made stays). */
  deleteStory(project: string): Observable<void>;
  /** Has the director write the beats from the approved treatment. */
  writeBeats(project: string, writer?: Writer): Observable<Story>;
  /** Saves the beats as the person edited them, approved or not. */
  saveBeats(project: string, beats: readonly Beat[], approved?: boolean): Observable<Story>;

  /** The voices of the cast and the installed ones (this answers the voices, not the story). */
  loadVoices(project: string): Observable<StoryVoices>;
  /** Gives each member who speaks a voice. */
  giveVoices(project: string): Observable<StoryVoices>;
  /** The person's own choice, by member. */
  saveVoices(project: string, voices: Readonly<Record<string, VoiceChoice>>): Observable<StoryVoices>;

  /** A line read aloud with an installed voice (`POST /api/tts/preview`, read with the token): an address a screen can play (an object URL: whoever asks revokes it). */
  previewVoice(text: string, voice: string, speaker?: number | null): Observable<string>;
  /** Starts the download that installs a voice of the catalog (`POST /api/downloads {id}`). */
  installVoice(id: string): Observable<VoiceDownload>;
  /** Where a download stands now (`GET /api/downloads/{id}`); the caller asks again until it ends. */
  voiceDownload(id: string): Observable<VoiceDownload>;

  /** The models the person can write with, for the combos of who writes (`GET /api/providers`, `GET /api/assist/models`); a read that fails gives an empty list. */
  writers(): Observable<WriterOption[]>;

  /** The voice service of the cloned voices as the library reports it (`GET /api/voices/chatbox`: it reads a folder and starts nothing, so it can be read again). */
  loadVoiceService(): Observable<VoiceService>;
  /** Starts the voice service (`POST /api/music/engines/chatbox/start`, `202`) and answers its state read again: it may still be starting, so the caller reads it until it can speak. The server never starts it by itself. */
  startVoiceService(): Observable<VoiceService>;
  /** Stops the voice service (`POST /api/music/engines/chatbox/stop`) and answers its state read again. */
  stopVoiceService(): Observable<VoiceService>;

  /** Draws the reference picture of a member. */
  drawReference(project: string, member: string, options?: DrawOptions): Observable<Story>;
  /** Uses the person's own picture (png, jpeg or webp, up to 10 MB) as the reference. */
  uploadReference(project: string, member: string, file: Blob): Observable<Story>;
  /** Makes the picture of each costume. */
  makeCostumes(project: string): Observable<Story>;
  /** The person looked at the cast and the costumes and accepts them. */
  approveCast(project: string): Observable<Story>;

  /** Writes the prompts of the shots. */
  writePrompts(project: string, options?: PromptsOptions): Observable<Story>;
  savePrompt(project: string, scene: string, edit: PromptEdit): Observable<Story>;
  /** Asks for another prompt for a shot, with what to change ("closer on her face"). */
  rewritePrompt(project: string, scene: string, instruction: string, writer?: Writer): Observable<Story>;

  /** The music: generate it, use a song of a project, use a file, or none. */
  chooseScore(project: string, choice: ScoreChoice, writer?: Writer): Observable<Story>;

  /** The models that can move the pictures, from the generation options; a read that fails gives an empty list. */
  animationEngines(): Observable<AnimationEngine[]>;

  /** Writes the animation engine in the project's configuration (`defaults.animate.engine`), keeping the rest: the film made is an ordinary video project and the story call has no field for it. */
  setAnimationEngine(project: string, engine: string): Observable<void>;

  /** The songs of the library, for the score (`GET /api/library/songs`); a read that fails gives an empty list. */
  songs(): Observable<SongOption[]>;

  /** Starts the run of the project (`POST /api/projects/{id}/runs`) and answers its id. */
  startRun(project: string): Observable<string>;

  /** Makes the project into the film, or with `dryRun` only checks it and answers it. */
  makeFilm(project: string, request?: FilmRequest): Observable<Film>;

  /** The address of the reference picture of a member, to download it; `version` is any number that changes when the picture does. Reads nothing and carries no token. */
  referenceUrl(project: string, member: string, version?: number): string;
  /** The address of a costume picture (`file` is the `reference` of the costume). Reads nothing and carries no token. */
  costumeUrl(project: string, file: string): string;
  /** The reference picture of a member, read with the token and answered as an address a screen can show (an object URL: whoever asks revokes it). `missing` when there is none. */
  referencePicture(project: string, member: string, version?: number): Observable<string>;
  /** The picture of a costume (`file` is its `reference`), read the same way. */
  costumePicture(project: string, file: string): Observable<string>;
  /** The image models that draw from a text alone, for the choice of a drawing; none when the server says nothing or cannot be read (the card then draws as the server chooses). */
  imageModels(): Observable<ImageModel[]>;
}
