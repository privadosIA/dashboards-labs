import { Injectable, computed, inject, signal } from '@angular/core';
import { BusyService, type BusyScopeRef } from '@lab/busy-ui';
import { Observable, throwError, type Subscription } from 'rxjs';

import { LanguageService } from '../core/language';
import { textsFor, type StepId } from '../core/texts';
import type { CastMember, CastModel, Chop, ChopEdit, ChopLineEdit, ChopOptions, ChopPiece, Clip, Direction, DrawOptions, HearSeparate, PieceAudio, ProjectChoices, ProjectPlan, WriterOption, AnimationEngine, SongProject } from '../port/model';
import { VideoclipFailed, type PromptsEdit, type TreatmentEdit, type Writer } from '../port/port';
import { VIDEOCLIP } from '../port/tokens';
import type { SongRef } from '../song/song-ref';
import { entryOf, fingerprint, type HistoryEntry, type HistoryStep } from './chop-history';
import { lineStepOf, retimeStepOf, type LineStep } from './line-history';
import { firstOpen, stepsOf } from './steps';

/** What hearing the words again did: the pieces badged before and after (`null` when the new chop was refused or the song has no piece), where the words come from now and the server's note. */
export interface HearResult {
  before: number;
  after: number | null;
  source?: 'heard' | 'heard-voice';
  note?: string;
  noPiece?: boolean;
  /** The song had no piece to hear its words from: one was made. */
  made?: boolean;
}

const EMPTY: Clip = { chop: null, direction: { treatment: null, prompts: [] } };

/**
 * What one song's videoclip page knows: what the server holds (the chop, the treatment, the prompts), the step that is open, what is running and the
 * server's last refusal in its own words. The server is the only record: reopening the page reads it again.
 */
@Injectable()
export class VideoclipStore {
  private readonly port = inject(VIDEOCLIP);
  private readonly busyService = inject(BusyService);
  private readonly texts = textsFor(inject(LanguageService).lang);

  /** The scope of the window *Adjust this piece* while it is open: the edits it starts veil that window and not the whole application. */
  readonly windowScope = signal<BusyScopeRef | null>(null);
  /** The person stopped waiting for a job: the server may still finish it, so the page says so (and has read what the server holds) until the next job. */
  readonly stopped = signal(false);

  readonly song = signal<SongRef | null>(null);
  readonly status = signal<'loading' | 'ready' | 'failed'>('loading');
  readonly clip = signal<Clip>(EMPTY);
  readonly step = signal<StepId>('chop');
  /** What is running, by name (`chop`, `treatment`…), or null. */
  readonly busy = signal<string | null>(null);
  /** The server's last refusal, shown as it came. */
  readonly failure = signal<VideoclipFailed | null>(null);

  /** Counts what changed in each member's picture, so its address is never the one the browser already has. */
  readonly pictureVersions = signal<Readonly<Record<string, number>>>({});
  /** The cast was approved at some point since the page opened (or the server said so): a cast that is not approved now must be approved again. */
  readonly castWasApproved = signal(false);

  /** The models that can draw a member from a text; empty until read, and when the server does not say (then the cards have no select). */
  readonly castModels = signal<CastModel[]>([]);
  private castModelsRead = false;
  /** What the person typed or chose in each card and has not drawn yet; it never touches the treatment, so it never takes the approval of the cast back. */
  private readonly castDrafts = signal<Readonly<Record<string, { text?: string; model?: string }>>>({});

  /** The project made from the chop in this visit: its name and what it holds. The Render step works on it. */
  readonly made = signal<{ id: string; plan: ProjectPlan; choices?: ProjectChoices } | null>(null);
  /** The piece a step should show when it opens, set by whoever sent the person there (the launch summary); the step takes it once. */
  readonly focusPiece = signal<number | null>(null);

  readonly steps = computed(() => stepsOf(this.clip(), this.made() !== null));
  readonly chop = computed(() => this.clip().chop);
  readonly direction = computed(() => this.clip().direction);
  readonly treatment = computed(() => this.clip().direction.treatment);

  /** Reads the song's videoclip from the server and opens the first step with something left to do. */
  open(song: SongRef): void {
    // A new object each time, so whatever watches the song (the list of its projects) reads again, also when it is the same song opened anew.
    this.song.set({ ...song });
    this.clearHistory();
    this.wordsPiece.set(null);
    this.heard.set(null);
    this.songProjects.set([]);
    this.songProjectsRead.set(false);
    this.load(true);
  }

  reload(): void {
    this.load(false, true);
  }

  /** The options of the chop the page read (when it opened the song or read it anew): the form shows them. An edit, a chop or a hearing reads the chop again but does not refill the form. */
  readonly storedOptions = signal<ChopOptions | null>(null);
  /** Counts the times the page read the song to fill the form from: the step watches it. */
  readonly optionsRead = signal(0);

