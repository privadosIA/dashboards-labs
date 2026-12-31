import { RouterLink } from '@angular/router';
import { AutoAnimateDirective } from '@lab/motion-ui';
import { ChangeDetectionStrategy, Component, LOCALE_ID, OnInit, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatProgressBarModule } from '@angular/material/progress-bar';

import { EnginesStore } from '../../core/engines.store';
import { EnvironmentStore } from '../../core/environment.store';
import { ModelsStore } from '../../core/models.store';
import { CommandBoxComponent } from '../../shared/command-box/command-box.component';
import { ModelFitComponent } from '../../shared/model-fit/model-fit.component';
import { BytesPipe } from '../../shared/pipes/bytes.pipe';
import { PageHeaderComponent } from '../../shared/page-header/page-header.component';
import { BinaryStatus, GpuStatus } from '../../core/api.models';
import { GpuWarningsComponent } from '../../shared/gpu-warnings/gpu-warnings.component';
import { InstallCardComponent } from '../install-card/install-card.component';
import { MusicContainersComponent } from '../music-containers/music-containers.component';
import { PanelComponent } from '../../shared/panel/panel.component';

/**
 * Environment checklist (deliberately quiet — a list you read twice a
 * month, not a dashboard): binaries with the fixing script named but
 * never executable from here, asset inventories, GPUs with fresh VRAM
 * and the Ollama caveat on the affected GPU.
 */
@Component({
  selector: 'app-environment-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    AutoAnimateDirective,
    PanelComponent,
    PageHeaderComponent,
    GpuWarningsComponent,
    InstallCardComponent,
    MusicContainersComponent,
    ModelFitComponent,
    CommandBoxComponent,
    MatIconModule, MatButtonModule, MatListModule, MatProgressBarModule, BytesPipe, RouterLink],
  templateUrl: './environment-page.component.html',
  styleUrl: './environment-page.component.scss',
})
export class EnvironmentPageComponent implements OnInit {
  protected readonly env = inject(EnvironmentStore);
  private readonly engines = inject(EnginesStore);
  protected readonly models = inject(ModelsStore);
  /** The video models, from the inventory of the server (`GET /api/assets`, kind video): the environment report does not list that folder. Null until the inventory has come. */
  protected readonly videoModels = computed(() => (this.models.kinds().length ? (this.models.kinds().find((k) => k.kind === 'video')?.assets ?? []) : null));
  private readonly lang: 'es' | 'en' = inject(LOCALE_ID).startsWith('es') ? 'es' : 'en';

  /** The server says how each program is installed (an older one says it of none, and then the page is the way, as before). */
  protected readonly knowsSetup = computed(() => !!this.env.report()?.binaries.some((b) => !!b.setup));

  /** The card being freed, and what the last freeing did (by card). */
  protected readonly freeing = signal<number | null>(null);
  protected readonly freedOn = signal<Record<number, string>>({});

  ngOnInit(): void {
    void this.env.refresh();
    void this.models.ensureAssets();
  }

  protected videoHeading(n: number): string {
    return $localize`:@@env.video:Video models (${n}:count:)`;
  }

  /** The features of the installation page that install this program, by their titles in this language ('' when it names none). */
  protected setupTitles(b: BinaryStatus): string {
    const titles = (b.setup?.features ?? []).map((f) => f.title[this.lang] || f.title.en || f.id);
    return titles.join(this.lang === 'es' ? '», «' : '”, “');
  }

  /** The music containers (id and name) running or starting on this card. */
  protected containersOn(g: GpuStatus): { id: string; name: string }[] {
    const d = this.engines.data();
    if (!d) return [];
    return (['heartmula', 'diffrhythm2'] as const)
      .filter((id) => d[id]?.container && d[id]!.container!.state !== 'stopped' && d[id]!.container!.gpu === g.index)
      .map((id) => ({ id, name: id === 'heartmula' ? 'HeartMuLa' : 'DiffRhythm2' }));
  }

  /** Lets go of what the app holds on a card: unloads Ollama's models and stops the music containers there. */
  protected async free(g: GpuStatus): Promise<void> {
    this.freeing.set(g.index);
    try {
      const dropped: string[] = [];
      if (g.ollama_mb) dropped.push(...(await this.env.unloadOllama()));
      for (const c of this.containersOn(g)) {
        await this.engines.stop(c.id);
        if (!this.engines.callError()) dropped.push(c.name);
      }
      await this.env.refresh();
      const err = this.engines.callError();
      this.freedOn.update((m) => ({
        ...m,
        [g.index]: err ?? (dropped.length ? $localize`:@@env.gpuFreed:Freed: ${dropped.join(', ')}:what:.` : $localize`:@@env.gpuNothing:There was nothing to let go of.`),
      }));
    } finally {
      this.freeing.set(null);
    }
  }

  protected modelsHeading(n: number): string {
    return $localize`:@@env.models:Models (${n}:count:)`;
  }

  protected gesturesHeading(n: number): string {
    return $localize`:@@env.gestures:Movement models (${n}:count:)`;
  }

  protected retouchHeading(n: number): string {
    return $localize`:@@env.retouch:Retouch models (${n}:count:)`;
  }

  protected voicesHeading(n: number): string {
    return $localize`:@@env.voices:Voices (${n}:count:)`;
  }

  protected lorasHeading(n: number): string {
    return $localize`:@@env.loras:LoRAs (${n}:count:)`;
  }

  protected musicHeading(n: number): string {
    return $localize`:@@env.music:Music models (${n}:count:)`;
  }

  protected refresh(): void {
    void this.env.refresh();
  }
}
