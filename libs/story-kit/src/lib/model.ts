/** The steps a story goes through, in the order the server asks for them: `next` of every answer says which one to show. */
export const STORY_STEPS = ['story', 'treatment', 'approve-treatment', 'beats', 'approve-beats', 'cast', 'costumes', 'voices', 'prompts', 'project'] as const;
export type StoryStep = (typeof STORY_STEPS)[number];

/** How long the film should be: as long as the story needs, or about `seconds`. */
export type StoryMode = 'narrative' | 'timed';
/** A gender is the one the story says; the server never guesses it from a name, so it may be empty. */
export type Gender = 'female' | 'male' | '';
/** Who says the lines of the film: the voices of the cast (the default) or the video model. */
export type Speech = 'voices' | 'model';

export interface StoryInput {
  text: string;
  mode: StoryMode;
  /** The length asked, with `timed`. */
  seconds: number | null;
  /** The language the characters speak (`es`, `es_ES`, `en`…): it chooses their voices. */
  language: string;
}

/** What the server sends about a thing the library does not draw: kept to send it back as it came when the person edits the thing. */
export type Extra = Readonly<Record<string, unknown>>;

export interface CastMember {
  name: string;
  description: string;
  gender: Gender;
  /** The file of the reference picture; empty while there is none. */
  reference: string;
  /** The image model that drew it. */
  referenceModel: string;
  /** `generated` (by the image model) or `own` (the person sent it); empty while there is no picture. */
  referenceSource: string;
  /** What the person asked to be drawn instead of the description, as the server kept it (absent when nothing was asked). */
  referencePrompt?: string;
  extra: Extra;
}

/** Who wears what, where: a place by name, or from one beat to another. The picture is the `reference` once it is made. */
export interface Costume {
  member: string;
  look: string;
  place: string;
  fromBeat: number | null;
  toBeat: number | null;
  reference: string;
  /** `redrawn` once the picture was made. */
  referenceSource: string;
  extra: Extra;
}

export interface Treatment {
  logline: string;
  /** The look: palette, lens, era, grain… */
  look: Readonly<Record<string, string>>;
  arc: string;
  cast: CastMember[];
  /** The places, by name; a beat points to one by its position. */
  sets: string[];
  costumes: Costume[];
  /** Who wrote it: `director`, `fallback` (a model could not) or `user`. */
  by: string;
  approved: boolean;
  /** The pictures of the cast and the costumes were approved together. */
  castApproved: boolean;
  extra: Extra;
}

export interface DialogueLine {
  who: string;
  text: string;
}

export interface Beat {
  action: string;
  /** The position of the place in `Treatment.sets`. */
  place: number;
  who: string[];
  lines: DialogueLine[];
  /** How long it lasts when nobody speaks in it. */
  seconds: number | null;
  /** What the checks found wrong in it (a speaker who is not there, a line too long, more than four people). */
  review: string[];
  extra: Extra;
}

export interface Plan {
  beats: Beat[];
  approved: boolean;
  by: string;
  /** With `timed`, says when the length of the plan is off the asked one. */
  note: string;
}

/** A scene of the film: one for each clip, so a long line cut at its pauses gives `b01-1`, `b01-2` and a story has more shots than beats. */
export interface Shot {
  scene: string;
  /** The position of the beat it comes from. */
  beat: number;
  part: number;
  place: number;
  placeName: string;
  who: string[];
  action: string;
  lines: DialogueLine[];
  seconds: number;
}

export interface ShotPrompt {
  /** The scene it belongs to (the key it came under). */
  scene: string;
  imagePrompt: string;
  videoPrompt: string;
  camera: string;
  shotSize: string;
  cast: string[];
  /** `director`, `fallback` or `user`. */
  by: string;
  review: string[];
  continuityNote: string;
  /** What the server says about how this shot was written (the fallback says so here); empty when it says nothing. */
  note: string;
  extra: Extra;
}

export interface Score {
  generate: boolean;
  project: string;
  track: string;
  variant: number | null;
  file: string;
  prompt: string;
  /** The run that makes the song, when it is generated. */
  runId: string;
  /** Why there is no music, when it was left out (no music engine here). */
  left: string;
}

/** What a model is writing now in the project. */
export interface Working {
  task: string;
  done: number;
  of: number;
  seconds: number;
}

/** What every route of the story answers: all of it, and `next`, the step to show. */
export interface Story {
  input: StoryInput | null;
  treatment: Treatment | null;
  plan: Plan | null;
  /** The voice each member has, by name. */
  voices: Readonly<Record<string, { voice: string; speaker: number | null }>>;
  prompts: Readonly<Record<string, ShotPrompt>>;
  /** The cloned voices the story names and this machine's library lacks (a package imported from another machine); empty when the server says nothing. */
  missingVoices: string[];
  score: Score | null;
  shots: Shot[];
  /** The length of the film as planned now. */
  seconds: number;
  /** What the checks found wrong in the whole story. */
  faults: string[];
  warnings: string[];
  next: StoryStep;
  working: Working | null;
}

export interface VoiceOption {
  /** `voices/<file>.onnx`. */
  voice: string;
  /** The speaker of a voice that holds several; null for the first (the server leaves the field out). */
  speaker: number | null;
  label: string;
  language: string;
  gender: Gender;
  /** `chatterbox` or `qwen3` for a voice cloned from a clip of the library (`chatbox:<id>@<engine>`); empty for a Piper voice. */
  engine: string;
}