  private load(chooseStep: boolean, fill = chooseStep): void {
    const song = this.song();
    if (!song) return;
    if (chooseStep) this.status.set('loading');
    this.failure.set(null);
    this.port.load(song).subscribe({
      next: (clip) => {
        this.clip.set(clip);
        if (fill) {
          this.storedOptions.set(clip.chop?.options ?? null);
          this.optionsRead.update((n) => n + 1);
        }
        if (clip.direction.treatment?.castApproved) this.castWasApproved.set(true);
        if (chooseStep) this.step.set(firstOpen(clip));
        this.status.set('ready');
      },
      error: (e: unknown) => {
        this.status.set('failed');
        this.failure.set(e instanceof VideoclipFailed ? e : new VideoclipFailed('unreachable', 0, String(e)));
      },
    });
  }

  go(step: StepId): void {
    this.step.set(step);
  }

  /** Goes to a step on one of its pieces: the step reads `takeFocus()` when it opens. */
  goToPiece(step: StepId, piece: number | null): void {
    this.focusPiece.set(piece);
    this.step.set(step);
  }

  /** The piece to show, once: reading it clears it. */
  takeFocus(): number | null {
    const piece = this.focusPiece();
    if (piece !== null) this.focusPiece.set(null);
    return piece;
  }

  /** The sentence the veil says for a job, by the name it is `busy` under. */
  private labelOf(name: string): string {
    const b = this.texts.busy;
    if (name.startsWith('draw:')) return b.draw(name.slice(5));
    if (name.startsWith('rewrite:')) return b.rewrite(Number(name.slice(8)));
    const named: Record<string, string> = { piece: b.piece, chop: b.chop, hear: b.hear, 'chop-edit': b.edit, treatment: b.treatment, prompts: b.prompts, project: b.project, approve: b.approve, 'delete-project': b.deleteProject, 'start-over': b.startOver, 'link-project': b.linkProject };
    return named[name] ?? b.chop;
  }

  /**
   * Makes a call a **blocking job** of the busy layer: the screen is veiled while it runs, with what is being done and **Stop waiting** (the server cannot stop these calls). Stopping the wait abandons the request, says
   * the server may still finish it and reads what the server holds, so the page never shows what it knew before the job. The `busy` signal stays as the guard of the store.
   */
  private blocking<T>(label: string, call: Observable<T>, scope?: BusyScopeRef | null): Observable<T> {
    this.stopped.set(false);
    return this.busyService.run({ label, ...(scope ? { scope } : {}), cancel: { kind: 'abort', then: () => this.stopWaiting() } }, call);
  }

  /** The job that holds the screen across the steps of *Undo all*, ended when the run ends, fails or is stopped. */
  private undoAllJob: { end(): void } | null = null;

  private stopWaiting(): void {
    this.undoAllJob?.end();
    this.undoAllJob = null;
    this.busy.set(null);
    this.stopped.set(true);
    this.load(false);
  }

  /** Runs one call: it is `busy` while it runs, its refusal is kept as it came and `done` gets the answer. */
  private run<T>(name: string, call: Observable<T>, done: (answer: T) => void): void {
    this.busy.set(name);
    this.failure.set(null);
    this.blocking(this.labelOf(name), call).subscribe({
      next: (answer) => {
        done(answer);
        this.busy.set(null);
      },
      error: (e: unknown) => {
        this.failure.set(e instanceof VideoclipFailed ? e : new VideoclipFailed('unreachable', 0, String(e)));
        this.busy.set(null);
      },
    });
  }

  /** What was said after a piece that lost its song was dealt with (deleted, or a new one made); empty when nothing was. */
  readonly songLostNote = signal<'deleted' | 'made' | null>(null);

  /** The piece that lost its song, when the last refusal was that. */
  readonly lostPiece = computed(() => {
    const f = this.failure();
    return f?.kind === 'songLost' && f.piece ? f.piece : null;
  });

  /** Deletes the piece that lost its song (the caller asked first). Its words are then heard from another piece, or from a new one the server makes. */
  deleteLostPiece(): void {
    const id = this.lostPiece();
    if (!id) return;
    this.busy.set('piece');
    this.blocking(this.texts.busy.piece, this.port.deleteVideoclip(id)).subscribe({
      next: () => undefined,
      error: (e: unknown) => {
        this.failure.set(e instanceof VideoclipFailed ? e : new VideoclipFailed('unreachable', 0, String(e)));
        this.busy.set(null);
      },
      complete: () => {
        if (this.wordsPiece() === id) this.wordsPiece.set(null);
        this.failure.set(null);
        this.songLostNote.set('deleted');
        this.busy.set(null);
      },
    });
  }

