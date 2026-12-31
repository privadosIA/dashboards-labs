import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';

import { EngineAvailability, EngineReason } from '../../core/api.models';
import { EnginesStore } from '../../core/engines.store';
import { EnvironmentStore } from '../../core/environment.store';

const POLL_MS = 2000;

/** The services of each list: the music ones, and the ones the video tools use (Video vision, and MuseTalk, the lip sync). */
const SERVICES = {
  music: [
    ['heartmula', 'HeartMuLa'],
    ['diffrhythm2', 'DiffRhythm2'],
    ['clap', 'LAION-CLAP'],
  ],
  video: [
    ['videovision', 'Video vision'],
    ['musetalk', 'MuseTalk'],
  ],
} as const;

/** The reasons a container cannot be started yet, and where they are fixed. */
const FIXABLE_IN_MODELS: readonly EngineReason[] = ['no_weights'];

interface Row {
  id: string;
  name: string;
  engine: EngineAvailability;
}

/**
 * The containers of the music generators that run in one (HeartMuLa, DiffRhythm2) and the LAION-CLAP experiment: whether each is up, on which
 * card, the memory it uses, and the buttons that start and stop it. They stay up between songs; only the user stops
 * them (or the service does).
 */
@Component({
  selector: 'app-music-containers',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatIconModule, MatProgressBarModule, RouterLink],
  templateUrl: './music-containers.component.html',
  styleUrl: './music-containers.component.scss',
})
export class MusicContainersComponent implements OnInit {
  protected readonly engines = inject(EnginesStore);
  protected readonly env = inject(EnvironmentStore);
  private readonly destroyRef = inject(DestroyRef);

  /** The card chosen for each generator; absent means the one with most free memory. */
  /** Which list this is: the music services or the video ones. */
  readonly kind = input<'music' | 'video'>('music');

  protected readonly gpuFor = signal<Record<string, number | undefined>>({});
  protected readonly busy = signal<Record<string, boolean>>({});

  /** One row per generator that runs in a container on this machine. */
  protected readonly rows = computed<Row[]>(() => {
    const d = this.engines.data();
    if (!d) return [];
    const out: Row[] = [];
    for (const [id, name] of SERVICES[this.kind()]) {
      const engine = d[id];
      if (engine) out.push({ id, name, engine });
    }
    return out;
  });

  ngOnInit(): void {
    // both lists read one store: the music list reads it and keeps it fresh while a service starts, the video list only draws what it holds
    if (this.kind() === 'video') return;
    void this.engines.refresh(true);
    const timer = setInterval(() => {
      if (this.engines.starting()) void this.engines.refresh(true);
    }, POLL_MS);
    this.destroyRef.onDestroy(() => clearInterval(timer));
  }

  protected state(r: Row): 'stopped' | 'starting' | 'running' {
    return r.engine.container?.state ?? 'stopped';
  }

  /** Why the container cannot be started now, when it cannot (not_running itself is what a start fixes). */
  protected blocked(r: Row): EngineReason | null {
    const reason = r.engine.reason;
    return reason && reason !== 'not_running' && r.engine.mode === 'local' ? reason : null;
  }

  protected inModels(reason: EngineReason): boolean {
    return FIXABLE_IN_MODELS.includes(reason);
  }

  /** A missing service is added from the page that manages the installation, which whoever uses the download has (the scripts are not in it). */
  protected inInstallation(reason: EngineReason): boolean {
    return reason === 'no_service';
  }

  protected reasonText(reason: EngineReason, r: Row): string {
    switch (reason) {
      case 'no_service':
        return $localize`:@@env.containers.noService:Its service is not installed on this computer.`;
      case 'no_weights': {
        const files = r.engine.missing?.length ? ` (${r.engine.missing.join(', ')})` : '';
        // Video vision keeps two models, and "its weights" read as the age control or the vision model itself: it says which ones and what they do
        return r.id === 'videovision'
          ? $localize`:@@env.containers.noWeightsVision:It needs two models that are not installed: one that removes backgrounds and one that measures depth.` + files
          : $localize`:@@env.containers.noWeights:Its weights are missing.` + files;
      }
      case 'no_gpu':
        return $localize`:@@env.containers.noGpu:No card has enough free memory.`;
      default:
        return $localize`:@@env.containers.other:It cannot be used now.`;
    }
  }

  protected pickGpu(id: string, value: string): void {
    this.gpuFor.update((m) => ({ ...m, [id]: value === '' ? undefined : +value }));
  }

  protected async start(r: Row): Promise<void> {
    this.busy.update((b) => ({ ...b, [r.id]: true }));
    try {
      await this.engines.start(r.id, this.gpuFor()[r.id]);
    } finally {
      this.busy.update((b) => ({ ...b, [r.id]: false }));
    }
  }

  protected async stop(r: Row): Promise<void> {
    this.busy.update((b) => ({ ...b, [r.id]: true }));
    try {
      await this.engines.stop(r.id);
    } finally {
      this.busy.update((b) => ({ ...b, [r.id]: false }));
    }
  }

  protected memory(mb: number): string {
    return mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${mb} MB`;
  }
}
