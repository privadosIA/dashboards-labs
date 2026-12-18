import { ApiError, type ApiClient } from '@lab/api-client';
import { Observable, catchError, forkJoin, map, of, switchMap, throwError } from 'rxjs';

import type { AnimationEngine, Beat, DrawOptions, Film, FilmRequest, ImageModel, PromptEdit, PromptsOptions, ScoreChoice, Story, StoryText, StoryVoices, Treatment, VoiceChoice, VoiceDownload, SongOption, VoiceService, Writer, WriterOption } from './model';
import { StoryFailed, type FailureKind, type StoryPort } from './port';
import { beatBody, toDownload, toFilm, toStory, toRunId, toSongs, toVoiceService, toVoices, toWriters, treatmentBody } from './server.mapping';
import { setYamlPath } from './yaml';

/** What the adapter uses of the API client. The contract describes most answers of the story as "an object", so they are read as JSON and typed in `server.mapping`. */
export type StoryApi = Pick<ApiClient, 'get' | 'post' | 'put' | 'delete' | 'urlOf' | 'getBlobAt' | 'postBlob'>;

type Loose = (path: string, options?: { path?: Record<string, unknown>; query?: Record<string, unknown>; body?: unknown }) => Observable<unknown>;

const MAX_PICTURE = 10 * 1024 * 1024;
const MAX_PREVIEW = 600;
const PICTURE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

const ROOT = '/api/projects/{id}/story';
const TREATMENT = `${ROOT}/treatment`;
const BEATS = `${ROOT}/beats`;
const VOICES = `${ROOT}/voices`;
const REFERENCE = `${ROOT}/cast/{name}/reference`;
const COSTUMES = `${ROOT}/costumes`;
const APPROVE_CAST = `${ROOT}/cast/approve`;
const PROMPTS = `${ROOT}/prompts`;
const PROMPT = `${ROOT}/prompts/{scene}`;
const REWRITE = `${ROOT}/prompts/{scene}/rewrite`;
const SCORE = `${ROOT}/score`;
const FILM = `${ROOT}/project`;

const kindOf = (status: number): FailureKind =>
  status === 409 ? 'busy' : status === 400 || status === 422 ? 'refused' : status === 404 ? 'missing' : status === 413 ? 'tooBig' : status === 503 ? 'unavailable' : 'failed';

/** The server's refusal as the screens read it: its own words, with what kind of refusal it was. */
export function failure(e: unknown): StoryFailed {
  if (e instanceof StoryFailed) return e;
  if (e instanceof ApiError) return new StoryFailed(kindOf(e.status), e.status, e.message);
  return new StoryFailed('failed', 0, e instanceof Error ? e.message : String(e));
}

/** The fields of a body that were given: an option left out is not sent. */
function given(o: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(o)) if (v !== undefined) out[k] = v;
  return out;
}

const writer = (w: Writer | undefined) => given({ provider: w?.provider, model: w?.model });

export class ServerStory implements StoryPort {
  constructor(private readonly api: StoryApi) {}

  private call(method: 'get' | 'post' | 'put' | 'delete', path: string, project: string, extra: { body?: unknown; path?: Record<string, unknown> } = {}): Observable<unknown> {
    const run = this.api[method] as unknown as Loose;
    return run.call(this.api, path, { path: { id: project, ...extra.path }, ...(extra.body !== undefined ? { body: extra.body } : {}) }).pipe(catchError((e) => throwError(() => failure(e))));
  }

  private story(method: 'get' | 'post' | 'put', path: string, project: string, extra?: { body?: unknown; path?: Record<string, unknown> }): Observable<Story> {
    return this.call(method, path, project, extra).pipe(map(toStory));
  }

  private voices(method: 'get' | 'post' | 'put', project: string, body?: unknown): Observable<StoryVoices> {
    return this.call(method, VOICES, project, body !== undefined ? { body } : {}).pipe(map(toVoices));
  }

  load(project: string): Observable<Story> {
    return this.story('get', ROOT, project);
  }

  deleteStory(project: string): Observable<void> {
    return this.call('delete', ROOT, project).pipe(map(() => undefined));
  }

  give(project: string, story: StoryText): Observable<Story> {
    return this.story('post', ROOT, project, { body: given({ text: story.text, mode: story.mode, seconds: story.seconds, language: story.language, idea: story.idea, provider: story.provider, model: story.model }) });
  }

  saveTreatment(project: string, treatment: Treatment): Observable<Story> {
    return this.story('put', TREATMENT, project, { body: treatmentBody(treatment) });
  }

  writeBeats(project: string, w?: Writer): Observable<Story> {
    return this.story('post', BEATS, project, { body: writer(w) });
  }

  saveBeats(project: string, beats: readonly Beat[], approved?: boolean): Observable<Story> {
    return this.story('put', BEATS, project, { body: given({ beats: beats.map(beatBody), approved }) });
  }

