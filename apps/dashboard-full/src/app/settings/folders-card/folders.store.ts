import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { Folder, FolderChangeRequest, FolderDeleteOldRequest, FolderJob, FolderProblem, FolderRefusal, FolderRemoval, FolderRestart, FolderRole, FoldersResponse } from '../../core/api.models';
import { ApiService } from '../../core/api.service';
import { environment } from '../../../environments/environment';

/** The states of a change in which the server is working (not ended, not waiting for the restart). */
const WORKING = new Set(['checking', 'waiting', 'copying', 'verifying', 'switching']);

/** Where the page is when the server is restarted for a folder. */
export type RestartPhase = 'idle' | 'waiting' | 'manual' | 'back' | 'late';

/** What the server refused, and for which folder. The card keeps it on the row until the next reading. */
export interface Refused {
  role: FolderRole | null;
  refusal: FolderRefusal;
}

/** The refusal body of a failed call, when it is one of the server's (409 or 422). */
export const refusalOf = (e: unknown): FolderRefusal | null => {
  const body = e instanceof HttpErrorResponse ? e.error : null;
  return body && typeof body === 'object' && body.error && typeof body.error === 'object' ? (body as FolderRefusal) : null;
};

/**
 * What the card knows of the folders: what the server says now (the two folders, the change in progress, the restart that waits) and the page's own state while the server restarts. It decides nothing:
 * the rules are the server's. It reads once when it starts and looks again only while a change is going on or waits for the restart, so a reload, or another device, sees the same copy.
 */
@Injectable()
export class FoldersStore implements OnDestroy {
  private readonly api = inject(ApiService);
  private timer: ReturnType<typeof setTimeout> | null = null;
  private restartTimer: ReturnType<typeof setTimeout> | null = null;
  private destroyed = false;

  /** How long between two looks at a change that goes on (a waiting restart is looked at less often). */
  pollMs = 1000;
  pendingPollMs = 5000;
  /** While the server restarts: how often the page asks whether it is back, and how long it waits before saying what to look at. */
  restartPollMs = 1000;
  restartTimeoutMs = 60_000;

  readonly folders = signal<Folder[]>([]);
  readonly job = signal<FolderJob | null>(null);
  readonly restart = signal<FolderRestart>({ pending: false, how: 'none' });
  /** The public demo: its folders are fixed by whoever runs it, and a visitor must not think they can move the folders of a server. */
  readonly demo = environment.demoNotice;
  readonly locked = signal(false);
  readonly lockedBy = signal<string | null>(null);
  readonly container = signal<string | null>(null);
  /** The file with the folders the person chose cannot be read: the server holds every write until they are chosen again. */
  readonly choiceProblem = signal<FolderProblem | null>(null);
  /** What the last start did not link or set aside, with the parts to word it (`link_note`). */
  readonly notes = signal<FolderProblem[]>([]);
  /** The server has no such route: the card is not drawn. */
  readonly absent = signal(false);
  readonly loaded = signal(false);
  readonly loadFailed = signal(false);
  readonly refused = signal<Refused | null>(null);
  /** The last deletion of an old folder, a job in the background: running, cut, or ended with what it removed and left. */
  readonly removal = signal<FolderRemoval | null>(null);
  /** What the last deletion removed and left, once it is done. */
  readonly deleted = computed(() => {
    const r = this.removal();
    return r?.state === 'done' ? { role: r.role, result: r } : null;
  });
  readonly phase = signal<RestartPhase>('idle');
  /** The change that was waiting for the restart, kept while the page waits for the server to come back. */
  readonly restarting = signal<FolderJob | null>(null);

  readonly models = computed(() => this.folders().find((f) => f.role === 'models') ?? null);
  readonly media = computed(() => this.folders().find((f) => f.role === 'media') ?? null);
  /** A change is going on (copying, checking…): another cannot start. */
  readonly working = computed(() => {
    const job = this.job();
    return !!job && WORKING.has(job.state);
  });
  /** The copy has ended and the folder is not in use yet: nothing is written in the projects until the restart. */
  readonly waitingForRestart = computed(() => this.restart().pending || this.job()?.state === 'restart-pending');
  /** An old folder is being deleted: it is looked at every second until it ends. */
  readonly removing = computed(() => this.removal()?.state === 'running');
  /** The job of one folder, only when the job is about it. */
  jobOf(role: FolderRole): FolderJob | null {
    const job = this.job();
    return job && job.role === role ? job : null;
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.stopPolling();
    if (this.restartTimer) clearTimeout(this.restartTimer);
  }

  /** Reads the folders from the server and goes on looking while something is going on. */
  async read(): Promise<void> {
    try {
      this.take(await firstValueFrom(this.api.getFolders()));
      this.loadFailed.set(false);
      this.absent.set(false);
    } catch (e) {
      if (e instanceof HttpErrorResponse && (e.status === 404 || e.status === 501)) this.absent.set(true);
      else if (!this.loaded()) this.loadFailed.set(true);
    }
    this.loaded.set(true);
    this.schedule();
  }