  /** Makes a new piece from the song and hears the words from it next; the piece that lost its song stays. */
  makeNewPiece(): void {
    const song = this.song();
    if (!song || !this.lostPiece()) return;
    this.busy.set('piece');
    this.blocking(this.texts.busy.piece, this.port.makeVideoclip(song)).subscribe({
      next: (made) => this.wordsPiece.set(made.id),
      error: (e: unknown) => {
        this.failure.set(e instanceof VideoclipFailed ? e : new VideoclipFailed('unreachable', 0, String(e)));
        this.busy.set(null);
      },
      complete: () => {
        this.failure.set(null);
        this.songLostNote.set('made');
        this.busy.set(null);
      },
    });
  }

  clearFailure(): void {
    this.failure.set(null);
  }

  /** The direction the server answered replaces what the page knew of it. */
  private direct(direction: Direction): void {
    this.clip.update((c) => ({ ...c, direction }));
    if (direction.treatment?.castApproved) this.castWasApproved.set(true);
  }

  private touch(member: string): void {
    this.pictureVersions.update((v) => ({ ...v, [member]: (v[member] ?? 0) + 1 }));
  }

  /** What each member's picture is shown from: read with the token, so it is an address the page made, and read again after each change. */
  readonly pictureSources = signal<Readonly<Record<string, string>>>({});
  private readonly pictureLoaded = new Map<string, string>();

  /** Reads a member's picture unless this version of it is already read (or being read). */
  loadPicture(member: string): void {
    const song = this.song();
    if (!song) return;
    const version = this.pictureVersions()[member] ?? 0;
    const key = `${song.project}/${song.track}/${song.variant}/${version}`;
    if (this.pictureLoaded.get(member) === key) return;
    this.pictureLoaded.set(member, key);
    this.port.referencePicture(song, member, version).subscribe({
      next: (src) => {
        const old = this.pictureSources()[member];
        this.pictureSources.update((s) => ({ ...s, [member]: src }));
        if (old?.startsWith('blob:')) URL.revokeObjectURL(old);
      },
      error: () => this.pictureLoaded.delete(member),
    });
  }

  /** The projects made from the chop of this song, as the server lists them; empty until read. */
  readonly songProjects = signal<readonly SongProject[]>([]);
  readonly songProjectsRead = signal(false);
  /** The video projects that no song lists yet, to be linked to this one; empty until read. */
  readonly candidateProjects = signal<readonly SongProject[]>([]);

  /** Reads the projects that could be linked to this song. */
  loadCandidateProjects(): void {
    this.port.candidateProjects().subscribe((all) => this.candidateProjects.set(all));
  }

  /** Links a project made before to this song: it says it in its config and the song lists it. */
  linkProject(id: string): void {
    const song = this.song();
    if (!song || this.busy() !== null) return;
    this.busy.set('link-project');
    this.blocking(this.texts.busy.linkProject, this.port.linkProject(id, song)).subscribe({
      next: () => undefined,
      error: (e: unknown) => {
        this.failure.set(e instanceof VideoclipFailed ? e : new VideoclipFailed('unreachable', 0, String(e)));
        this.busy.set(null);
      },
      complete: () => {
        this.busy.set(null);
        this.loadSongProjects();
        this.loadCandidateProjects();
      },
    });
  }

  /** A project the Render step is to open (the list of projects of the song asked for it): the step takes it and clears it. */
  readonly renderTarget = signal('');

  /** Reads the projects made from this song again. */
  loadSongProjects(): void {
    const song = this.song();
    if (!song) return;
    this.port.projectsOfSong(song).subscribe((all) => {
      this.songProjects.set(all);
      this.songProjectsRead.set(true);
    });
  }

  /** Opens a project of the song in the Render step. */
  openInRender(id: string): void {
    this.renderTarget.set(id);
    this.step.set('render');
  }

  /** Deletes a project of the song's list (the caller asked first); the song, its chop and its direction stay. */
  deleteSongProject(id: string): void {
    if (this.busy() !== null) return;
    this.busy.set('delete-project');
    this.blocking(this.texts.busy.deleteProject, this.port.deleteProject(id)).subscribe({
      next: () => undefined,
      error: (e: unknown) => {
        this.failure.set(e instanceof VideoclipFailed ? e : new VideoclipFailed('unreachable', 0, String(e)));
        this.busy.set(null);
      },
      complete: () => {
        if (this.made()?.id === id) this.made.set(null);
        this.busy.set(null);
        this.loadSongProjects();
      },
    });
  }

  /** The animation engines and what a clip of each takes; empty until read. */
  readonly animationEngines = signal<readonly AnimationEngine[]>([]);
  private enginesRead = false;