  loadVoices(project: string): Observable<StoryVoices> {
    return this.voices('get', project);
  }

  giveVoices(project: string): Observable<StoryVoices> {
    return this.voices('post', project);
  }

  saveVoices(project: string, voices: Readonly<Record<string, VoiceChoice>>): Observable<StoryVoices> {
    const body: Record<string, unknown> = {};
    for (const [member, v] of Object.entries(voices)) body[member] = given({ voice: v.voice, speaker: v.speaker });
    return this.voices('put', project, { voices: body });
  }

  previewVoice(text: string, voice: string, speaker?: number | null): Observable<string> {
    const run = this.api.postBlob as unknown as (path: string, options: { body: unknown }) => Observable<{ body: Blob }>;
    // the server reads up to 600 characters: a longer line is cut at the last space before them
    const said = text.length > MAX_PREVIEW ? text.slice(0, MAX_PREVIEW).replace(/\s+\S*$/, '') || text.slice(0, MAX_PREVIEW) : text;
    return run.call(this.api, '/api/tts/preview', { body: given({ text: said, voice, speaker: speaker ?? undefined }) }).pipe(
      map(({ body }) => URL.createObjectURL(body)),
      catchError((e) => throwError(() => failure(e))),
    );
  }

  installVoice(id: string): Observable<VoiceDownload> {
    const run = this.api.post as unknown as Loose;
    return run.call(this.api, '/api/downloads', { body: { id } }).pipe(map(toDownload), catchError((e) => throwError(() => failure(e))));
  }

  writers(): Observable<WriterOption[]> {
    const read = this.api.get as unknown as Loose;
    const providers = read.call(this.api, '/api/providers').pipe(catchError(() => of({})));
    const installed = read.call(this.api, '/api/assist/models').pipe(catchError(() => of({})));
    return forkJoin([providers, installed]).pipe(map(([p, i]) => toWriters(p, i)));
  }

  loadVoiceService(): Observable<VoiceService> {
    const run = this.api.get as unknown as Loose;
    return run.call(this.api, '/api/voices/chatbox').pipe(map(toVoiceService), catchError((e) => throwError(() => failure(e))));
  }

  startVoiceService(): Observable<VoiceService> {
    const start = this.api.post as unknown as Loose;
    return start.call(this.api, '/api/music/engines/{engine}/start', { path: { engine: 'chatbox' }, body: {} }).pipe(
      switchMap(() => this.loadVoiceService()),
      catchError((e) => throwError(() => failure(e))),
    );
  }

  stopVoiceService(): Observable<VoiceService> {
    const stop = this.api.post as unknown as Loose;
    return stop.call(this.api, '/api/music/engines/{engine}/stop', { path: { engine: 'chatbox' }, body: {} }).pipe(
      switchMap(() => this.loadVoiceService()),
      catchError((e) => throwError(() => failure(e))),
    );
  }

  voiceDownload(id: string): Observable<VoiceDownload> {
    const run = this.api.get as unknown as Loose;
    return run.call(this.api, '/api/downloads/{id}', { path: { id } }).pipe(map(toDownload), catchError((e) => throwError(() => failure(e))));
  }

  drawReference(project: string, member: string, options: DrawOptions = {}): Observable<Story> {
    return this.story('post', REFERENCE, project, { path: { name: member }, body: given({ prompt: options.prompt, seed: options.seed, model: options.model }) });
  }

  uploadReference(project: string, member: string, file: Blob): Observable<Story> {
    if (!PICTURE_TYPES.includes(file.type)) return throwError(() => new StoryFailed('refused', 0, 'the picture must be a png, jpeg or webp'));
    if (file.size > MAX_PICTURE) return throwError(() => new StoryFailed('tooBig', 0, 'the picture is over 10 MB'));
    return this.story('put', REFERENCE, project, { path: { name: member }, body: file });
  }

  makeCostumes(project: string): Observable<Story> {
    return this.story('post', COSTUMES, project);
  }

  approveCast(project: string): Observable<Story> {
    return this.story('post', APPROVE_CAST, project);
  }

  writePrompts(project: string, options: PromptsOptions = {}): Observable<Story> {
    return this.story('post', PROMPTS, project, { body: given({ only_missing: options.onlyMissing, only_review: options.onlyReview, ...writer(options) }) });
  }

  savePrompt(project: string, scene: string, edit: PromptEdit): Observable<Story> {
    return this.story('put', PROMPT, project, { path: { scene }, body: given({ image_prompt: edit.imagePrompt, video_prompt: edit.videoPrompt, camera: edit.camera, shot_size: edit.shotSize, cast: edit.cast }) });
  }

  rewritePrompt(project: string, scene: string, instruction: string, w?: Writer): Observable<Story> {
    return this.story('post', REWRITE, project, { path: { scene }, body: { instruction, ...writer(w) } });
  }

