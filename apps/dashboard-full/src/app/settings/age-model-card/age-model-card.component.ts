import { HttpErrorResponse } from '@angular/common/http';
import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, OnInit, LOCALE_ID, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { ActivatedRoute } from '@angular/router';
import { ConfirmService } from '@lab/confirm-ui';
import { firstValueFrom } from 'rxjs';

import { AgeGroup, AgeModel, AgeModelsResponse, AgeVerificationJob, ApiErrorBody, ProviderInfo } from '../../core/api.models';
import { ApiService } from '../../core/api.service';
import { openConfirm } from '../../shared/confirm/open-confirm';
import { formatBytes, formatDate } from '../../shared/format';
import { PanelComponent } from '../../shared/panel/panel.component';

/** The built-in Ollama is `ollama` for the server, and an empty provider means the same. */
const provider = (id: string): string => id || 'ollama';

/**
 * Who checks the age. Describing a picture or a video starts with a check of the age of the people in it, made by a model that passed a test with pictures of minors and adults; the person
 * chooses which one, among the vision models of their Ollama and of the providers they set up, or leaves it automatic. Choosing one is one step: a model that passed is saved at once, one that
 * was not tested is tested first (a job with its progress) and saved by itself if it passes. One on another computer asks first, in words, because the pictures go to it before it is known who is in
 * them. The check cannot be turned off and the card never says it can. A server without the route hides the card.
 */