  loadAnimationEngines(): void {
    if (this.enginesRead) return;
    this.enginesRead = true;
    this.port.animationEngines().subscribe((all) => this.animationEngines.set(all));
  }

  /** What the prompts can be written with (provider and model, from the server's catalog); empty until read. */
  readonly writerCatalog = signal<readonly WriterOption[]>([]);
  private writerCatalogRead = false;

  /** Reads what the prompts can be written with, once, so the combos have their providers and models from the start. */
  loadWriterCatalog(): void {
    if (this.writerCatalogRead) return;
    this.writerCatalogRead = true;
    this.port.writers().subscribe((all) => this.writerCatalog.set(all));
  }

  /** Reads the models the cards can draw with, once. */
  loadCastModels(): void {
    if (this.castModelsRead) return;
    this.castModelsRead = true;
    this.port.castModels().subscribe((models) => this.castModels.set(models));
  }

  /** What the box of a card shows: what was typed, else the text the server kept, else the member's description. */
  castText(member: CastMember): string {
    return this.castDrafts()[member.name]?.text ?? member.referencePrompt ?? member.description;
  }

  /** What the select of a card shows (`''` is Automatic): what was chosen, else the model that drew the picture, so that drawing again keeps it. */
  castModel(member: CastMember): string {
    return this.castDrafts()[member.name]?.model ?? member.referenceModel ?? '';
  }

  setCastText(member: string, text: string): void {
    this.castDrafts.update((d) => ({ ...d, [member]: { ...d[member], text } }));
  }

  setCastModel(member: string, model: string): void {
    this.castDrafts.update((d) => ({ ...d, [member]: { ...d[member], model } }));
  }

  /** Only what the person changed: the text when it differs from what the server would use (`''` makes it forget the kept one), the model when one is chosen and listed. */
  private drawOptions(m: CastMember): DrawOptions {
    const options: DrawOptions = {};
    const typed = this.castDrafts()[m.name]?.text;
    const start = m.referencePrompt ?? m.description;
    if (typed !== undefined && typed.trim() !== start.trim()) options.prompt = typed.trim() === '' || (typed.trim() === m.description.trim() && m.referencePrompt) ? '' : typed.trim();
    const model = this.castModel(m);
    if (model && this.castModels().some((c) => c.id === model)) options.model = model;
    return options;
  }

  drawPicture(member: string): void {
    const song = this.song();
    const m = this.treatment()?.cast.find((c) => c.name === member);
    if (song && m)
      this.run(`draw:${member}`, this.port.drawReference(song, member, this.drawOptions(m)), (d) => {
        this.castDrafts.update(({ [member]: _drawn, ...rest }) => rest);
        this.touch(member);
        this.direct(d);
      });
  }

  uploadPicture(member: string, file: Blob): void {
    const song = this.song();
    if (song)
      this.run(`draw:${member}`, this.port.uploadReference(song, member, file), (d) => {
        this.touch(member);
        this.direct(d);
      });
  }

  approveCast(): void {
    const song = this.song();
    if (song) this.run('approve', this.port.approveCast(song), (d) => this.direct(d));
  }

  chopSong(options: ChopOptions): void {
    const song = this.song();
    if (!song) return;
    this.heard.set(null);
    this.clearHistory();
    this.run<Chop>('chop', this.port.chop(song, options), (chop) => {
      // The answer names the piece the chop read its words from; the files read afterwards do not.
      this.wordsPiece.set(chop.wordsPiece ?? null);
      this.storedOptions.set(chop.options ?? null); // a form made again later starts from this chop, but a live one is not refilled
      // A new chop keeps the prompts of the pieces that did not move: the server decides, so it is read again.
      this.load(false);
    });
  }

  /** Where the sound of a piece of the chop is, to play it (`null` when it has none or there is no song open). */
  pieceAudio(piece: ChopPiece): PieceAudio | null {
    const song = this.song();
    return song ? this.port.pieceAudio(song, piece) : null;
  }

  /** The music-motion piece the chop reads its words from, when the page knows it (a chop's answer or a hearing names it); empty after the page is opened again. */
  readonly wordsPiece = signal<string | null>(null);
  /** The pieces of the chop badged as not sung as written. */
  readonly badged = computed(() => this.chop()?.pieces.filter((p) => p.doubtful).length ?? 0);
  /** What the last hearing of the words did, for the Chop step to say. */
  readonly heard = signal<HearResult | null>(null);

