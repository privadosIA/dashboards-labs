import { ChangeDetectionStrategy, Component, OnInit, computed, effect, inject, signal, untracked } from '@angular/core';
import { LabWindowService } from '@lab/window-ui';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DfCellDirective, DynamicFormComponent } from '@core/dynamic-forms';
import { AutoAnimateDirective } from '@lab/motion-ui';
import { firstValueFrom, map } from 'rxjs';

import { ImportResult, ProjectConfig, ProjectSummary, Scene } from '../../core/api.models';
import { ApiService } from '../../core/api.service';
import { ClientFilterStore, byClients } from '../../core/client-filter.store';
import { KindFilterStore } from '../../core/kind-filter.store';
import { ClientLabelsStore } from '../../core/client-labels.store';
import { EnvironmentStore } from '../../core/environment.store';
import { ServerModelLibrary } from '../../core/model-library.adapter';
import { toModelsYaml } from '../../models3d/models3d-yaml';
import { ProjectsStore } from '../../core/projects.store';
import { toYaml } from '../../shared/project-yaml';
import { easyConfigForNewProject, machineOf } from '../../editor/auto-plan';
import { applyEditEntry, applyStyleEntry, applyTier, loadOverrides, pickEditEntry, pickStyleEntry } from '../../editor/quality-tiers';
import { KindHiddenComponent } from '../../shared/kind-hidden/kind-hidden.component';
import { ClientChipsComponent } from '../../shared/client-chips/client-chips.component';
import { isAnimation, projectKindLabel } from '../../shared/project-kind';
import { StartedStoriesStore } from '../../core/started-stories.store';
import { ProjectDeleteService } from '../../shared/project-delete/project-delete.service';
import { schemaFor } from '../../shared/dynamic/schema-loader';
import { BytesPipe } from '../../shared/pipes/bytes.pipe';
import { ProjectDetailsData, ProjectDetailsDialogComponent } from '../project-details-dialog/project-details-dialog.component';
import { ProjectHistoryData, ProjectHistoryDialogComponent } from '../project-history-dialog/project-history-dialog.component';
import { StorageDialogComponent, StorageDialogData } from '../storage-dialog/storage-dialog.component';
import { FileRecipeService } from '../../file-recipe/file-recipe.service';
import { OpenFileButtonComponent } from '../../file-recipe/open-file-button/open-file-button.component';
import { importedRoute } from '../import-wizard/imported-project';
import { ImportWizardComponent } from '../import-wizard/import-wizard.component';
import { PackageImportComponent, PackageImportResult } from '../package-import/package-import.component';
import {
  ProjectNameDialogComponent,
  NewProjectChoice,
  ProjectNameDialogData,
} from '../project-name-dialog/project-name-dialog.component';
import { PageHeaderComponent } from '../../shared/page-header/page-header.component';
import { AvailabilityStore } from '../../core/availability.store';
import { ANIMATION_MODE, ProjectMode, ModeFilterStore, hiddenAnimations, hiddenModes, visibleProjects } from '../../core/mode-filter.store';
import { SimpleModeStore } from '../../core/simple-mode.store';
import { ModeSelectComponent } from '../../shared/mode-select/mode-select.component';
import { EmptyStateComponent } from '../../shared/empty-state/empty-state.component';
import tablesEn from './dynamic/tables.en.json';
import tablesEs from './dynamic/tables.es.json';
import { openSectionWindow } from '../../shell/open-section';
import { SectionLinksService } from '../../shell/section-links.service';

/**
 * The projects list IS the home (design plan: no KPI dashboard). Listing,
 * creation, duplication, deletion and the import wizard entry point.
 */
@Component({
  selector: 'app-projects-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ClientChipsComponent,
    EmptyStateComponent,
    KindHiddenComponent,
    ModeSelectComponent,
    OpenFileButtonComponent,
    PageHeaderComponent, AutoAnimateDirective, MatButtonModule, MatIconModule, MatMenuModule, MatTooltipModule, DynamicFormComponent, DfCellDirective, BytesPipe, RouterLink],
  templateUrl: './projects-list.component.html',
  styleUrl: './projects-list.component.scss',
})
export class ProjectsListComponent implements OnInit {
  protected readonly store = inject(ProjectsStore);
  protected readonly recipes = inject(FileRecipeService);
  protected readonly modes = inject(ModeFilterStore);

  protected readonly simple = inject(SimpleModeStore);
  private readonly route = inject(ActivatedRoute);