  chooseScore(project: string, choice: ScoreChoice, w?: Writer): Observable<Story> {
    return this.story('post', SCORE, project, { body: { ...choice, ...writer(w) } });
  }

  makeFilm(project: string, request: FilmRequest = {}): Observable<Film> {
    const body = given({ dry_run: request.dryRun, subtitles: request.subtitles, lipsync: request.lipsync, speech: request.speech, image_model: request.imageModel, retouch_engine: request.retouchEngine });
    return this.call('post', FILM, project, { body }).pipe(map(toFilm));
  }

  animationEngines(): Observable<AnimationEngine[]> {
    type Tier = { engine?: string; available?: boolean; clip_seconds?: number; audio?: boolean };
    const names: Record<string, string> = { 'ltx-2.3': 'LTX 2.3', 'minimax-h3': 'MiniMax H3', wan: 'Wan', animatediff: 'AnimateDiff' };
    const read = this.api.get as unknown as Loose;
    return read.call(this.api, '/api/generation/options').pipe(
      map((o) => {
        const byEngine = new Map<string, Tier[]>();
        for (const t of (o as { video?: Tier[] }).video ?? []) if (t.engine && t.engine !== 'blender') byEngine.set(t.engine, [...(byEngine.get(t.engine) ?? []), t]);
        return [...byEngine].map(([id, tiers]): AnimationEngine => ({
          id,
          name: names[id] ?? id,
          available: tiers.some((t) => t.available !== false),
          audio: tiers.some((t) => t.audio === true),
          completed: ['ltx-2.3', 'minimax-h3'].includes(id),
          clipSeconds: Math.max(...tiers.map((t) => t.clip_seconds ?? 0)),
        }));
      }),
      catchError(() => of<AnimationEngine[]>([])),
    );
  }

  setAnimationEngine(project: string, engine: string): Observable<void> {
    const get = this.api.get as unknown as Loose;
    const put = this.api.put as unknown as Loose;
    return get.call(this.api, '/api/projects/{id}/config', { path: { id: project } }).pipe(
      switchMap((raw) => {
        const yaml = setYamlPath(String((raw as { yaml?: unknown }).yaml ?? ''), 'defaults.animate.engine', engine);
        return put.call(this.api, '/api/projects/{id}/config', { path: { id: project }, body: { yaml } });
      }),
      map(() => undefined),
      catchError((e) => throwError(() => failure(e))),
    );
  }

  songs(): Observable<SongOption[]> {
    const read = this.api.get as unknown as Loose;
    return read.call(this.api, '/api/library/songs', { query: { sort: 'title', limit: 200 } }).pipe(map(toSongs), catchError(() => of<SongOption[]>([])));
  }

  startRun(project: string): Observable<string> {
    return this.call('post', '/api/projects/{id}/runs', project, { body: {} }).pipe(map(toRunId));
  }

  referenceUrl(project: string, member: string, version?: number): string {
    return this.api.urlOf(`/api/projects/${encodeURIComponent(project)}/story/cast/${encodeURIComponent(member)}/reference${version === undefined ? '' : `?v=${version}`}`);
  }

  costumeUrl(project: string, file: string): string {
    return this.api.urlOf(`/api/projects/${encodeURIComponent(project)}/story/costumes/${encodeURIComponent(file)}`);
  }

  /** The server takes the token on these routes and no ticket, so the picture is read with it and shown from an object address. */
  referencePicture(project: string, member: string, version?: number): Observable<string> {
    return this.picture(`/api/projects/${encodeURIComponent(project)}/story/cast/${encodeURIComponent(member)}/reference${version === undefined ? '' : `?v=${version}`}`);
  }

  costumePicture(project: string, file: string): Observable<string> {
    return this.picture(`/api/projects/${encodeURIComponent(project)}/story/costumes/${encodeURIComponent(file)}`);
  }

  private picture(address: string): Observable<string> {
    return this.api.getBlobAt(address).pipe(
      map(({ body }) => URL.createObjectURL(body)),
      catchError((e) => throwError(() => failure(e))),
    );
  }

  imageModels(): Observable<ImageModel[]> {
    type Raw = { id: string; name?: string; available?: boolean; reason?: string; text_to_image?: boolean; no_adult?: boolean };
    const get = this.api.get as unknown as Loose;
    return get.call(this.api, '/api/generation/options').pipe(
      map((o) =>
        ((o as { image_models?: Raw[] }).image_models ?? [])
          .filter((m) => m.text_to_image === true)
          .map((m): ImageModel => ({ id: m.id, name: m.name || m.id, available: m.available !== false, ...(m.reason ? { reason: m.reason } : {}), noAdult: m.no_adult === true })),
      ),
      catchError(() => of<ImageModel[]>([])),
    );
  }
}
