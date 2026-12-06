import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { Installation, InstalledGroup, PlanChangedBody, UninstallDone, UninstallMode, UninstallOutcome, UninstallPlan, UninstallRequest, UninstallScheduled } from '../core/api.models';
import { ApiService } from '../core/api.service';

/** How often and for how long the page asks whether the removal that stopped the server has ended. */
const OUTCOME_POLL_MS = 2000;
const OUTCOME_WAIT_MS = 5 * 60 * 1000;

export type InstallationStep = 'installed' | 'choose' | 'confirm' | 'final';

/** The two words the server accepts to delete the person's data; the one of the page's language is asked. */
export const DATA_WORDS = ['delete my data', 'borrar mis datos'] as const;

/**
 * The state of the four screens of the uninstall. Nothing is written until `remove()`: before it only the plan is asked
 * (`POST /api/install/uninstall/plan`), so leaving the screens leaves the installation as it was.
 */
@Injectable()
export class InstallationFlow {
  private readonly api = inject(ApiService);

  readonly step = signal<InstallationStep>('installed');
  readonly installation = signal<Installation | null>(null);
  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);

  readonly mode = signal<UninstallMode>('keep-programs');
  readonly keys = signal<ReadonlySet<string>>(new Set());
  readonly withData = signal(false);

  readonly plan = signal<UninstallPlan | null>(null);
  readonly planning = signal(false);
  /** The server refused the plan or the removal: a code of the contract and a plain message, shown where the person is. */
  readonly problem = signal<{ code: string; message: string } | null>(null);
  /** The plan was replaced by a new one after a `plan-changed`: the person must read it again. */
  readonly planChanged = signal(false);

  readonly typed = signal('');
  readonly removing = signal(false);
  readonly done = signal<UninstallDone | null>(null);
  readonly scheduled = signal<UninstallScheduled | null>(null);
  /** The server stopped before its answer arrived: it is what a removal that stops it does, so it is not a failure. */
  readonly lost = signal(false);
  /** What the helper says it did, once it ends (the server is gone: it answers on the same address). */
  readonly outcome = signal<UninstallOutcome | null>(null);
  /** The helper did not answer in time: the person is told where its note is. */
  readonly gaveUp = signal(false);

  readonly groups = computed<InstalledGroup[]>(() => this.installation()?.groups ?? []);
  readonly group = (id: InstalledGroup['id']) => this.groups().find((g) => g.id === id);
  /** The items that can be chosen one by one: programs, libraries and models, never the person's data. */
  readonly choosable = computed(() => [...(this.group('programs')?.items ?? []), ...(this.group('models')?.items ?? [])]);

  /** Whether the choice can be planned: *custom* needs at least one item, and *everything* without data is always possible. */
  readonly canPlan = computed(() => this.mode() !== 'custom' || this.keys().size > 0);
  /** The word is asked only when the data goes too. */
  readonly needsWord = computed(() => this.plan()?.data_deleted === true);
  readonly wordOk = computed(() => !this.needsWord() || (DATA_WORDS as readonly string[]).includes(this.typed().trim().toLowerCase()));

  async load(): Promise<void> {
    this.loading.set(true);
    this.loadError.set(null);
    try {
      this.installation.set(await firstValueFrom(this.api.getInstallation()));
    } catch (err) {
      this.loadError.set(this.messageOf(err) ?? $localize`:@@installation.loadFailed:The installation could not be read.`);
    } finally {
      this.loading.set(false);
    }
  }

  setMode(mode: UninstallMode): void {
    this.mode.set(mode);
    if (mode !== 'all') this.withData.set(false);
  }

  toggleKey(key: string, on: boolean): void {
    const next = new Set(this.keys());
    if (on) next.add(key);
    else next.delete(key);
    this.keys.set(next);
  }

  /** The body of the plan and of the removal: the same, so what is done is what was shown. */
  private request(): UninstallRequest {
    const mode = this.mode();
    return { mode, ...(mode === 'custom' ? { keys: [...this.keys()] } : {}), ...(mode === 'all' && this.withData() ? { with_data: true } : {}) };
  }

  /** Asks the plan for the choice and opens the confirm screen with it. Writes nothing. */
  async requestPlan(): Promise<void> {
    this.planning.set(true);
    this.problem.set(null);
    this.planChanged.set(false);
    try {
      this.plan.set(await firstValueFrom(this.api.planUninstall(this.request())));
      this.typed.set('');
      this.step.set('confirm');
    } catch (err) {
      this.problem.set(this.problemOf(err));
    } finally {
      this.planning.set(false);
    }
  }

  /**
   * Does the plan that was confirmed. When the server will stop, the last screen (the page will stop answering) is shown before the call,
   * because it shuts down about half a second after it answers; if the call is refused the person comes back to the confirm screen.
   */
  async remove(): Promise<void> {
    const plan = this.plan();
    if (!plan || !this.wordOk() || this.removing()) return;
    this.removing.set(true);
    this.problem.set(null);
    if (plan.stops_server) this.step.set('final');
    try {
      const answer = await firstValueFrom(this.api.uninstall({ ...this.request(), plan_id: plan.plan_id, ...(plan.data_deleted ? { confirm_text: this.typed().trim().toLowerCase() } : {}) }));
      if (answer.state === 'scheduled') {
        this.scheduled.set(answer);
        void this.watchOutcome();
      } else this.done.set(answer);
      this.step.set('final');
    } catch (err) {
      // The server stops half a second after it answers: when the answer is lost on the way the page sees a network error (status 0) although the removal
      // was scheduled. Going back to the confirm screen with «NetworkError» would leave the person not knowing whether anything was removed.
      if (plan.stops_server && err instanceof HttpErrorResponse && err.status === 0) {
        this.lost.set(true);
        this.step.set('final');
        void this.watchOutcome();
        return;
      }
      const body = err instanceof HttpErrorResponse ? (err.error as PlanChangedBody | undefined) : undefined;
      if (body?.error?.code === 'plan-changed' && body.plan) {
        this.plan.set(body.plan);
        this.typed.set('');
        this.planChanged.set(true);
      } else {
        this.problem.set(this.problemOf(err));
      }
      this.step.set('confirm');
    } finally {
      this.removing.set(false);
    }
  }

  /**
   * After a removal that stops the server nothing answers for a while; when it ends the helper answers on the same address with what it did. The page asks
   * every two seconds (the first answers are refused or 404) and says it is done, or gives up after five minutes and says where the note is.
   */
  private async watchOutcome(): Promise<void> {
    const deadline = Date.now() + OUTCOME_WAIT_MS;
    while (Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, OUTCOME_POLL_MS));
      try {
        const o = await firstValueFrom(this.api.uninstallOutcome());
        if (o && typeof o === 'object' && 'removed_files' in o) {
          this.outcome.set(o);
          return;
        }
      } catch {
        // not yet: the server is stopping, or the helper is still removing
      }
    }
    this.gaveUp.set(true);
  }

  back(): void {
    this.problem.set(null);
    this.planChanged.set(false);
    if (this.step() === 'confirm') this.step.set('choose');
    else if (this.step() === 'choose') this.step.set('installed');
  }

  private messageOf(err: unknown): string | undefined {
    return err instanceof HttpErrorResponse ? (err.error as PlanChangedBody | undefined)?.error?.message : undefined;
  }

  /** A refusal of the server in plain words: what it is and what to do, by its code. */
  private problemOf(err: unknown): { code: string; message: string } {
    const body = err instanceof HttpErrorResponse ? (err.error as PlanChangedBody | undefined) : undefined;
    const code = body?.error?.code ?? 'unknown';
    switch (code) {
      case 'busy':
        return { code, message: $localize`:@@installation.busy:A generation is queued or running, or an installation is in progress in this folder. Wait for it to finish and try again.` };
      case 'no-record':
        return { code, message: $localize`:@@installation.noRecord:This folder has no installation record, so nothing can be removed with precision. Run the setup on it to see what it holds.` };
      case 'unsupported':
        return { code, message: $localize`:@@installation.unsupported:This installation was made with Docker. It is removed with "docker compose down" in its folder.` };
      case 'not-installed':
        return { code, message: $localize`:@@installation.notInstalled:This server does not run from an installation made by the setup.` };
      case 'nothing-to-remove':
        return { code, message: $localize`:@@installation.nothingToRemove:There is nothing to remove with that choice: no model is installed.` };
      case 'confirm_required':
        return { code, message: $localize`:@@installation.confirmRequired:To delete your data, type the word that is asked.` };
      default:
        return { code, message: body?.error?.message ?? $localize`:@@installation.failed:The server could not do it.` };
    }
  }
}