  /**
   * The one mode the address asks to show on its own (`?mode=music`, from the "Music projects" entry of the navigation); any other value is
   * ignored. It does not touch the modes the user chose: it only decides what this list shows while it lasts.
   */
  protected readonly only = toSignal(
    this.route.queryParamMap.pipe(
      map((q) => {
        const mode = q.get('mode');
        return this.modes.offered().includes(mode as ProjectMode) ? (mode as ProjectMode) : null;
      }),
    ),
    { initialValue: null },
  );
  /** The modes this list shows: the one the address asks for, or else the ones the user chose. */
  private readonly shown = computed<ReadonlySet<ProjectMode>>(() => {
    const only = this.only();
    return only ? new Set<ProjectMode>([only]) : this.modes.active();
  });

  /** The client labels the user chose to narrow the list by, and the colour of each label. */
  protected readonly clients = inject(ClientFilterStore);
  protected readonly labels = inject(ClientLabelsStore);

  /** The animations are listed when the Animation option is on, and not while the address asks for one project mode on its own. */
  private readonly showAnimations = computed(() => this.only() === null && this.modes.animations());

  /** The kinds the user chose to narrow the list by (none: every kind). */
  protected readonly kinds = inject(KindFilterStore);
  private readonly started = inject(StartedStoriesStore);

  /** The projects of the modes shown (and those with no mode). */
  private readonly ofModes = computed(() => visibleProjects(this.store.projects(), this.shown(), this.modes.origins(), this.showAnimations()));
  /** ...narrowed to the chosen kinds. */
  private readonly ofKinds = computed(() => visibleProjects(this.store.projects(), this.shown(), this.modes.origins(), this.showAnimations(), this.kinds.chosen()));
  /** ...narrowed to the chosen client labels. */
  protected readonly visible = computed(() => byClients(this.ofKinds(), this.clients.chosen()));
  /** How many projects of the modes shown the chosen kinds leave out. */
  protected readonly hiddenKinds = computed(() => this.ofModes().length - this.ofKinds().length);
  /** The kinds are chosen and they, not the modes, leave the list empty. */
  protected readonly noneOfKinds = computed(() => this.kinds.chosen().size > 0 && this.ofKinds().length === 0 && this.hiddenKinds() > 0);
  /** The chosen labels, as text, for the message that says why nothing is listed. */
  protected readonly chosenText = computed(() => [...this.clients.chosen()].join(', '));
  /** The labels are chosen and they, not the modes, leave the list empty. */
  protected readonly noneOfClients = computed(() => this.clients.chosen().size > 0 && this.ofKinds().length > 0 && this.visible().length === 0);
  /** The modes with projects that are not shown. */
  protected readonly hidden = computed<{ mode: string; count: number }[]>(() => {
    const animations = hiddenAnimations(this.store.projects(), this.showAnimations(), this.modes.origins());
    return [...hiddenModes(this.store.projects(), this.shown(), this.modes.origins()), ...(animations > 0 ? [{ mode: ANIMATION_MODE as string, count: animations }] : [])];
  });

  protected readonly noLabels: ReadonlySet<string> = new Set();