  /**
   * Hears the words of the song again and chops it again with `options` and the cuts made by hand kept. The hearing and the chop are one job (`busy` is `hear`): the answer of
   * the chop is what `heard` counts. A refusal of the server is the page's `failure`, as for any call; a song with no piece is `heard.noPiece`, because the server was never asked.
   */
  hearWords(separate: HearSeparate, options: ChopOptions): void {
    const song = this.song();
    if (!song) return;
    const before = this.badged();
    this.clearHistory();
    this.heard.set(null);
    this.failure.set(null);
    this.songLostNote.set(null);
    this.busy.set('hear');
    const fail = (e: unknown): void => {
      this.failure.set(e instanceof VideoclipFailed ? e : new VideoclipFailed('unreachable', 0, String(e)));
      this.busy.set(null);
    };
    const known = this.wordsPiece();
    // The hearing and the chop are one job: one observable whose cleanup unsubscribes whichever call is running, so Stop waiting stops both.
    const job = new Observable<void>((subscriber) => {
      let chopping: Subscription | undefined;
      const hearing = this.port.hearWords(song, { ...(known ? { piece: known } : {}), separate }).subscribe({
        next: (words) => {
          const said = { ...(words.source ? { source: words.source } : {}), ...(words.note ? { note: words.note } : {}), ...(words.made ? { made: true } : {}) };
          this.wordsPiece.set(words.piece);
          chopping = this.port.chop(song, { ...options, keepEdits: true }).subscribe({
            next: (chop) => {
              this.wordsPiece.set(chop.wordsPiece ?? words.piece);
              this.heard.set({ before, after: chop.pieces.filter((p) => p.doubtful).length, ...said });
              this.busy.set(null);
              this.load(false);
              subscriber.complete();
            },
            error: (e: unknown) => {
              this.heard.set({ before, after: null, ...said });
              fail(e);
              subscriber.complete();
            },
          });
        },
        error: (e: unknown) => {
          if (e instanceof VideoclipFailed && e.kind === 'notFound' && e.status === 0) {
            this.heard.set({ before, after: null, noPiece: true });
            this.busy.set(null);
          } else fail(e);
          subscriber.complete();
        },
      });
      return () => {
        hearing.unsubscribe();
        chopping?.unsubscribe();
      };
    });
    this.blocking(this.texts.busy.hear, job).subscribe();
  }

  /** The refusal of the last hand edit of the cuts, in the server's words: the window that asked shows it where the person is looking, and it is cleared by the next edit. */
  readonly editFailure = signal<VideoclipFailed | null>(null);

  /**
   * Changes the cuts by hand. The chop the server answers replaces the one on screen and the direction is read again (the server keeps the prompts of the pieces that did
   * not move). A refusal changes nothing and is kept in `editFailure`; `done` runs only when it worked.
   */
  editChop(edit: ChopEdit, done?: () => void): void {
    this.apply(edit, 'did', undefined, done);
  }

  /**
   * Sends the operations of `chop/lines` one after the other (the chop each answers is the one on screen); the direction is read again once at the end. A refusal stops the run, is kept in `editFailure`
   * and leaves what was already done done. `done` gets the chop the last answer gave, and runs only when all worked.
   */
  private sendLines(edits: readonly ChopLineEdit[], done: (chop: Chop) => void): void {
    const song = this.song();
    if (!song || this.busy() !== null || edits.length === 0) return;
    this.undoAllRun.set(null);
    this.editFailure.set(null);
    this.busy.set('chop-edit');
    let sent = 0;
    // The operations are one job: one observable whose cleanup unsubscribes the call that is running, so Stop waiting stops the run.
    const job = new Observable<Chop>((subscriber) => {
      let inner: Subscription | undefined;
      const next = (i: number): void => {
        inner = this.port.editLines(song, edits[i]).subscribe({
          next: (chop) => {
            sent = i + 1;
            this.clip.update((c) => ({ ...c, chop }));
            if (i + 1 < edits.length) {
              next(i + 1);
              return;
            }
            subscriber.next(chop);
            subscriber.complete();
          },
          error: (e: unknown) => subscriber.error(e),
        });
      };
      next(0);
      return () => inner?.unsubscribe();
    });
    this.blocking(this.texts.busy.lines, job, this.windowScope()).subscribe({
      next: (chop) => {
        this.busy.set(null);
        this.load(false);
        done(chop);
      },
      error: (e: unknown) => {
        this.editFailure.set(e instanceof VideoclipFailed ? e : new VideoclipFailed('unreachable', 0, String(e)));
        this.busy.set(null);
        if (sent > 0) this.load(false);
      },
    });
  }

