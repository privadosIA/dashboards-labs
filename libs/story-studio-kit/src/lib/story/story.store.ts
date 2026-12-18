import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { BusyService } from '@lab/busy-ui';
import { STORY, StoryFailed, type AnimationEngine, type Beat, type DrawOptions, type Film, type FilmRequest, type ImageModel, type ScoreChoice, type SongOption, type PromptEdit, type PromptsOptions, type Story, type StoryText, type StoryVoices, type Treatment, type VoiceChoice, type VoiceDownload, type VoiceService, type Writer, type WriterOption } from '@lab/story-kit';
import { finalize, of, switchMap, tap, type Observable } from 'rxjs';

import { LanguageService } from '../core/language';
import { textsFor } from '../core/texts';

/** What the page is doing that holds it: the director writing, the treatment being saved or approved. */
export type Job = 'give' | 'save' | 'approve' | 'beats' | 'saveBeats' | 'approveBeats' | 'draw' | 'own' | 'costumes' | 'approveCast' | 'voices' | 'saveVoices' | 'prompts' | 'savePrompt' | 'rewrite' | 'score' | 'check' | 'film' | 'sendRun' | 'startOver';

/** How often the story is read again while a model is writing in the project. */
export const POLL_MS = 2000;
/** How often the download that installs a voice is read again. */
export const INSTALL_POLL_MS = 2000;
/** How many times the voice service is read while it starts (a minute at the install pace). */
const SERVICE_POLLS = 30;

const failureOf = (e: unknown): StoryFailed => (e instanceof StoryFailed ? e : new StoryFailed('failed', 0, e instanceof Error ? e.message : String(e)));

/**
 * The story of one project as the page holds it: the answer of the server, whole, and nothing else of it. Every call replaces the story with what the server answers, so the
 * page never shows what it knew before; a refusal is kept as it came; the calls that last are blocking jobs of the busy layer (the server cannot stop them, so the veil offers
 * *Stop waiting*); and while a model is writing the story is read again until it ends. The pictures of the cast and of the costumes are read with the token and kept as object
 * addresses that the store revokes when a picture is replaced, a member goes, the story is thrown away or the page closes.
 */
@Injectable()
export class StoryStore {
  private readonly port = inject(STORY);
  private readonly busyService = inject(BusyService);
  private readonly texts = textsFor(inject(LanguageService).lang);

  readonly project = signal('');
  readonly status = signal<'loading' | 'ready' | 'failed'>('loading');
  readonly story = signal<Story | null>(null);
  /** The last refusal, with the server's own sentence. */
  readonly failure = signal<StoryFailed | null>(null);
  readonly busy = signal<Job | null>(null);
  /** The person stopped waiting: what the page shows is what the server held when it was read again. */
  readonly stopped = signal(false);
  /** What a model is writing now in the project, when one is. */
  readonly working = computed(() => this.story()?.working ?? null);
  /** A second write is not offered while a model writes or the page waits for one. */
  readonly canWrite = computed(() => this.busy() === null && this.working() === null);

  /** The member whose picture is being drawn or saved now, for the card to say so. */
  readonly drawing = signal<string | null>(null);
  /** The image models that can draw a member; read once, when the step asks. */
  readonly imageModels = signal<readonly ImageModel[]>([]);
  /** The address of each picture, by `cast/<member>` and `costume/<file>`; empty when the server has none to give (it could not be read). */
  private readonly pictures = signal<ReadonlyMap<string, string>>(new Map());

  /** The voices of the cast and the installed ones, as the step Voices holds them (they are not part of the story's answer); null until the step reads them. */
  readonly voices = signal<StoryVoices | null>(null);
  /** What the server chose and why: only after it chose, until the step is read again. */
  readonly voiceNotes = signal<readonly string[]>([]);
  /** The member whose line is playing or being read now. */
  readonly listening = signal<string | null>(null);
  /** Why a voice could not be played, by member. */
  readonly listenFailure = signal<{ member: string; text: string } | null>(null);
  /** The installs of voices in this page, by the id of the catalog entry: running while the download goes, with the server's reason when it failed. */
  readonly installs = signal<Readonly<Record<string, VoiceDownload | { state: 'starting' }>>>({});
  /** The step the last job belongs to when it is Voices or Prompts: it stays open after the job (the server then asks for the next one) so the person reads the result before going on. */
  readonly holdStep = signal<'voices' | 'prompts' | null>(null);
  /** What can write (the providers and their models, from the server); empty until read, and empty for a server that lists none. */
  readonly writerCatalog = signal<readonly WriterOption[]>([]);
  private writersRead = false;