export interface VoiceMember {
  name: string;
  gender: Gender;
  /** Whether the member says any line. */
  speaks: boolean;
  /** The voice they have, if any. */
  voice: { voice: string; speaker: number | null } | null;
  label: string;
  /** Their first line, to listen to the voice with it. */
  sample: string;
}

/** A voice of the catalog that is not installed, with the request that installs it. */
export interface VoiceInstall {
  id: string;
  label: string;
  language: string;
  gender: Gender;
  /** The request that installs it as the server describes it, in words (`POST /api/downloads {"id": …}`); what is sent is the `id`, by `installVoice`. */
  install: string;
}

/** The voices of the cast and the installed voices of the language, apart by the gender their card says. */
export interface StoryVoices {
  language: string;
  members: VoiceMember[];
  offered: { female: VoiceOption[]; male: VoiceOption[]; unspecified: VoiceOption[]; chatbox: VoiceOption[] };
  /** The members who speak and have no voice of the language installed. */
  missing: string[];
  install: VoiceInstall[];
  /** What was chosen and why. */
  notes: string[];
  /** What stops the step: a voice that is not installed, two members with the same voice. */
  faults: string[];
}

/** The service that speaks the cloned voices (Chatbox) as the library reports it: whether it can speak now, why not, where it runs and which engines have their models. */
export interface VoiceService {
  /** It can speak now: it runs and an engine has its models. */
  available: boolean;
  /** Why not, as the server codes it (`not_running`, `no_weights`, `no_service`...); empty when it can. */
  reason: string;
  /** The same in words. */
  detail: string;
  running: boolean;
  /** It runs on the processor (no card had room): slow. */
  onProcessor: boolean;
  engines: { name: string; installed: boolean }[];
}

/** A model the person can write with: one of the built-in provider's installed models, or the text model of another provider. */
export interface WriterOption {
  provider: string;
  /** The provider's name, for the first combo. */
  name: string;
  model: string;
  /** It sends the words to another address. */
  remote: boolean;
  /** The size of an installed model, in bytes. */
  sizeBytes?: number;
  /** Whether it fits the memory free now (absent: the server does not say). */
  fits?: boolean;
  /** It would run about 20 times slower on the processor. */
  slowOnCpu?: boolean;
  /** The model used when none is named. */
  isDefault: boolean;
}

/** A download of the server (the install of a voice): `state` ends as `succeeded`, `failed` or `cancelled`. */
export interface VoiceDownload {
  id: string;
  state: 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled';
  name: string;
  bytes: number;
  /** Zero while the size is not known. */
  total: number;
  /** Why it failed. */
  error: string;
}

export interface FilmShot {
  scene: string;
  /** The position of the beat, counted from 1. */
  beat: number;
  place: string;
  who: string[];
  start: number;
  end: number;
}

/** The film as the server makes it, or would make it with `dryRun`. */
export interface Film {
  id: string;
  scenes: number;
  seconds: number;
  warnings: string[];
  /** Why the score was left out, if it was. */
  scoreLeftOut: string;
  /** The file of the score put in the sources, empty when there is none. */
  score: string;
  subtitles: boolean;
  /** It was only checked: nothing was made. */
  dryRun: boolean;
  shots: FilmShot[];
}

/** What is asked to make the film. A field left out is not sent, and the server uses its own choice (the voices of the cast, the best installed model). */
export interface FilmRequest {
  dryRun?: boolean;
  subtitles?: boolean;
  lipsync?: boolean;
  speech?: Speech;
  imageModel?: string;
  retouchEngine?: string;
}

/** A model that moves the pictures (an entry of `video` in `GET /api/generation/options`, its tiers joined). */
export interface AnimationEngine {
  /** What `defaults.animate.engine` of the project says: `ltx-2.3`, `minimax-h3`. */
  id: string;
  name: string;
  /** Some tier of it can be used now. */
  available: boolean;
  /** It makes its own sound. */
  audio: boolean;
  /** The server fills in the model files of this engine when the project names none; with the others the files are written in the project. */
  completed: boolean;
  /** How long a clip is, in seconds (the longest tier). */
  clipSeconds: number;
}

/** A song of the library the score can be taken from. */
export interface SongOption {
  /** The project that holds it, its track and its variant: what `ScoreChoice` names. */
  project: string;
  track: string;
  variant: number;
  title: string;
  /** Seconds, when the library knows it. */
  seconds?: number;
}

/** The story the person gives, to have the director write the treatment. */
export interface StoryText {
  text: string;
  mode: StoryMode;
  seconds?: number;
  language: string;
  idea?: string;
  provider?: string;
  model?: string;
}

/** The model that writes, when the person chose one. */
export interface Writer {
  provider?: string;
  model?: string;
}

export interface DrawOptions {
  prompt?: string;
  seed?: number;
  /** The `id` of an entry of `image_models` of the generation options. */
  model?: string;
}

/** An image model the server can draw a member of the cast with (an entry of `image_models` of the generation options that draws from a text alone). */
export interface ImageModel {
  id: string;
  name: string;
  /** False when it cannot run now; `reason` says why. */
  available: boolean;
  reason?: string;
  /** The model does not draw adult pictures. */
  noAdult: boolean;
}

export interface PromptsOptions extends Writer {
  onlyMissing?: boolean;
  onlyReview?: boolean;
}

export interface PromptEdit {
  imagePrompt?: string;
  videoPrompt?: string;
  camera?: string;
  shotSize?: string;
  cast?: string[];
}

/** The music of the film: one of four. */
export type ScoreChoice = { generate: true } | { project: string; track: string; variant?: number } | { file: string } | { none: true };

/** The voice a person chose for a member. */
export interface VoiceChoice {
  voice: string;
  speaker?: number;
}