  /**
   * Corrects, deletes or adds a line of a piece by hand. The chop the server answers replaces the one on screen and the direction is read again. It goes the way of `editChop` (the same busy name and the same
   * `editFailure` for a refusal, which changes nothing) and it is a step of the history of the lines (`undoLines`): the cuts are where they were, so the history of the cuts does not take it. `done` runs only when it worked.
   */
  editLines(edit: ChopLineEdit, done?: () => void): void {
    const before = this.chop();
    const wasValid = this.linesValid();
    if (!before) return;
    this.sendLines([edit], (after) => {
      this.recordLines(lineStepOf(edit, before, after), wasValid, after);
      done?.();
    });
  }

  /**
   * Gives a line other times: the server's `edit` keeps a line's start and end, so the line is put again with the new ones (`add` after it, with its times) and the old one deleted. It goes in that order so a refusal
   * of the new line (times it does not take) loses nothing; if only the deletion is refused the line shows twice and `editFailure` says why. `line` counts from 1; `done` runs once both are done. One step of the history.
   */
  retimeLine(piece: number, line: number, text: string, start: number, end: number, done?: () => void): void {
    const before = this.chop();
    const wasValid = this.linesValid();
    if (!before) return;
    this.sendLines(
      [
        { op: 'add', piece, after: line, text, start, end },
        { op: 'delete', piece, line },
      ],
      (after) => {
        this.recordLines(retimeStepOf(piece, line, before, after), wasValid, after);
        done?.();
      },
    );
  }

  /** The changes of the lines of each piece, by the number of the piece: the lines of one piece do not depend on another's, so each piece takes back its own changes, the last first. */
  private readonly linesDone = signal<Readonly<Record<number, readonly LineStep[]>>>({});
  private readonly linesUndone = signal<Readonly<Record<number, readonly LineStep[]>>>({});
  /** The cuts the last change of the lines left: its history is only good for chops that still have them (a piece that is another one after a cut moved has other lines). */
  private readonly linesLeft = signal<string | null>(null);
  private readonly linesValid = computed(() => this.linesLeft() !== null && this.linesLeft() === fingerprint(this.chop()));
  /** The change of the lines of a piece that Undo would take back and the one Redo would do again, or null: none, or the cuts are no longer the ones the changes were made on. */
  lineUndoOf(piece: number): LineStep | null {
    return this.linesValid() ? (this.linesDone()[piece]?.at(-1) ?? null) : null;
  }
  lineRedoOf(piece: number): LineStep | null {
    return this.linesValid() ? (this.linesUndone()[piece]?.at(-1) ?? null) : null;
  }

  private recordLines(step: LineStep | null, wasValid: boolean, after: Chop): void {
    if (!step) return;
    const done = wasValid ? this.linesDone() : {};
    const undone = wasValid ? this.linesUndone() : {};
    this.linesDone.set({ ...done, [step.piece]: [...(done[step.piece] ?? []), step] });
    this.linesUndone.set({ ...undone, [step.piece]: [] });
    this.linesLeft.set(fingerprint(after));
  }

  /** Takes back the last change of the lines of a piece: sends its inverse. A refusal keeps the history and says why. */
  undoLines(piece: number, done?: () => void): void {
    const step = this.lineUndoOf(piece);
    if (!step) return;
    this.sendLines(step.undo, (after) => {
      this.linesDone.set({ ...this.linesDone(), [piece]: (this.linesDone()[piece] ?? []).slice(0, -1) });
      this.linesUndone.set({ ...this.linesUndone(), [piece]: [...(this.linesUndone()[piece] ?? []), step] });
      this.linesLeft.set(fingerprint(after));
      done?.();
    });
  }

  /** Does again the change of the lines of a piece that was taken back. */
  redoLines(piece: number, done?: () => void): void {
    const step = this.lineRedoOf(piece);
    if (!step) return;
    this.sendLines(step.redo, (after) => {
      this.linesUndone.set({ ...this.linesUndone(), [piece]: (this.linesUndone()[piece] ?? []).slice(0, -1) });
      this.linesDone.set({ ...this.linesDone(), [piece]: [...(this.linesDone()[piece] ?? []), step] });
      this.linesLeft.set(fingerprint(after));
      done?.();
    });
  }

  /** What the last step of the history was, for the sentence the window and the step say; cleared when a window opens on a piece. */
  readonly lastStep = signal<HistoryStep | null>(null);
  private readonly done = signal<readonly HistoryEntry[]>([]);
  private readonly undone = signal<readonly HistoryEntry[]>([]);
  /** The cuts the last step left: the history is only good for a chop that still has them. */
  private readonly left = signal<string | null>(null);
  private readonly valid = computed(() => this.left() !== null && this.left() === fingerprint(this.chop()));
  /** The step Undo would undo and the one Redo would do again, or null: none, or the chop is no longer the one the edits left. */
  readonly nextUndo = computed(() => (this.valid() ? (this.done().at(-1) ?? null) : null));
  readonly nextRedo = computed(() => (this.valid() ? (this.undone().at(-1) ?? null) : null));
  /** How many prompts the server dropped in the last step (the song had them and the pieces they belonged to changed). */
  readonly promptsDropped = computed(() => {
    const step = this.lastStep();
    return step ? Math.max(0, step.promptsBefore - this.direction().prompts.length) : 0;
  });