  /** Reads what can write, once, so the combos of who writes have their providers and models from the start. */
  loadWriters(): void {
    if (this.writersRead) return;
    this.writersRead = true;
    this.port.writers().subscribe({ next: (all) => this.writerCatalog.set(all), error: () => undefined });
  }

  /** The songs of the library the score can be taken from; empty until the step Film reads them. */
  readonly songs = signal<readonly SongOption[]>([]);
  private songsRead = false;
  /** The last check of the film (a dry run): what the film would be, until the person makes it or changes an option. */
  readonly filmCheck = signal<Film | null>(null);
  /** The film as it was made in this page. */
  readonly film = signal<Film | null>(null);
  /** The run the film was sent to. */
  readonly runId = signal<string | null>(null);

  /** Reads the songs of the library, once. */
  loadSongs(): void {
    if (this.songsRead) return;
    this.songsRead = true;
    this.port.songs().subscribe({ next: (all) => this.songs.set(all), error: () => undefined });
  }

  /** Chooses the music under the dialogue; a generated one is written by the writer chosen (empty: the routed one). */
  chooseScore(choice: ScoreChoice, writer?: Writer): void {
    this.film.set(null);
    this.filmCheck.set(null);
    this.run('score', this.port.chooseScore(this.project(), choice, writer));
  }

  /** Checks the film without making it (a dry run): what it would be, with its warnings. */
  checkFilm(request: FilmRequest): void {
    this.filmCheck.set(null);
    this.runCall('check', this.port.makeFilm(this.project(), { ...request, dryRun: true }), (f) => this.filmCheck.set(f));
  }

  /** The models that can move the pictures; empty until the step Film reads them. */
  readonly animationEngines = signal<readonly AnimationEngine[]>([]);
  private enginesRead = false;

  /** Reads the animation engines, once. */
  loadAnimationEngines(): void {
    if (this.enginesRead) return;
    this.enginesRead = true;
    this.port.animationEngines().subscribe({ next: (all) => this.animationEngines.set(all), error: () => undefined });
  }

  /** The person accepted the summary of the check: the film is made and sent to the Run at once, with the animation engine written in the project when one was chosen. */
  makeAndSend(request: FilmRequest, engine?: string): void {
    this.runCall(
      'film',
      this.port.makeFilm(this.project(), { ...request, dryRun: false }).pipe(
        tap((f) => {
          this.film.set(f);
          this.filmCheck.set(null);
          this.runId.set(null);
        }),
        switchMap(() => this.sending(engine)),
      ),
      (id) => this.runId.set(id),
    );
  }

  /** The person cancelled the summary of the check. */
  clearCheck(): void {
    this.filmCheck.set(null);
  }

  /** Sends the film made to the Run again (after a refusal): the engine is written first when one was chosen. */
  sendToRun(engine?: string): void {
    this.runCall('sendRun', this.sending(engine), (id) => this.runId.set(id));
  }

  private sending(engine?: string): Observable<string> {
    const set = engine ? this.port.setAnimationEngine(this.project(), engine) : of(undefined);
    return set.pipe(switchMap(() => this.port.startRun(this.project())));
  }

  /** The voice service of the cloned voices as the library reports it; null until read (the step reads it when a member uses a cloned voice). */
  readonly voiceService = signal<VoiceService | null>(null);
  /** The start of the voice service: `starting` while it goes, the server's reason when it failed. */
  readonly serviceStart = signal<'idle' | 'starting' | { failed: string }>('idle');
  /** The cloned voices the story names that this machine lacks. */
  readonly missingVoices = computed(() => this.story()?.missingVoices ?? []);
  /** The shot whose prompts are being saved or rewritten now, for the card to say so. */
  readonly shotBusy = signal<string | null>(null);

