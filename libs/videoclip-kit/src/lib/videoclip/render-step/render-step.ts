import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';
import { DynamicFormComponent } from '@core/dynamic-forms';
import { pickSchema } from '@lab/forms-kit';
import { AutoAnimateDirective } from '@lab/motion-ui';

import { formatBytes, formatDuration } from '../../core/format';
import { Router, RouterLink } from '@angular/router';

import { LanguageService } from '../../core/language';
import { VIDEOCLIP_OPTIONS } from '../../core/options';
import { textsFor } from '../../core/texts';
import { withOptions } from '../../core/with-options';
import type { GpuPlanChoice, LyricsFrom, PieceLyrics } from '../../port/model';
import { VideoclipStore } from '../videoclip.store';
import enPiece from './dynamic/render-piece.en.json';
import esPiece from './dynamic/render-piece.es.json';
import enProject from './dynamic/render-project.en.json';
import esProject from './dynamic/render-project.es.json';
import { GpuPlanView } from './gpu-plan/gpu-plan';
import { launchFacts } from './launch-summary/launch-facts';
import { LaunchSummary, type GoTo } from './launch-summary/launch-summary';
import { RenderStore } from './render.store';
import { ScenesView } from './scenes-view/scenes-view';
import { SaveLinkDirective } from '@lab/server-connection';

type FormModel = Record<string, unknown>;
type Asking = 'all' | 'unused' | 'every' | null;