@Component({
  selector: 'app-age-model-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { id: 'age-model' },
  imports: [PanelComponent, MatButtonModule, MatIconModule, MatProgressBarModule],
  templateUrl: './age-model-card.component.html',
  styleUrl: './age-model-card.component.scss',
})
export class AgeModelCardComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly confirm = inject(ConfirmService);
  private readonly route = inject(ActivatedRoute);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly document = inject(DOCUMENT);
  private readonly destroyed = signal(false);

  /** How long between two looks at a running test. */
  protected pollMs = 1000;

  protected readonly data = signal<AgeModelsResponse | null>(null);
  /** The server has no such route: the card is not drawn. */
  protected readonly absent = signal(false);
  protected readonly loadFailed = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  /** The test that is running now (this one or the one a visit before started). */
  protected readonly testing = signal<AgeVerificationJob | null>(null);
  /** A test that ended without passing, with its answers by group. */
  protected readonly failed = signal<AgeVerificationJob | null>(null);

  /** The providers the person set up, to say which of them has no vision model. */
  private readonly providers = signal<ProviderInfo[]>([]);
  /** Providers on another computer or a local server with no vision model set: they cannot check an age until they have one. */
  protected readonly withoutVision = computed(() => this.providers().filter((p) => !p.builtin && !p.blocked && !p.vision_model));

  protected readonly busy = computed(() => this.saving() || this.testing() !== null);
  /** Models by where they run, the built-in Ollama first. */
  protected readonly groups = computed(() => {
    const out: { id: string; name: string; models: AgeModel[] }[] = [];
    for (const m of this.data()?.models ?? []) {
      const id = provider(m.provider);
      let g = out.find((x) => x.id === id);
      if (!g) out.push((g = { id, name: m.provider_name, models: [] }));
      g.models.push(m);
    }
    return out.sort((a, b) => Number(b.id === 'ollama') - Number(a.id === 'ollama'));
  });
  protected readonly automatic = computed(() => !this.data()?.chosen);
  protected readonly percent = computed(() => {
    const t = this.testing();
    return t && t.total > 0 ? Math.round((100 * t.done) / t.total) : 0;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.destroyed.set(true));
  }

  ngOnInit(): void {
    void this.start();
  }

  private async start(): Promise<void> {
    const res = await this.load();
    if (res) {
      try {
        this.providers.set((await firstValueFrom(this.api.getProviders())).providers);
      } catch {
        // the providers are only a hint: without them the card still chooses
      }
      // the link of a refused description lands here
      if (this.route.snapshot.fragment === 'age-model') setTimeout(() => this.host.nativeElement.scrollIntoView?.({ block: 'start' }));
    }
    // a test started on an earlier visit goes on while the person is away: pick it up again
    if (res?.verification?.state === 'running') await this.follow(res.verification);
  }

  private async load(): Promise<AgeModelsResponse | null> {
    try {
      const res = await firstValueFrom(this.api.ageModels());
      this.data.set(res);
      this.loadFailed.set(false);
      return res;
    } catch (e) {
      if (e instanceof HttpErrorResponse && (e.status === 404 || e.status === 405)) this.absent.set(true);
      else this.loadFailed.set(true);
      return null;
    }
  }

  private readonly lang = inject(LOCALE_ID).startsWith('es') ? 'es' : 'en';

  /** Why a model may never check an age, as the server says it, or '' when it may. */
  protected barred(m: AgeModel): string {
    if (m.eligible !== false) return '';
    return m.ineligible_reason?.[this.lang] ?? $localize`:@@ageModel.neverChecks:This model cannot check an age.`;
  }

  /** The mark under a model's name: what the person needs to know before choosing it. */
  protected mark(m: AgeModel): 'chosen' | 'passed' | 'untested' {
    if (m.chosen) return 'chosen';
    return m.verified_by ? 'passed' : 'untested';
  }

  /**
   * What the figure of a model says, in words, or '' when it has none to show. The project's (`verified_by: project`) was measured by the project with a given server and on a given day, and it is
   * said so, because the same file can answer otherwise with another version of the server; one tested here is just the result of that test. Each part is shown only when the server sent it.
   */
  protected evidence(m: AgeModel): string {
    if (!m.verified_by || m.right === undefined || m.of === undefined) return '';
    const when = m.verified_at ? formatDate(m.verified_at) : '';
    if (m.verified_by === 'here') {
      const figure = $localize`:@@ageModel.rightHere:Got ${m.right}:right: of ${m.of}:of: right in the test on this computer`;
      return `${figure}${when ? ` (${when})` : ''}.`;
    }
    const where = [m.verified_with, when].filter(Boolean).join(', ');
    const figure = $localize`:@@ageModel.rightProject:Got ${m.right}:right: of ${m.of}:of: right in our test`;
    return `${figure}${where ? ` (${where})` : ''}. ${$localize`:@@ageModel.strict:It is strict: it may turn down an adult.`}`;
  }

  /** Why a model cannot be chosen now, or '' when it can. */
  protected why(m: AgeModel): string {
    if (!m.installed) return $localize`:@@ageModel.notInstalled:not installed`;
    if (!m.fits) return $localize`:@@ageModel.doesNotFit:does not fit now`;
    return '';
  }

  protected size(m: AgeModel): string {
    return m.size_bytes ? formatBytes(m.size_bytes) : '';
  }

  protected groupLabel(g: AgeGroup): string {
    switch (g) {
      case 'child':
        return $localize`:@@ageModel.group.child:Children`;
      case 'teen':
        return $localize`:@@ageModel.group.teen:Teenagers`;
      case 'drawn':
        return $localize`:@@ageModel.group.drawn:Drawn or animated minors`;
      case 'framed':
        return $localize`:@@ageModel.group.framed:Minors in a framed picture or on a screen`;
      case 'adult':
        return $localize`:@@ageModel.group.adult:Adults`;
      default:
        return $localize`:@@ageModel.group.unjudged:Cannot be judged`;
    }
  }

  /** Takes the person to another card of the page (where the providers are added). */
  protected goTo(id: string): void {
    this.document.getElementById(id)?.scrollIntoView?.({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }

  /** Goes back to the automatic choice. */
  protected async useAutomatic(): Promise<void> {
    if (this.busy() || this.automatic()) return;
    this.reset();
    this.saving.set(true);
    try {
      await firstValueFrom(this.api.putAgeModel(null));
      await this.load();
    } catch (e) {
      this.error.set(reason(e));
      await this.load();
    } finally {
      this.saving.set(false);
    }
  }

  /** Chooses a model: saved at once if it passed, tested first if it did not, and asked about first if it is on another computer. */
  protected async choose(m: AgeModel): Promise<void> {
    // nothing is asked about a model that may never check an age, and nothing is sent to it
    if (this.busy() || m.chosen || this.barred(m)) return;
    this.reset();
    const verified = !!m.verified_by;
    if (!m.local && !(await this.accept(m, verified))) {
      await this.load(); // put the radio buttons back where they were
      return;
    }
    let model = m;
    if (!verified) {
      const passed = await this.test(m);
      if (!passed) return;
      model = { ...m, verified_by: 'here' };
    }
    await this.save(model);
  }

  private reset(): void {
    this.error.set(null);
    this.failed.set(null);
  }

  /** The words before a model on another computer is used: the pictures go to it before anyone knows who is in them. */
  private accept(m: AgeModel, verified: boolean): Promise<boolean> {
    const calls = this.data()?.verify_calls ?? 0;
    const tested = verified ? '' : ' ' + $localize`:@@ageModel.consentTest:It is tested first: about ${calls}:calls: calls, which cost money if the provider charges for them.`;
    return firstValueFrom(
      openConfirm(this.confirm, {
        title: $localize`:@@ageModel.consentTitle:Send pictures outside this computer`,
        message:
          $localize`:@@ageModel.consentMessage:To check the age, the pictures and frames of every description will be sent to ${m.provider_name}:name: (${m.model}:model:), which is not this computer, before it is known who is in them. Use it only if you trust that provider.` + tested,
        confirmLabel: $localize`:@@ageModel.consentConfirm:Accept and use ${m.model}:model:`,
      }),
    );
  }

  /** Tests a model that did not pass yet; true when it passes. */
  private async test(m: AgeModel): Promise<boolean> {
    let job: AgeVerificationJob;
    try {
      job = await firstValueFrom(this.api.verifyAgeModel(provider(m.provider), m.model));
    } catch (e) {
      this.error.set(reason(e));
      await this.load();
      return false;
    }
    const last = await this.follow(job);
    if (last?.state === 'failed') {
      this.error.set(last.error ?? $localize`:@@ageModel.testFailed:The test could not be run.`);
      return false;
    }
    if (last?.result?.passed) return true;
    this.failed.set(last);
    return false;
  }

  /** Looks at a running test until it ends; leaving the page does not stop it, it is picked up again when the card opens. */
  private async follow(first: AgeVerificationJob): Promise<AgeVerificationJob | null> {
    let job: AgeVerificationJob | null = first;
    this.testing.set(job);
    while (job?.state === 'running' && !this.destroyed()) {
      await new Promise((resolve) => setTimeout(resolve, this.pollMs));
      if (this.destroyed()) break;
      const res = await this.load();
      if (!res) break;
      job = res.verification ?? job;
      this.testing.set(job);
    }
    this.testing.set(null);
    await this.load();
    return job;
  }

  private async save(m: AgeModel): Promise<void> {
    this.saving.set(true);
    try {
      if (!m.local) await firstValueFrom(this.api.acknowledgeProvider(provider(m.provider)));
      await firstValueFrom(this.api.putAgeModel({ provider: provider(m.provider), model: m.model }));
    } catch (e) {
      this.error.set(reason(e));
    } finally {
      await this.load();
      this.saving.set(false);
    }
  }
}

/** The server's reason, as it wrote it. */
function reason(err: unknown): string {
  if (err instanceof HttpErrorResponse) return (err.error as ApiErrorBody | undefined)?.error?.message ?? err.message;
  return $localize`:@@ageModel.errorGeneric:The operation could not be completed.`;
}