  private timer: ReturnType<typeof setTimeout> | null = null;
  private player: HTMLAudioElement | null = null;
  private playing: string | null = null;
  private readonly installTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private modelsRead = false;
  /** What each picture was asked for: the file that names it and how many times it was drawn here (the server may reuse a name). */
  private readonly wanted = new Map<string, string>();
  private readonly versions = new Map<string, number>();

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.stopPolling();
      this.revokeAll();
      this.stopListening();
      for (const timer of this.installTimers.values()) clearTimeout(timer);
      this.installTimers.clear();
    });
  }

  /** The address that shows the reference picture of a member: none while there is no picture or it is being read, empty when it could not be. */
  referenceSrc(member: string): string | null {
    return this.pictures().get(`cast/${member}`) ?? null;
  }

  /** The address that shows the picture of a costume (`file` is its `reference`). */
  costumeSrc(file: string): string | null {
    return this.pictures().get(`costume/${file}`) ?? null;
  }

  /** Reads the image models the server can draw with, once. */
  readImageModels(): void {
    if (this.modelsRead) return;
    this.modelsRead = true;
    this.port.imageModels().subscribe((models) => this.imageModels.set(models));
  }

  /** Opens the story of a project: reads it. */
  open(project: string): void {
    this.stopPolling();
    this.project.set(project);
    this.status.set('loading');
    this.story.set(null);
    this.failure.set(null);
    this.stopped.set(false);
    this.busy.set(null);
    this.drawing.set(null);
    this.voices.set(null);
    this.voiceNotes.set([]);
    this.voiceService.set(null);
    this.serviceStart.set('idle');
    this.filmCheck.set(null);
    this.film.set(null);
    this.runId.set(null);
    this.holdStep.set(null);
    this.stopListening();
    this.revokeAll();
    this.read(true);
  }

  reload(): void {
    this.status.set('loading');
    this.failure.set(null);
    this.read(true);
  }

  clearFailure(): void {
    this.failure.set(null);
  }

  /** Gives the story and has the director write the treatment. */
  give(story: StoryText): void {
    this.run('give', this.port.give(this.project(), story));
  }

  /** Saves the treatment as the person left it (its `approved` is whatever it was: saving does not approve). */
  saveTreatment(treatment: Treatment): void {
    this.run('save', this.port.saveTreatment(this.project(), treatment));
  }

  /** Saves the treatment as the person left it and approves it. */
  approveTreatment(treatment: Treatment): void {
    this.run('approve', this.port.saveTreatment(this.project(), { ...treatment, approved: true }));
  }

  /** Has the director write the scenes from the approved treatment, with the model that was chosen (none: the routed one). */
  writeBeats(writer?: Writer): void {
    this.run('beats', this.port.writeBeats(this.project(), writer));
  }

  /** Saves the scenes as the person left them; `approved` is what the plan already had (saving does not approve). */
  saveBeats(beats: readonly Beat[], approved: boolean): void {
    this.run('saveBeats', this.port.saveBeats(this.project(), beats, approved));
  }

  /** Saves the scenes as the person left them and approves them. */
  approveBeats(beats: readonly Beat[]): void {
    this.run('approveBeats', this.port.saveBeats(this.project(), beats, true));
  }

  /** Draws the picture of a member (`options` has only what the person filled in). */
  drawReference(member: string, options: DrawOptions = {}): void {
    this.drawing.set(member);
    this.run('draw', this.port.drawReference(this.project(), member, options).pipe(tap(() => this.bump(member)), finalize(() => this.drawing.set(null))));
  }

  /** Uses the person's own picture of a member; the port refuses before sending what is not a picture or is too big. */
  useOwnPicture(member: string, file: Blob): void {
    this.drawing.set(member);
    this.run('own', this.port.uploadReference(this.project(), member, file).pipe(tap(() => this.bump(member)), finalize(() => this.drawing.set(null))));
  }

  /** Has the server make the picture of each costume (the ones already made are kept). */
  makeCostumes(): void {
    this.run('costumes', this.port.makeCostumes(this.project()));
  }

  /** The person looked at the cast and the costumes and accepts them. */
  approveCast(): void {
    this.run('approveCast', this.port.approveCast(this.project()));
  }

  /** Reads the voices of the cast and the installed ones (the step Voices asks when it opens, and after an install). */
  loadVoices(): void {
    this.port.loadVoices(this.project()).subscribe({
      next: (v) => this.voices.set(v),
      error: (e: unknown) => this.failure.set(failureOf(e)),
    });
  }

  /** Reads the state of the voice service (it starts nothing); a refusal leaves it unknown. */
  loadVoiceService(): void {
    this.port.loadVoiceService().subscribe({ next: (s) => this.voiceService.set(s), error: () => undefined });
  }

  /** Starts the voice service as a background job with its own state (no veil), and reads it again. */
  startVoiceService(): void {
    if (this.serviceStart() === 'starting') return;
    this.serviceStart.set('starting');
    this.port.startVoiceService().subscribe({
      next: (s) => this.settleStart(s, 0),
      error: (e: unknown) => this.serviceStart.set({ failed: failureOf(e).message }),
    });
  }

  /** The service answers the start at once and takes seconds to be ready: it is read again until it can speak, up to a minute. */
  private settleStart(s: VoiceService, tries: number): void {
    this.voiceService.set(s);
    if (s.available || tries >= SERVICE_POLLS) {
      this.serviceStart.set('idle');
      return;
    }
    setTimeout(() => {
      if (this.serviceStart() !== 'starting') return;
      this.port.loadVoiceService().subscribe({ next: (n) => this.settleStart(n, tries + 1), error: (e: unknown) => this.serviceStart.set({ failed: failureOf(e).message }) });
    }, INSTALL_POLL_MS);
  }

  /** Stops the voice service. */
  stopVoiceService(): void {
    this.port.stopVoiceService().subscribe({ next: (s) => this.voiceService.set(s), error: (e: unknown) => this.serviceStart.set({ failed: failureOf(e).message }) });
  }

  /** Has the server give each member who speaks a voice; the story is read again so the shots and `next` are the server's. */
  giveVoices(): void {
    this.run('voices', this.port.giveVoices(this.project()).pipe(tap((v) => this.takeVoices(v, true)), switchMap(() => this.port.load(this.project()))));
  }

  /** Saves the voices as the person chose them (the whole map: what was not changed goes as it was). */
  saveVoices(voices: Readonly<Record<string, VoiceChoice>>): void {
    this.run('saveVoices', this.port.saveVoices(this.project(), voices).pipe(tap((v) => this.takeVoices(v, false)), switchMap(() => this.port.load(this.project()))));
  }

  private takeVoices(v: StoryVoices, chosen: boolean): void {
    this.voices.set(v);
    this.voiceNotes.set(chosen ? v.notes : []);
  }

  /** Plays the line of a member with the voice given (the audio is read with the token); another line stops this one. */
  listen(member: string, text: string, voice: string, speaker: number | null): void {
    this.stopListening();
    this.listenFailure.set(null);
    this.listening.set(member);
    this.playing = member;
    this.port.previewVoice(text, voice, speaker).subscribe({
      next: (url) => {
        if (this.playing !== member) {
          URL.revokeObjectURL(url);
          return;
        }
        const audio = new Audio(url);
        this.player = audio;
        const done = () => {
          URL.revokeObjectURL(url);
          if (this.player === audio) {
            this.player = null;
            this.listening.set(null);
            this.playing = null;
          }
        };
        audio.addEventListener('ended', done);
        audio.addEventListener('error', () => {
          this.listenFailure.set({ member, text: this.texts.voices.cannotPlay });
          done();
        });
        audio.play().catch(() => {
          this.listenFailure.set({ member, text: this.texts.voices.cannotPlay });
          done();
        });
      },
      error: (e: unknown) => {
        if (this.playing !== member) return;
        this.listenFailure.set({ member, text: failureOf(e).message });
        this.listening.set(null);
        this.playing = null;
        // a cloned voice refused because the service is stopped: the step says so and offers to start it
        if (voice.startsWith('chatbox:')) this.loadVoiceService();
      },
    });
  }

  /** Stops whatever voice is playing. */
  stopListening(): void {
    this.playing = null;
    this.player?.pause();
    this.player = null;
    this.listening.set(null);
  }

  /** Installs a voice of the catalog and follows its download until it ends; when it ends well the voices are read again. */
  installVoice(id: string): void {
    this.installs.update((i) => ({ ...i, [id]: { state: 'starting' } }));
    this.port.installVoice(id).subscribe({
      next: (d) => this.followInstall(id, d),
      error: (e: unknown) => this.installs.update((i) => ({ ...i, [id]: { id, state: 'failed', name: id, bytes: 0, total: 0, error: failureOf(e).message } })),
    });
  }

  private followInstall(id: string, d: VoiceDownload): void {
    this.installs.update((i) => ({ ...i, [id]: d }));
    if (d.state === 'succeeded') {
      this.installs.update((i) => Object.fromEntries(Object.entries(i).filter(([key]) => key !== id)));
      this.loadVoices();
      return;
    }
    if (d.state === 'failed' || d.state === 'cancelled') return;
    this.installTimers.set(
      id,
      setTimeout(() => {
        this.installTimers.delete(id);
        this.port.voiceDownload(d.id).subscribe({
          next: (next) => this.followInstall(id, next),
          error: (e: unknown) => this.installs.update((i) => ({ ...i, [id]: { ...d, state: 'failed', error: failureOf(e).message } })),
        });
      }, INSTALL_POLL_MS),
    );
  }

  /** Has the director write the prompts of the shots (`onlyMissing`, `onlyReview` limit which; the others are left as they are). */
  writePrompts(options: PromptsOptions = {}): void {
    this.run('prompts', this.port.writePrompts(this.project(), options));
  }

  /** Saves the prompts of one shot as the person left them (only the fields they changed). */
  savePrompt(scene: string, edit: PromptEdit): void {
    this.shotBusy.set(scene);
    this.run('savePrompt', this.port.savePrompt(this.project(), scene, edit).pipe(finalize(() => this.shotBusy.set(null))));
  }

  /** Has the director write one shot again as the person asks. */
  rewritePrompt(scene: string, instruction: string, writer?: Writer): void {
    this.shotBusy.set(scene);
    this.run('rewrite', this.port.rewritePrompt(this.project(), scene, instruction, writer).pipe(finalize(() => this.shotBusy.set(null))));
  }

  /** Throws the whole story away and reads what the server holds then: no story, the step Story. */
  startOver(): void {
    const project = this.project();
    this.run('startOver', this.port.deleteStory(project).pipe(switchMap(() => this.port.load(project))));
  }

  private read(first: boolean): void {
    this.port.load(this.project()).subscribe({
      next: (s) => {
        this.accept(s);
        if (first) this.status.set('ready');
      },
      error: (e: unknown) => {
        this.failure.set(failureOf(e));
        if (first) this.status.set('failed');
      },
    });
  }

  private run(job: Job, call: Observable<Story>): void {
    this.runCall(job, call, (s) => this.accept(s));
  }

  /** A call that holds the page: the veil with its label, the refusal kept as it came, and what comes back given to `then`. */
  private runCall<T>(job: Job, call: Observable<T>, then: (value: T) => void): void {
    this.busy.set(job);
    this.holdStep.set(job === 'voices' || job === 'saveVoices' ? 'voices' : job === 'prompts' || job === 'savePrompt' || job === 'rewrite' ? 'prompts' : null);
    this.failure.set(null);
    this.stopped.set(false);
    this.busyService.run({ label: this.texts.busy[job], cancel: { kind: 'abort', then: () => this.stopWaiting() } }, call).subscribe({
      next: (value) => {
        then(value);
        this.busy.set(null);
      },
      error: (e: unknown) => {
        this.failure.set(failureOf(e));
        this.busy.set(null);
      },
    });
  }

  /** The person stopped waiting: the request is abandoned, the server may still finish it, and what it holds is read again. */
  private stopWaiting(): void {
    this.busy.set(null);
    this.stopped.set(true);
    this.read(false);
  }

  private accept(story: Story): void {
    this.story.set(story);
    this.stopPolling();
    if (story.working) this.timer = setTimeout(() => this.read(false), POLL_MS);
    this.syncPictures(story);
  }

  /** A picture of this member was drawn or sent: ask for it again even if the server kept the file name. */
  private bump(member: string): void {
    this.versions.set(member, (this.versions.get(member) ?? 0) + 1);
  }

  /** Reads the pictures the story names that are not read yet, drops the ones it no longer names. */
  private syncPictures(story: Story): void {
    const project = this.project();
    const want = new Map<string, { token: string; read: () => Observable<string> }>();
    for (const m of story.treatment?.cast ?? []) {
      if (m.reference) want.set(`cast/${m.name}`, { token: `${m.reference}#${this.versions.get(m.name) ?? 0}`, read: () => this.port.referencePicture(project, m.name, this.versions.get(m.name) ?? 0) });
    }
    for (const c of story.treatment?.costumes ?? []) {
      if (c.reference) want.set(`costume/${c.reference}`, { token: c.reference, read: () => this.port.costumePicture(project, c.reference) });
    }
    for (const key of [...this.wanted.keys()]) if (!want.has(key)) this.drop(key);
    for (const [key, { token, read }] of want) {
      if (this.wanted.get(key) === token) continue;
      this.drop(key);
      this.wanted.set(key, token);
      read().subscribe({
        next: (url) => {
          if (this.wanted.get(key) === token) this.put(key, url);
          else URL.revokeObjectURL(url);
        },
        error: () => {
          if (this.wanted.get(key) === token) this.put(key, '');
        },
      });
    }
  }

  private put(key: string, url: string): void {
    this.pictures.update((m) => new Map(m).set(key, url));
  }

  private drop(key: string): void {
    this.wanted.delete(key);
    const url = this.pictures().get(key);
    if (url) URL.revokeObjectURL(url);
    this.pictures.update((m) => {
      const next = new Map(m);
      next.delete(key);
      return next;
    });
  }

  private revokeAll(): void {
    for (const key of [...this.wanted.keys()]) this.drop(key);
    for (const url of this.pictures().values()) if (url) URL.revokeObjectURL(url);
    this.pictures.set(new Map());
    this.versions.clear();
  }

  private stopPolling(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }
}