/** The last step: the scenes of the project, its estimate, the run with its progress, the video, the clips in a piece and the cache. */
@Component({
  selector: 'lab-render-step',
  imports: [DynamicFormComponent, AutoAnimateDirective, RouterLink, ScenesView, GpuPlanView, LaunchSummary, MatIconModule, MatTooltip, SaveLinkDirective],
  providers: [RenderStore],
  templateUrl: './render-step.html',
  styleUrl: './render-step.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RenderStep {
  protected readonly store = inject(RenderStore);
  private readonly clip = inject(VideoclipStore);
  private readonly lang = inject(LanguageService).lang;
  protected readonly t = textsFor(this.lang);
  protected readonly bytes = formatBytes;
  protected readonly duration = formatDuration;

  private readonly baseProject = pickSchema('render-project', { en: enProject, es: esProject }, this.lang);
  private readonly basePiece = pickSchema('render-piece', { en: enPiece, es: esPiece }, this.lang);

  protected readonly form = signal<FormModel>({ project: this.clip.made()?.id ?? '' });
  protected readonly formValid = signal(false);
  protected readonly choice = signal<FormModel>({ piece: '', replace: false });
  protected readonly choiceValid = signal(false);
  protected readonly asking = signal<Asking>(null);
  /** The summary of the run is open: the run starts only from it. */
  protected readonly launching = signal(false);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly runLinkOf = inject(VIDEOCLIP_OPTIONS, { optional: true })?.runLink;
  private readonly router = inject(Router, { optional: true });
  /** Where the run that goes (or went) is, if the host says so. */
  protected readonly runLink = computed(() => {
    const run = this.store.run();
    return this.runLinkOf && run ? [...this.runLinkOf(run.id)] : null;
  });
  private readonly pieceLinkOf = inject(VIDEOCLIP_OPTIONS, { optional: true })?.pieceLink;
  /** Where the piece the clips went into is, if the host says so. */
  protected readonly pieceLink = computed(() => (this.pieceLinkOf && this.store.usedIn() ? [...this.pieceLinkOf(this.store.usedIn())] : null));

  protected readonly projectSchema = this.baseProject;
  protected readonly pieceSchema = computed(() => withOptions(this.basePiece, 'piece', this.store.pieces().map((p) => ({ value: p.id, label: p.title }))));
  /** The cards chosen for the run: empty is the server's choice (the one with the most free memory), `all` is every card, and a number is that one. */
  protected readonly gpuChoice = signal('');
  protected readonly gpus = this.store.gpus;
  /** How the cards share the work of the run (empty: Automatic), and the plan the server says that gives. */
  protected readonly planChoice = this.store.planChoice;
  /** What goes in `gpu` of the run: the indexes of the cards joined by commas, or nothing. */
  protected readonly gpuValue = computed(() => {
    const choice = this.gpuChoice();
    if (choice === 'all') return this.gpus().length > 1 ? this.gpus().map((g) => g.index).join(',') : undefined;
    return choice === '' ? undefined : choice;
  });
  /** What the pieces not named show on the video, and what each piece named shows instead (empty: as the rest). */
  protected readonly lyricsMode = signal<PieceLyrics>('karaoke');
  /** The project has lyrics now (its config has the `subtitles` block the server writes), so the person sees what pressing the button will do: change them, or take them away. */
  protected readonly hasLyrics = computed(() => /^subtitles:/m.test(this.store.opened()?.yaml ?? ''));
  protected readonly lyricsPieces = signal<Readonly<Record<number, PieceLyrics>>>({});
  /** Some piece was named to show words, though the general mode shows none. */
  protected readonly hasPieceLyrics = computed(() => Object.values(this.lyricsPieces()).some((m) => m !== 'none'));
  protected readonly chopPieces = computed(() => this.clip.chop()?.pieces ?? []);
  /** Where the words come from, as the person chose it (empty: it is worked out). */
  private readonly lyricsFromChosen = signal<LyricsFrom | ''>('');
  /** From the project's own pieces unless the cut has the words (then its lines, with the ones corrected by hand, are used): a cut with no words or no cut at all cannot give them. */
  protected readonly lyricsFrom = computed<LyricsFrom>(() => this.lyricsFromChosen() || (this.chopPieces().length > 0 && !this.noWords() ? 'chop' : 'project'));
  /** The cut has no words at all (the song's words were not heard): there is nothing to draw, whatever is asked. */
  protected readonly noWords = computed(() => this.chopPieces().length > 0 && this.chopPieces().every((p) => p.lines.length === 0));
  /** Something was asked to show and the server says no piece shows words: told as it is, not as if the person had taken the words away. */
  protected readonly nothingShown = computed(() => {
    const done = this.store.lyrics();
    return done !== null && !done.lyricsFile && (this.lyricsMode() !== 'none' || Object.values(this.lyricsPieces()).some((m) => m !== 'none'));
  });
  protected readonly idle = computed(() => this.store.busy() === null && !this.store.running());
  protected readonly name = computed(() => String(this.form()['project'] ?? '').trim());
  protected readonly sceneLines = computed(() => this.store.run()?.scenes ?? []);
  protected readonly skipped = computed(() => (this.store.freedAll()?.skipped ?? []).map((s) => s.id).join(', '));
  protected readonly busyRefusal = computed(() => this.store.failure()?.kind === 'busy');
  /** A failure of the scenes view shows its own lines there. */
  protected readonly generalFailure = computed(() => {
    const f = this.store.failure();
    return f && f.status !== 422 ? f : null;
  });

  constructor() {
    this.store.loadGpus();
    // The project made in this visit opens by itself; any other is named by the person.
    effect(() => {
      const made = this.clip.made();
      if (made) untracked(() => this.open(made.id));
    });
    // A project of the song's list asked to be opened here.
    effect(() => {
      const target = this.clip.renderTarget();
      if (target) {
        untracked(() => {
          this.open(target);
          this.clip.renderTarget.set('');
        });
      }
    });
    // A piece is chosen when there is only one.
    effect(() => {
      const pieces = this.store.pieces();
      if (pieces.length === 1) untracked(() => this.choice.update((c) => ({ ...c, piece: pieces[0].id })));
    });
    inject(DestroyRef).onDestroy(() => this.store.close());
  }

  /** What the summary says: read from the project and the steps before this one, never asked of the server (but the estimate, which is asked once if the step has none). */
  protected readonly launchSummary = computed(() => {
    const opened = this.store.opened();
    if (!opened) return null;
    return launchFacts({
      project: this.store.project(),
      opened,
      made: this.clip.made(),
      gpuChoice: this.gpuChoice(),
      gpuValue: this.gpuValue(),
      plan: this.store.plan(),
      estimate: this.store.estimate(),
      estimating: this.store.busy() === 'estimate',
      estimateRefused: this.store.estimateRefused(),
      chop: this.clip.chop(),
      direction: this.clip.direction(),
    });
  });

  /** Run was pressed: the summary opens, and nothing starts until it says Run. */
  protected ask(): void {
    if (!this.idle() || !this.launchSummary()) return;
    this.launching.set(true);
    if (!this.store.estimate() && this.store.busy() === null) this.store.askEstimate();
  }

  /** Run in the summary. */
  protected launch(): void {
    this.launching.set(false);
    this.start();
  }

  /** Goes to where a fault is: a step on its first piece, or the part of this step that has it. */
  protected goTo(target: GoTo): void {
    this.launching.set(false);
    if (target.step !== 'render') {
      this.clip.goToPiece(target.step, target.piece ?? null);
      return;
    }
    const part = this.host.nativeElement.querySelector('[data-testid="render-plan"], [data-testid="render-estimate"]') as HTMLElement | null;
    part?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
  }

  /** Launches the run on the cards chosen and goes to it, where its progress, its cards and its memory are followed. */
  protected start(): void {
    this.store.start(this.gpuValue(), (id) => {
      const link = this.runLinkOf?.(id);
      if (link && this.router) void this.router.navigate([...link]);
    });
  }

  /** The cards as a combo says them: the name, its memory and how much of it is free. */
  protected gpuOption(index: number): string {
    const g = this.gpus().find((x) => x.index === index);
    return g ? this.t.render.gpuOption(g) : String(index);
  }

  protected hearWords(): void {
    if (this.idle()) this.store.hearWords();
  }

  protected chooseLyricsFrom(value: string): void {
    this.lyricsFromChosen.set(value as LyricsFrom);
  }

  protected chooseLyrics(value: string): void {
    this.lyricsMode.set(value as PieceLyrics);
  }

  protected choosePieceLyrics(n: number, value: string): void {
    this.lyricsPieces.update((all) => {
      const { [n]: _gone, ...rest } = all;
      return value === '' ? rest : { ...rest, [n]: value as PieceLyrics };
    });
  }

  /** Puts the lyrics chosen on the project that exists: its scenes and its cache stay, and the next run draws only the words again. */
  protected applyLyrics(): void {
    if (this.idle()) this.store.setLyrics(this.lyricsMode(), this.lyricsPieces(), this.lyricsFrom());
  }

  protected choosePlan(value: string): void {
    this.store.choosePlan(value as GpuPlanChoice);
  }

  protected chooseGpu(value: string): void {
    this.gpuChoice.set(value);
  }

  protected open(project: string = this.name()): void {
    if (!project) return;
    this.form.set({ project });
    this.store.open(project);
  }

  protected use(): void {
    const c = this.choice();
    if (this.choiceValid() && this.idle()) this.store.useClips(String(c['piece']), c['replace'] === true);
  }

  protected confirm(): void {
    const what = this.asking();
    this.asking.set(null);
    if (what === 'every') this.store.freeAllCache();
    else if (what) this.store.freeCache(what === 'unused');
  }
}