  /** What the server said: replaces what was known. */
  private take(r: FoldersResponse): void {
    this.folders.set(r.folders ?? []);
    this.job.set(r.job ?? null);
    this.restart.set(r.restart ?? { pending: false, how: 'none' });
    this.locked.set(r.locked);
    this.lockedBy.set(r.locked_by ?? null);
    this.container.set(r.container ?? null);
    this.choiceProblem.set(r.choice_problem ?? null);
    this.notes.set(r.notes ?? []);
    this.removal.set(r.removal ?? r.folders?.find((f) => f.old_folder?.removal)?.old_folder?.removal ?? null);
    this.refused.set(null);
  }

  private stopPolling(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private schedule(): void {
    this.stopPolling();
    if (this.destroyed || this.phase() === 'waiting' || this.phase() === 'manual') return;
    const wait = this.working() || this.removing() ? this.pollMs : this.waitingForRestart() ? this.pendingPollMs : null;
    if (wait === null) return;
    this.timer = setTimeout(() => void this.read(), wait);
  }

  /** Starts a change. A refusal (409, 422) is the caller's to explain: the dialog does it. */
  async change(request: FolderChangeRequest): Promise<FolderJob> {
    const job = await firstValueFrom(this.api.changeFolder(request));
    this.job.set(job);
    this.refused.set(null);
    this.schedule();
    return job;
  }

  /** Keeps what the server refused so the row says it, and answers it. */
  refuse(role: FolderRole | null, e: unknown): FolderRefusal | null {
    const refusal = refusalOf(e);
    if (refusal) this.refused.set({ role, refusal });
    return refusal;
  }

  async cancel(): Promise<void> {
    await this.act(() => firstValueFrom(this.api.cancelFolderJob()));
  }

  async resume(): Promise<void> {
    await this.act(() => firstValueFrom(this.api.resumeFolderJob()));
  }

  private async act(call: () => Promise<FolderJob>): Promise<void> {
    try {
      this.job.set(await call());
    } catch (e) {
      this.refuse(this.job()?.role ?? null, e);
    }
    this.schedule();
    void this.read();
  }

  /** Puts the folder back to the one before, between the end of the copy and the restart. */
  async revert(role?: FolderRole): Promise<void> {
    try {
      this.take(await firstValueFrom(this.api.revertFolder(role)));
    } catch (e) {
      this.refuse(role ?? null, e);
    }
    this.schedule();
  }

  /** Starts deleting the old folder: the server answers at once and goes on whoever asked, even if the page is closed. The refusal is the caller's to explain. */
  async deleteOld(request: FolderDeleteOldRequest): Promise<FolderRemoval> {
    const job = await firstValueFrom(this.api.deleteOldFolder(request));
    this.removal.set(job);
    this.schedule();
    return job;
  }

  /** Cuts the deletion: what was deleted stays deleted, and asking again goes on. */
  async cancelRemoval(): Promise<void> {
    try {
      this.removal.set(await firstValueFrom(this.api.cancelOldFolderRemoval()));
    } catch (e) {
      this.refuse(this.removal()?.role ?? null, e);
    }
    this.schedule();
    void this.read();
  }

  /** Restarts the server: the page waits, asks until it answers, and says the new folder is in use. */
  async restartNow(): Promise<void> {
    this.restarting.set(this.job());
    let answer;
    try {
      answer = await firstValueFrom(this.api.restartForFolders());
    } catch (e) {
      this.restarting.set(null);
      this.refuse(this.job()?.role ?? null, e);
      return;
    }
    this.restart.set(answer.restart);
    this.phase.set(answer.status === 202 ? 'waiting' : 'manual');
    this.stopPolling();
    this.waitForServer(Date.now());
  }

  /** Asks every while whether the server is back with the change applied. Manual: with no limit, since the person has to do it; automatic: up to `restartTimeoutMs`. */
  private waitForServer(since: number): void {
    if (this.destroyed) return;
    const manual = this.phase() === 'manual';
    this.restartTimer = setTimeout(async () => {
      try {
        const r = await firstValueFrom(this.api.getFolders());
        if (!r.restart.pending) {
          this.take(r);
          this.phase.set('back');
          this.restarting.set(null);
          this.schedule();
          return;
        }
        if (manual) this.restart.set(r.restart);
      } catch {
        // the server is off: that is what is expected while it restarts
      }
      if (!manual && Date.now() - since >= this.restartTimeoutMs) {
        this.phase.set('late');
        return;
      }
      this.waitForServer(since);
    }, this.restartPollMs);
  }

  /** The person asks again after the wait ran out. */
  tryAgain(): void {
    this.phase.set('waiting');
    this.waitForServer(Date.now());
  }

  /** Closes the confirmation that the new folder is in use. */
  dismissBack(): void {
    this.phase.set('idle');
    this.restarting.set(null);
  }
}