  /** Empties the history: a new chop, the words heard again, the page opened again. */
  private clearHistory(): void {
    this.done.set([]);
    this.undone.set([]);
    this.left.set(null);
    this.lastStep.set(null);
    this.undoAllRun.set(null);
    this.linesDone.set({});
    this.linesUndone.set({});
    this.linesLeft.set(null);
  }

  /** Takes back the last hand edit of the cuts: sends the operation that is its exact inverse. A refusal keeps the history. */
  undoChop(): void {
    const entry = this.nextUndo();
    if (entry) this.apply(entry.undo, 'undid', entry);
  }

  /** Does again the edit that was taken back. */
  redoChop(): void {
    const entry = this.nextRedo();
    if (entry) this.apply(entry.redo, 'redid', entry);
  }

  /**
   * One call to `chop/edit`, which is an edit of the person (`did`) or a step of the history (`undid`, `redid`). The chop the server answers replaces the one on screen and the direction is read again (the server
   * keeps the prompts of the pieces that did not move). A refusal changes nothing, is kept in `editFailure` and leaves the history as it was; `done` runs only when it worked.
   */
  private apply(edit: ChopEdit, kind: HistoryStep['kind'], entry?: HistoryEntry, done?: () => void, reload = true, failed?: () => void): void {
    const song = this.song();
    // One call at a time, as for the lines: a second press while one is running (under the veil it cannot be made, but the store does not rely on it) is refused.
    if (!song || this.busy() !== null) return;
    const before = this.chop();
    const promptsBefore = this.direction().prompts.length;
    const wasValid = this.valid();
    if (reload) this.undoAllRun.set(null); // what *Undo all* said is about the run before this step
    this.editFailure.set(null);
    this.busy.set('chop-edit');
    this.blocking(this.texts.busy.edit, this.port.editChop(song, edit), this.windowScope()).subscribe({
      next: (chop) => {
        const step = entry ?? (before ? entryOf(edit, before, chop) : null);
        if (step && kind === 'did') {
          this.done.set([...(wasValid ? this.done() : []), step]);
          this.undone.set([]);
        } else if (step && kind === 'undid') {
          this.done.set(this.done().slice(0, -1));
          this.undone.set([...this.undone(), step]);
        } else if (step && kind === 'redid') {
          this.undone.set(this.undone().slice(0, -1));
          this.done.set([...this.done(), step]);
        }
        this.left.set(fingerprint(chop));
        if (step) this.lastStep.set({ kind, op: step.op, piece: step.piece, promptsBefore });
        this.clip.update((c) => ({ ...c, chop }));
        this.busy.set(null);
        if (reload) this.load(false);
        done?.();
      },
      error: (e: unknown) => {
        this.editFailure.set(e instanceof VideoclipFailed ? e : new VideoclipFailed('unreachable', 0, String(e)));
        this.busy.set(null);
        if (!reload) this.load(false); // a run of steps that stopped: the direction is read as it is now
        failed?.();
      },
    });
  }

  /** How many steps the history can undo now (none when the chop is no longer the one the edits left). */
  readonly undoCount = computed(() => (this.valid() ? this.done().length : 0));
  /** How far *Undo all* got: the steps it had to undo and the ones it undid, kept after it ends so the step can say it. */
  readonly undoAllRun = signal<{ total: number; undone: number } | null>(null);

  /**
   * Undoes every step of the history, last to first, down to the chop the person started with. Each is the same call as a single Undo; the chop is read again once at the end (or where it stopped),
   * so no reading is in flight while the next step is sent. The first refusal ends it with the server's words in `editFailure`; the steps not undone stay in the history and the ones undone are in Redo.
   */
  undoAll(): void {
    const total = this.undoCount();
    if (total < 2 || this.busy() !== null) return;
    this.undoAllRun.set({ total, undone: 0 });
    // The whole run is one job, so the screen stays veiled between one step and the next (each step is a job of its own, with its Stop waiting, on top of it).
    const job = this.busyService.start({ label: this.texts.busy.undoAll, ...(this.windowScope() ? { scope: this.windowScope()! } : {}) });
    this.undoAllJob = job;
    const end = (): void => {
      job.end();
      if (this.undoAllJob === job) this.undoAllJob = null;
    };
    const next = (): void => {
      const entry = this.nextUndo();
      if (!entry) {
        this.load(false);
        end();
        return;
      }
      this.apply(
        entry.undo,
        'undid',
        entry,
        () => {
          this.undoAllRun.update((r) => (r ? { ...r, undone: r.undone + 1 } : r));
          next();
        },
        false,
        end,
      );
    };
    next();
  }