  protected modeLabel(mode: string): string {
    return mode === ANIMATION_MODE ? $localize`:@@modes.animation:Animation` : mode === 'video' ? $localize`:@@modes.video:Video` : mode === 'images' ? $localize`:@@modes.images:Images` : mode === 'models3d' ? $localize`:@@modes.models3d:3D models` : $localize`:@@modes.music:Music`;
  }
  /** Goes back to the modes the user chose: the address stops asking for one. */
  protected clearOnly(): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: { mode: null }, queryParamsHandling: 'merge' });
  }

  private readonly dialog = inject(MatDialog);
  private readonly windows = inject(LabWindowService);
  private readonly router = inject(Router);
  private readonly api = inject(ApiService);
  private readonly snack = inject(MatSnackBar);
  private readonly deleter = inject(ProjectDeleteService);
  protected readonly availability = inject(AvailabilityStore);
  private readonly library = inject(ServerModelLibrary);
  /** The server has the 3D service (its engines answer): only then a project that makes 3D models is offered, because it could not be run otherwise. */
  private readonly service3d = signal(false);
  private readonly env = inject(EnvironmentStore);
  /** ...and the machine has Blender: without it nothing 3D is offered. */
  protected readonly models3dAvailable = computed(() => this.service3d() && this.env.blenderReady());
  /** The 3D library needs Blender on the server's machine, whatever engine it has. */
  protected readonly library3dAvailable = computed(() => this.env.blenderReady());
  /** A project of the 3D models mode that cannot be worked on here: it stays listed, without edit, and says why. */
  protected needsBlender(p: ProjectSummary): boolean {
    return p.mode === 'models3d' && !this.env.blenderReady();
  }

  /** The projects table: columns and paging live in `dynamic/tables.<lang>.json`. */
  protected readonly tables = schemaFor({ es: tablesEs, en: tablesEn });
  protected readonly tableModel = computed(() => ({
    projects: this.visible().map((p) => ({ ...p, count: this.countOf(p), sizeBytes: this.sizeOf(p) })),
  }));

  /** What each project takes on disk, and the free space of the disk that holds them (unknown until loaded). */
  protected readonly sizes = signal<ReadonlyMap<string, number>>(new Map());
  protected readonly freeBytes = signal<number | null>(null);
  /** The disk is below the warning threshold. */
  protected readonly diskLow = signal(false);
  /** Where the server keeps the projects, when it has a media directory (its disk is the one that counts). */
  protected readonly mediaDir = signal<string | null>(null);

  /** What the mode selector held the last time it was looked at: a change in it is the user choosing, which ends a mode asked for by the address. */
  private chosen = this.modes.modes();

  /** A section opens in a tab of its own that keeps its opener, so that it can close itself (see `openSectionWindow`). */
  protected readonly openSection = openSectionWindow;

  /** Which section buttons the deployment shows (`sections` of its config.json). */
  protected readonly links = inject(SectionLinksService);

  constructor() {
    effect(() => {
      const now = this.modes.modes();
      if (now === this.chosen) return;
      this.chosen = now;
      if (this.only()) this.clearOnly();
    });
    // The labels and their counts are read again whenever the list is (a relabel or a deletion changes them), and a chosen label that is gone is dropped.
    effect(() => {
      if (!this.store.loaded()) return;
      this.store.projects();
      untracked(() => void this.labels.load());
    });
    // A project the server now gives a kind (its story was made, or it is something else) no longer needs this browser to remember it was started as a story.
    effect(() => {
      const withKind = this.store.projects().filter((p) => p.kind !== undefined).map((p) => p.id);
      untracked(() => this.started.forget(withKind));
    });
    effect(() => {
      const known = this.labels.labels();
      if (this.labels.loaded() && known.length > 0) untracked(() => this.clients.keepOnly(known.map((l) => l.name)));
    });
  }

  ngOnInit(): void {
    void this.store.load();
    void this.loadSizes();
    void this.load3dService();
  }

  /** A server with no 3D service answers 503 to the engines (read as "none"): nothing is offered then, and nothing is said. */
  private async load3dService(): Promise<void> {
    try {
      this.service3d.set((await firstValueFrom(this.library.engines())) !== null);
    } catch {
      this.service3d.set(false);
    }
  }

  private async loadSizes(): Promise<void> {
    try {
      const s = await firstValueFrom(this.api.getStorage());
      this.sizes.set(new Map(s.projects.map((p) => [p.id, p.total_bytes])));
      // With a media directory the projects live on its disk, not on the server's own.
      const disk = s.media?.disk ?? s.disk;
      this.freeBytes.set(disk.free_bytes ?? null);
      this.diskLow.set(disk.low === true);
      this.mediaDir.set(s.media?.dir ?? null);
    } catch {
      // the sizes are a convenience: the list works without them
    }
  }

  protected sizeOf(p: ProjectSummary): number | null {
    return this.sizes().get(p.id) ?? null;
  }

  protected openStorage(p: ProjectSummary): void {
    this.windows
      .open<undefined, StorageDialogData>(StorageDialogComponent, {
        data: { projectId: p.id, freeBytes: this.freeBytes() ?? undefined, mediaDir: this.mediaDir() ?? undefined }, size: 'medium' })
      .afterClosed()
      .subscribe(() => void this.loadSizes());
  }

  /** Changes the project's name, client and label by field; the store reads the list again after a save. */
  protected openDetails(p: ProjectSummary): void {
    this.windows.open<undefined, ProjectDetailsData>(ProjectDetailsDialogComponent, { data: { project: p }, size: 'medium' });
  }

  /** The versions of the project's definition: read one, restore it. */
  protected openHistory(p: ProjectSummary): void {
    this.windows.open<undefined, ProjectHistoryData>(ProjectHistoryDialogComponent, { data: { projectId: p.id }, size: 'large' });
  }

  protected async createProject(): Promise<void> {
    const choice: NewProjectChoice = {};
    const id = await firstValueFrom(
      this.dialog
        .open<ProjectNameDialogComponent, ProjectNameDialogData, string>(
          ProjectNameDialogComponent,
          {
            data: {
              title: $localize`:@@projects.createTitle:New project`,
              confirmLabel: $localize`:@@projects.createAction:Create project`,
              choice,
            },
          },
        )
        .afterClosed(),
    );
    if (id) {
      await this.store.create(id);
      // Style and quality are applied before the editor opens; if that fails the
      // project exists with the server's defaults and the editor says so.
      let notice: string | undefined;
      if (choice.style || choice.tier || choice.auto || choice.adult !== undefined) {
        notice = (await this.applyChoice(id, choice)) ? undefined : 'choice-not-applied';
      }
      const target = ['/projects', id, 'editor'];
      if (notice) await this.router.navigate(target, { state: { notice } });
      else await this.router.navigate(target);
    }
  }

  /** Writes the chosen style and quality into the new project's configuration. */
  private async applyChoice(id: string, choice: NewProjectChoice): Promise<boolean> {
    try {
      const [res, catalog] = await Promise.all([
        firstValueFrom(this.api.getConfig(id)),
        firstValueFrom(this.api.getEditCatalog()),
      ]);
      let cfg = res.parsed;
      if (!cfg) return false;
      if (choice.auto) {
        const env = await firstValueFrom(this.api.getEnvironment());
        const planned = easyConfigForNewProject(cfg, catalog.entries, machineOf(env.gpus, env.ram));
        if (!planned) return false;
        await firstValueFrom(this.api.saveConfig(id, toYaml(choice.adult === undefined ? planned : { ...planned, adult: choice.adult })));
        return true;
      }
      if (choice.style === 'edit') {
        const entry = pickEditEntry(catalog.entries, choice.editEngine);
        if (!entry) return false;
        cfg = applyEditEntry(cfg, entry);
      } else if (choice.style) {
        const entry = pickStyleEntry(catalog.entries, choice.style);
        if (!entry) return false;
        cfg = applyStyleEntry(cfg, entry);
      }
      if (choice.tier) cfg = applyTier(cfg, choice.tier, catalog.entries, loadOverrides()).config;
      if (choice.adult !== undefined) cfg = { ...cfg, adult: choice.adult };
      await firstValueFrom(this.api.saveConfig(id, toYaml(cfg)));
      return true;
    } catch {
      return false;
    }
  }

  /**
   * A project that makes 3D models: one entry to start from. The server creates every project as a video starter, so this swaps it for the models starter;
   * if the server refuses, the half-made project is removed again and the server's explanation reaches the user.
   */
  protected async createModelsProject(): Promise<void> {
    const id = await firstValueFrom(
      this.dialog
        .open<ProjectNameDialogComponent, ProjectNameDialogData, string>(ProjectNameDialogComponent, {
          data: {
            title: $localize`:@@projects.createModelsTitle:New 3D models project`,
            confirmLabel: $localize`:@@projects.createModelsAction:Create 3D models project`,
          },
        })
        .afterClosed(),
    );
    if (!id) return;
    await this.store.create(id);
    try {
      // the server's own starter holds the image model, the sampler and the steps the pictures of the texts are drawn with: they are kept
      const res = await firstValueFrom(this.api.getConfig(id));
      if (!res.parsed) throw new Error('the new project has no configuration');
      const starter = { ...res.parsed, output: { ...res.parsed.output, mode: 'models3d' }, scenes: [], models: [{ id: 'object-1', prompt: $localize`:@@m3p.starterPrompt:A small wooden chair, painted red` }] };
      await firstValueFrom(this.api.saveConfig(id, toModelsYaml(starter)));
    } catch (err) {
      await this.store.remove(id);
      throw err;
    }
    await this.store.load();
    await this.router.navigate(['/projects', id, 'models3d']);
  }

  /**
   * A project that makes songs. The server creates every project as a video
   * starter, so this switches it to music right away; if the server refuses
   * (the music models are not installed yet) the half-made project is removed
   * again and the server's explanation reaches the user.
   */
  protected async createMusicProject(): Promise<void> {
    const id = await firstValueFrom(
      this.dialog
        .open<ProjectNameDialogComponent, ProjectNameDialogData, string>(
          ProjectNameDialogComponent,
          {
            data: {
              title: $localize`:@@projects.createMusicTitle:New music project`,
              confirmLabel: $localize`:@@projects.createMusicAction:Create music project`,
            },
          },
        )
        .afterClosed(),
    );
    if (!id) return;
    await this.store.create(id);
    try {
      await firstValueFrom(this.api.saveConfig(id, musicStarterYaml(id)));
    } catch (err) {
      await this.store.remove(id);
      throw err;
    }
    await this.store.load();
    await this.router.navigate(['/projects', id, 'music']);
  }

  /**
   * A project that tells a story. The server creates every project as a video one, which is what a story needs,
   * so nothing else is written: the project is created and its story opens, where the text is given. If the
   * creation is refused nothing was made and the server's explanation reaches the user.
   */
  protected async createStoryProject(): Promise<void> {
    const id = await firstValueFrom(
      this.dialog
        .open<ProjectNameDialogComponent, ProjectNameDialogData, string>(
          ProjectNameDialogComponent,
          {
            data: {
              title: $localize`:@@projects.createStoryTitle:New story project`,
              confirmLabel: $localize`:@@projects.createStoryAction:Create story project`,
            },
          },
        )
        .afterClosed(),
    );
    if (!id) return;
    await this.store.create(id);
    this.started.add(id); // the server marks it a story only once it has one: until then this browser remembers it
    await this.router.navigate(['/story', id]);
  }

  /**
   * A video made only of motion graphics: three animated pages (a title, a list, the credits) to
   * start from. The server creates every project as a video starter, so this swaps its scenes and
   * joins them with a short fade; if the server refuses (no Chrome or Chromium to draw them) the
   * half-made project is removed again and the server's explanation reaches the user.
   */
  protected async createMotionProject(): Promise<void> {
    const id = await firstValueFrom(
      this.dialog
        .open<ProjectNameDialogComponent, ProjectNameDialogData, string>(
          ProjectNameDialogComponent,
          {
            data: {
              title: $localize`:@@projects.createMotionTitle:New motion graphics project`,
              confirmLabel: $localize`:@@projects.createMotionAction:Create project`,
            },
          },
        )
        .afterClosed(),
    );
    if (!id) return;
    await this.store.create(id);
    try {
      const res = await firstValueFrom(this.api.getConfig(id));
      if (!res.parsed) throw new Error('the new project has no configuration');
      await firstValueFrom(this.api.saveConfig(id, toYaml(motionStarterConfig(res.parsed))));
    } catch (err) {
      await this.store.remove(id);
      throw err;
    }
    await this.store.load();
    await this.router.navigate(['/projects', id, 'editor']);
  }

  /** Where "edit" leads: the music studio for a music project, the 3D models page for a 3D models one, the scene editor otherwise. */
  protected editLink(p: ProjectSummary): string[] {
    return ['/projects', p.id, p.mode === 'music' ? 'music' : p.mode === 'models3d' ? 'models3d' : 'editor'];
  }

  protected countOf(p: ProjectSummary): number {
    return p.mode === 'music' ? (p.track_count ?? 0) : p.scene_count;
  }

  protected async duplicateProject(p: ProjectSummary): Promise<void> {
    const id = await firstValueFrom(
      this.dialog
        .open<ProjectNameDialogComponent, ProjectNameDialogData, string>(
          ProjectNameDialogComponent,
          {
            data: {
              title: $localize`:@@projects.duplicateTitle:Duplicate “${p.id}:source:”`,
              confirmLabel: $localize`:@@projects.duplicateAction:Duplicate project`,
              initial: `${p.id}-copia`,
            },
          },
        )
        .afterClosed(),
    );
    if (id) {
      await this.store.duplicate(p.id, id);
    }
  }

  /**
   * Downloads the project: as a dataset (the scenes or songs, in the format the import reads, to run it
   * in another installation) or as a package (scenes.yaml and its sources). The dataset cannot carry
   * everything, and the answer says what stayed out.
   */
  protected async exportProject(p: ProjectSummary, format: 'dataset' | 'zip', strip?: true | 'all'): Promise<void> {
    try {
      const res = await firstValueFrom(this.api.exportProject(p.id, format, undefined, strip));
      const blob = res.body;
      if (!blob) return;
      const name = format === 'dataset' ? `${p.id}.dataset.json` : strip ? `${p.id}.stripped.zip` : `${p.id}.zip`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      let notes: string[] = [];
      try {
        notes = JSON.parse(decodeURIComponent(res.headers.get('X-Export-Notes') ?? '[]')) as string[];
      } catch {
        notes = [];
      }
      const count = res.headers.get('X-Export-Count');
      const head = strip === 'all' ? $localize`:@@projects.exportedStripAll:Exported “${name}:file:” without the recipe or the prompts that the pictures, videos and songs of its sources carry` : strip ? $localize`:@@projects.exportedStrip:Exported “${name}:file:” without the recipe that the pictures, videos and songs of its sources carry` : format === 'zip' ? $localize`:@@projects.exported:Exported “${name}:file:” with all its settings and the recipe of what it uses (RECIPE.md)` : $localize`:@@projects.exportedCount:Exported “${name}:file:” (${count}:count: entries, scenes only: to take the settings and the models too, export the full project)`;
      this.snack.open(notes.length > 0 ? `${head}. ${notes.join(' · ')}` : head, $localize`:@@projects.exportClose:Close`, { duration: notes.length > 0 ? 20000 : 6000 });
    } catch (err) {
      const e = err as { error?: Blob; message?: string };
      let message = e.message ?? '';
      if (e.error instanceof Blob) {
        try {
          message = (JSON.parse(await e.error.text()) as { error?: { message?: string } }).error?.message ?? message;
        } catch {
          // keep the generic message
        }
      }
      this.snack.open($localize`:@@projects.exportFailed:Could not export: ${message}:reason:`, $localize`:@@projects.exportClose:Close`, { duration: 10000 });
    }
  }

  /** An animation of the music mode opens its piece instead of the scene editor and is deleted by the piece's own route; the rest is the project's (the server keeps one for it). */
  protected readonly isAnimation = isAnimation;

  /** A story: the server says so, or it was made with the Story button and has no story yet (so no kind). */
  protected isStory(p: ProjectSummary): boolean {
    return p.kind === 'story' || (p.kind === undefined && this.started.has(p.id));
  }
  protected readonly kindLabel = projectKindLabel;

  /** The delete is the shared one (the pages inside a project use it too): the same question, the same call and the same refusals. */
  protected async deleteProject(p: ProjectSummary): Promise<void> {
    await this.deleter.confirmAndDelete(p);
  }

  protected async openPackageImport(): Promise<void> {
    const created = await firstValueFrom(
      this.windows
        .open<PackageImportResult, void>(PackageImportComponent, { size: 'large' })
        .afterClosed(),
    );
    if (created) {
      await this.store.load();
      await this.router.navigate(['/projects', created.id, created.mode === 'music' ? 'music' : 'editor']);
    }
  }

  protected async openImport(): Promise<void> {
    const created = await firstValueFrom(
      this.windows
        .open<ImportResult, void>(ImportWizardComponent, { size: 'large' })
        .afterClosed(),
    );
    if (created) {
      await this.store.load();
      // Songs are written in the studio, not in the scene editor.
      await this.router.navigate(importedRoute(created));
    }
  }
}

