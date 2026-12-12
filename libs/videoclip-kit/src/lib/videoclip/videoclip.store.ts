import { Injectable, computed, inject, signal } from '@angular/core';
import { throwError, type Observable } from 'rxjs';

import type { StepId } from '../core/texts';
import type { Chop, ChopOptions, Clip, Direction, ProjectChoices, ProjectPlan } from '../port/model';
import { VideoclipFailed, type PromptsEdit, type TreatmentEdit, type Writer } from '../port/port';
import { VIDEOCLIP } from '../port/tokens';
import type { SongRef } from '../song/song-ref';
import { firstOpen, stepsOf } from './steps';

const EMPTY: Clip = { chop: null, direction: { treatment: null, prompts: [] } };

/**
 * What one song's videoclip page knows: what the server holds (the chop, the treatment, the prompts), the step that is open, what is running and the
 * server's last refusal in its own words. The server is the only record: reopening the page reads it again.
 */
@Injectable()
export class VideoclipStore {
  private readonly port = inject(VIDEOCLIP);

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

  /** The project made from the chop in this visit: its name and what it holds. The Render step works on it. */
  readonly made = signal<{ id: string; plan: ProjectPlan } | null>(null);

  readonly steps = computed(() => stepsOf(this.clip()));
  readonly chop = computed(() => this.clip().chop);
  readonly direction = computed(() => this.clip().direction);
  readonly treatment = computed(() => this.clip().direction.treatment);

  /** Reads the song's videoclip from the server and opens the first step with something left to do. */
  open(song: SongRef): void {
    this.song.set(song);
    this.load(true);
  }

  reload(): void {
    this.load(false);
  }

  private load(chooseStep: boolean): void {
    const song = this.song();
    if (!song) return;
    if (chooseStep) this.status.set('loading');
    this.failure.set(null);
    this.port.load(song).subscribe({
      next: (clip) => {
        this.clip.set(clip);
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

  /** Runs one call: it is `busy` while it runs, its refusal is kept as it came and `done` gets the answer. */
  private run<T>(name: string, call: Observable<T>, done: (answer: T) => void): void {
    this.busy.set(name);
    this.failure.set(null);
    call.subscribe({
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

  /** The address of a member's picture: different after each change, so it is read again. */
  pictureUrl(member: string): string {
    const song = this.song();
    return song ? this.port.referenceUrl(song, member, this.pictureVersions()[member] ?? 0) : '';
  }

  drawPicture(member: string): void {
    const song = this.song();
    if (song)
      this.run(`draw:${member}`, this.port.drawReference(song, member), (d) => {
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
    this.run<Chop>('chop', this.port.chop(song, options), () => {
      // A new chop keeps the prompts of the pieces that did not move: the server decides, so it is read again.
      this.load(false);
    });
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

  editPrompts(piece: number, edit: PromptsEdit): void {
    const song = this.song();
    if (song) this.run('prompts', this.port.editPrompts(song, piece, edit), (d) => this.direct(d));
  }

  rewritePrompts(piece: number, instruction: string, writer: Writer): void {
    const song = this.song();
    if (song) this.run(`rewrite:${piece}`, this.port.rewritePrompts(song, piece, instruction, writer), (d) => this.direct(d));
  }

  /** What the project would be: a dry run, nothing is made. It does not touch `busy` or the failure: the project step shows its own answer. */
  dryRun(choices: ProjectChoices): Observable<ProjectPlan> {
    const song = this.song();
    return song ? this.port.project(song, choices, true) : throwError(() => new VideoclipFailed('notFound', 404, 'no song'));
  }

  makeProject(choices: ProjectChoices): void {
    const song = this.song();
    if (!song || !choices.id) return;
    this.run('project', this.port.project(song, choices, false), (plan) => this.made.set({ id: choices.id as string, plan }));
  }
}
