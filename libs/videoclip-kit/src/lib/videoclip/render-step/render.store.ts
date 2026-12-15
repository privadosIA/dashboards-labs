import { Injectable, computed, inject, signal } from '@angular/core';
import { BusyService } from '@lab/busy-ui';
import type { Observable, Subscription } from 'rxjs';
import { tap } from 'rxjs';

import { finished, type CacheFreed, type CacheFreedAll, type Estimate, type Gpu, type GpuPlan, type GpuPlanChoice, type LyricsResult, type LyricsFrom, type PieceLyrics, type ProjectScenes, type RunProgress, type SongPiece } from '../../port/model';
import { VideoclipFailed } from '../../port/port';
import { LanguageService } from '../../core/language';
import { textsFor } from '../../core/texts';
import { VIDEOCLIP } from '../../port/tokens';
import { VideoclipStore } from '../videoclip.store';

const failedWith = (e: unknown): VideoclipFailed => (e instanceof VideoclipFailed ? e : new VideoclipFailed('unreachable', 0, String(e)));

/** What the Render step knows of one project: its scenes, the estimate, the run, the pieces of the song and the cache. The server is the only record. */
@Injectable()
export class RenderStore {
  private readonly port = inject(VIDEOCLIP);
  private readonly clip = inject(VideoclipStore);
  private readonly busyService = inject(BusyService);
  private readonly texts = textsFor(inject(LanguageService).lang);

  readonly project = signal('');
  readonly opened = signal<ProjectScenes | null>(null);
  readonly busy = signal<string | null>(null);
  readonly failure = signal<VideoclipFailed | null>(null);
  readonly estimate = signal<Estimate | null>(null);
  /** The server's words when it refused the estimate (the project does not validate), or null. */
  readonly estimateRefused = signal<string | null>(null);
  readonly run = signal<RunProgress | null>(null);
  readonly pieces = signal<readonly SongPiece[]>([]);
  readonly clipsUsed = signal(false);
  /** The piece the clips went into. */
  readonly usedIn = signal('');
  readonly cacheBytes = signal<number | null>(null);
  readonly freed = signal<CacheFreed | null>(null);
  readonly freedAll = signal<CacheFreedAll | null>(null);
  readonly saved = signal(false);
  /** What the lyrics of the project are after the last time they were put (null: not asked yet). */
  readonly lyrics = signal<LyricsResult | null>(null);
  /** The words of the song were heard from this card (the source they were heard on, when the server says it); null: not asked. */
  readonly wordsHeard = signal<{ source?: string } | null>(null);
  /** Why the lyrics could not be put (the server's words), or null. */
  readonly lyricsFailure = signal<VideoclipFailed | null>(null);
  /** The graphics cards of the machine, read once; empty when the server does not say. */
  readonly gpus = signal<readonly Gpu[]>([]);
  private gpusRead = false;
  /** How the cards share the work of a run, as the person chose it (empty: Automatic, the server decides). */
  readonly planChoice = signal<GpuPlanChoice>('');
  /** What the server says a run would get with that choice; null when it does not say (an older server, or an error): the run is never blocked by it. */
  readonly plan = signal<GpuPlan | null>(null);
  private planAsked = 0;
  /** The models the assistant let go of the last time it was asked to (null: not asked yet). */
  readonly assistantFreed = signal<readonly string[] | null>(null);

  readonly scenes = computed(() => this.opened()?.scenes ?? []);
  readonly running = computed(() => {
    const r = this.run();
    return r !== null && !finished(r.state);
  });
  /** The video of a finished run, as an address a `<video>` can play. */
  readonly videoUrl = computed(() => {
    const r = this.run();
    return r?.state === 'succeeded' && r.artifact ? this.port.fileUrl(this.project(), r.artifact) : '';
  });

  private watching: Subscription | null = null;

  /** The address of a file of the project (a picture of its sources, the video). */
  fileOf(path: string): string {
    return this.port.fileUrl(this.project(), path);
  }

  /** One call at a time: `busy` while it runs, its refusal kept as it came. */
  private go<T>(name: string, call: Observable<T>, done: (answer: T) => void): void {
    this.busy.set(name);
    this.failure.set(null);
    call.subscribe({
      next: (answer) => {
        done(answer);
        this.busy.set(null);
      },
      error: (e: unknown) => {
        this.failure.set(failedWith(e));
        this.busy.set(null);
      },
    });
  }

  clearFailure(): void {
    this.failure.set(null);
  }

  open(project: string): void {
    this.watching?.unsubscribe();
    this.project.set(project);
    this.opened.set(null);
    this.estimate.set(null);
    this.estimateRefused.set(null);
    this.run.set(null);
    this.clipsUsed.set(false);
    this.freed.set(null);
    this.freedAll.set(null);
    this.saved.set(false);
    this.lyrics.set(null);
    this.lyricsFailure.set(null);
    this.wordsHeard.set(null);
    this.plan.set(null);
    this.go('open', this.port.scenes(project), (scenes) => {
      this.opened.set(scenes);
      this.measure();
      this.loadPlan();
      const song = this.clip.song();
      if (song) this.port.piecesOf(song).subscribe({ next: (p) => this.pieces.set(p), error: () => this.pieces.set([]) });
    });
  }

  private measure(): void {
    this.port.cacheBytes(this.project()).subscribe({ next: (n) => this.cacheBytes.set(n), error: () => this.cacheBytes.set(null) });
  }

  /** Saves a changed definition and reads the scenes again; a refusal keeps every line of the server's message and the scenes as they were. */
  save(yaml: string): void {
    this.saved.set(false);
    this.go('save', this.port.saveScenes(this.project(), yaml), () => {
      this.saved.set(true);
      this.go('open', this.port.scenes(this.project()), (scenes) => this.opened.set(scenes));
    });
  }