/** scenes.yaml of a new music project: one track to start from, nothing else. */
export function musicStarterYaml(id: string): string {
  return `project: ${id}
output:
  mode: music
tracks:
  - id: ${$localize`:@@music.starterId:track_1`}
    prompt: ${$localize`:@@music.starterPrompt:Pop ballad with piano and a warm voice`}
`;
}

/**
 * The starter scenes of a project made of motion graphics: silent pages of a few seconds each, joined
 * with a fade, that the model writes the first time a run needs them. Everything else of the project
 * (models, voice, size) stays as the server created it.
 */
export function motionStarterConfig(base: ProjectConfig): ProjectConfig {
  const scene = (id: string, motion_graphic: string, silence_seconds: number): Scene => ({
    id, motion_graphic, silence_seconds, prompt: '', negative_prompt: '', tts_text: '', speed: 1, lora: '',
  });
  return {
    ...base,
    defaults: { ...base.defaults, resolution: '1280x720', fps: 30, transition_seconds: 0.4 },
    scenes: [
      scene(
        $localize`:@@motion.starterTitleId:title`,
        $localize`:@@motion.starterTitle:A big title in the center, “My video”, with a thin golden line under it that draws from left to right, on a dark blue background`,
        4,
      ),
      scene(
        $localize`:@@motion.starterListId:ideas`,
        $localize`:@@motion.starterList:Three ideas that appear one by one with a soft animation, each with a big number on the left, on the same dark blue background`,
        7,
      ),
      scene(
        $localize`:@@motion.starterCreditsId:closing`,
        $localize`:@@motion.starterCredits:Closing credits that rise slowly: “Thanks for watching”, and below it the author's name, on the same dark blue background`,
        4,
      ),
    ],
  };
}