  /**
   * Back to the automatic cuts: chops the song again without keeping the hand cuts, with the options of the chop that is on the server (what its manifest keeps, which wins) and the form's for what it
   * does not. The history is emptied by the chop, the words heard stay as they are.
   */
  resetCuts(form: ChopOptions): void {
    const chop = this.chop();
    if (!chop) return;
    this.undoAllRun.set(null);
    this.chopSong({ ...form, ...(chop.options ?? {}), keepEdits: false });
  }

  writeTreatment(idea: string, writer: Writer): void {
    const song = this.song();
    if (song) this.run('treatment', this.port.writeTreatment(song, idea, writer), (d) => this.direct(d));
  }

  saveTreatment(edit: TreatmentEdit): void {
    const song = this.song();
    if (song) this.run('treatment', this.port.saveTreatment(song, edit), (d) => this.direct(d));
  }

  writePrompts(onlyMissing: boolean, writer: Writer): void {
    const song = this.song();
    if (song) this.run('prompts', this.port.writePrompts(song, onlyMissing, writer), (d) => this.direct(d));
  }

  /** Writes exactly these pieces again (the ones the person ticked). */
  writePromptsOf(pieces: readonly number[], writer: Writer): void {
    const song = this.song();
    if (song && pieces.length) this.run('prompts', this.port.writePromptsOf(song, pieces, writer), (d) => this.direct(d));
  }

  editPrompts(piece: number, edit: PromptsEdit): void {
    const song = this.song();
    if (song) this.run('prompts', this.port.editPrompts(song, piece, edit), (d) => this.direct(d));
  }

  rewritePrompts(piece: number, instruction: string, writer: Writer): void {
    const song = this.song();
    if (song) this.run(`rewrite:${piece}`, this.port.rewritePrompts(song, piece, instruction, writer), (d) => this.direct(d));
  }

  /**
   * What the project would be: a dry run, nothing is made. It does not touch `busy` or the failure: the project step shows its own answer. With a `scope` it is a **blocking job** of that part of the screen
   * (the server takes long and the person must see that it is working); stopping the wait ends it with a `BusyAbandoned`, and the step says so.
   */
  dryRun(choices: ProjectChoices, scope?: BusyScopeRef | null): Observable<ProjectPlan> {
    const song = this.song();
    if (!song) return throwError(() => new VideoclipFailed('notFound', 404, 'no song'));
    const call = this.port.project(song, choices, true);
    if (!scope) return call;
    return this.busyService.run({ label: this.texts.busy.check, scope, cancel: { kind: 'abort' }, onAbandon: 'error', abortOnDestroy: true }, call);
  }

  /** Leaves the song as if it had never been chopped (the caller asked first): the server drops the chop, the treatment, the prompts and the cast, and the page opens the song again from the first step. */
  startOver(): void {
    const song = this.song();
    if (!song || this.busy() !== null) return;
    this.busy.set('start-over');
    this.blocking(this.texts.busy.startOver, this.port.deleteChop(song)).subscribe({
      next: () => undefined,
      error: (e: unknown) => {
        this.failure.set(e instanceof VideoclipFailed ? e : new VideoclipFailed('unreachable', 0, String(e)));
        this.busy.set(null);
      },
      complete: () => {
        this.made.set(null);
        this.castWasApproved.set(false);
        this.songLostNote.set(null);
        this.stopped.set(false);
        this.busy.set(null);
        this.open(song);
      },
    });
  }

  /** Deletes the project made in this visit (the caller asked first). The song, its chop and its direction stay: the page goes back to the Project step to make another. */
  deleteMadeProject(): void {
    const made = this.made();
    if (!made || this.busy() !== null) return;
    this.busy.set('delete-project');
    this.blocking(this.texts.busy.deleteProject, this.port.deleteProject(made.id)).subscribe({
      next: () => undefined,
      error: (e: unknown) => {
        this.failure.set(e instanceof VideoclipFailed ? e : new VideoclipFailed('unreachable', 0, String(e)));
        this.busy.set(null);
      },
      complete: () => {
        this.made.set(null);
        this.failure.set(null);
        if (this.step() === 'render') this.step.set('project');
        this.busy.set(null);
        this.loadSongProjects();
      },
    });
  }

  makeProject(choices: ProjectChoices): void {
    const song = this.song();
    if (!song || !choices.id) return;
    this.run('project', this.port.project(song, choices, false), (plan) => {
      this.made.set({ id: choices.id as string, plan, choices });
      this.loadSongProjects();
    });
  }
}