  askEstimate(): void {
    const yaml = this.opened()?.yaml;
    if (yaml === undefined) return;
    this.estimateRefused.set(null);
    this.go('estimate', this.port.estimate(this.project(), yaml).pipe(tap({ error: (e: unknown) => this.estimateRefused.set(failedWith(e).message) })), (e) => this.estimate.set(e));
  }

  /** Puts, changes or takes away the lyrics of the project; the scenes and the cache stay, and the next run only draws the words again. */
  setLyrics(lyrics: PieceLyrics, pieces: Readonly<Record<number, PieceLyrics>>, from: LyricsFrom): void {
    this.lyrics.set(null);
    this.lyricsFailure.set(null);
    this.putLyrics(lyrics, pieces, from, false);
  }

  /**
   * Puts the lyrics. When the server says no words were heard in the song (the piece that held them was deleted, or they never were), the words are heard first, once, and the lyrics are put again: the
   * person does not have to know the order. The refusal of anything else is said in the card, in the server's words, not among the lines of the scenes.
   */
  private putLyrics(lyrics: PieceLyrics, pieces: Readonly<Record<number, PieceLyrics>>, from: LyricsFrom, heardNow: boolean): void {
    this.busy.set('lyrics');
    this.port.setLyrics(this.project(), lyrics, pieces, from).subscribe({
      next: (done) => {
        this.lyrics.set(done);
        this.busy.set(null);
        // The config of the project has (or has lost) its subtitles: it is read again, so the card says what the project has now.
        this.port.scenes(this.project()).subscribe({ next: (scenes) => this.opened.set(scenes), error: () => undefined });
      },
      error: (e: unknown) => {
        const failed = failedWith(e);
        if (!heardNow && from === 'project' && lyrics !== 'none' && /no words were heard/i.test(failed.message)) {
          this.hearThen(() => this.putLyrics(lyrics, pieces, from, true));
          return;
        }
        this.lyricsFailure.set(failed);
        this.busy.set(null);
      },
    });
  }

  /** Hears the words of the song, without cutting it again: the lyrics of a videoclip can then be worked out from the pieces of the project and these words. It takes about a minute. */
  hearWords(): void {
    this.lyricsFailure.set(null);
    this.hearThen(undefined);
  }

  private hearThen(then: (() => void) | undefined): void {
    const song = this.clip.song();
    if (!song) return;
    this.wordsHeard.set(null);
    this.busy.set('lyrics');
    // A minute long and nothing else to do meanwhile: a blocking job of the busy layer, with what is going on and a way out.
    this.busyService.run({ label: this.texts.busy.hearWords, cancel: { kind: 'abort', then: () => this.busy.set(null) }, expectedSeconds: 70 }, this.port.hearWords(song)).subscribe({
      next: (heard) => {
        this.wordsHeard.set({ ...(heard.source ? { source: heard.source } : {}) });
        if (then) then();
        else this.busy.set(null);
      },
      error: (e: unknown) => {
        this.lyricsFailure.set(failedWith(e));
        this.busy.set(null);
      },
    });
  }

  /** Reads the graphics cards once, so the run can be given one, several or all. */
  loadGpus(): void {
    if (this.gpusRead) return;
    this.gpusRead = true;
    this.port.gpus().subscribe((all) => this.gpus.set(all));
  }

  /** Chooses how the cards share the work, and asks the server what that would give. */
  choosePlan(choice: GpuPlanChoice): void {
    this.planChoice.set(choice);
    this.loadPlan();
  }

  /** Reads what a run would get now. A late answer for another project or another choice is dropped, and a failure leaves no plan and no message. */
  loadPlan(): void {
    const project = this.project();
    if (!project) return;
    const asked = ++this.planAsked;
    this.port.gpuPlan(project, this.planChoice()).subscribe({
      next: (plan) => {
        if (asked === this.planAsked) this.plan.set(plan);
      },
      error: () => {
        if (asked === this.planAsked) this.plan.set(null);
      },
    });
  }

  /** Asks the assistant to let go of the models it keeps in memory, which a run needs for itself. */
  freeAssistant(): void {
    this.go('assistant', this.port.freeAssistantMemory(), (names) => this.assistantFreed.set(names));
  }

  /** Launches the run on the cards named (`0,1`), or on the ones the server picks when none is, sharing the work as chosen. */
  start(gpu?: string, then?: (runId: string) => void): void {
    this.go('run', this.port.startRun(this.project(), gpu, this.planChoice()), (id) => {
      this.run.set({ id, state: 'queued', scenes: [] });
      then?.(id);
      this.watching?.unsubscribe();
      this.watching = this.port.watchRun(id).subscribe({
        next: (r) => this.run.set(r),
        error: (e: unknown) => this.failure.set(failedWith(e)),
        complete: () => {
          this.measure();
          this.loadPlan();
        },
      });
    });
  }

  useClips(piece: string, replace: boolean): void {
    this.clipsUsed.set(false);
    this.go('clips', this.port.useClips(piece, this.project(), replace), () => {
      this.usedIn.set(piece);
      this.clipsUsed.set(true);
    });
  }

  freeCache(unused: boolean): void {
    this.freed.set(null);
    this.go('free', this.port.freeCache(this.project(), unused), (f) => {
      this.freed.set(f);
      this.cacheBytes.set(f.cacheBytes);
    });
  }

  freeAllCache(): void {
    this.freedAll.set(null);
    this.go('free', this.port.freeAllCache(false), (f) => {
      this.freedAll.set(f);
      this.measure();
    });
  }

  close(): void {
    this.watching?.unsubscribe();
  }
}
