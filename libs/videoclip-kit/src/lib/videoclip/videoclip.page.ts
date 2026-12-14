import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';
import { ConfirmDelete, type ConfirmRequest } from '@lab/confirm-ui';
import { AutoAnimateDirective } from '@lab/motion-ui';

import { LanguageService } from '../core/language';
import { revealTop, revealWhenSettled } from '../core/reveal';
import { textsFor, type StepId } from '../core/texts';
import { CastStep } from './cast-step/cast-step';
import { ChopStep } from './chop-step/chop-step';
import { ProjectStep } from './project-step/project-step';
import { PromptsStep } from './prompts-step/prompts-step';
import { SongLost } from './song-lost/song-lost';
import { RenderStep } from './render-step/render-step';
import { TreatmentStep } from './treatment-step/treatment-step';
import { VideoclipStore } from './videoclip.store';
import { VideoclipsTab } from './videoclips-tab/videoclips-tab';

export type PageTab = 'generation' | 'videoclips';

/**
 * The page of one song: its videoclip, step by step. The song's triple (`project`, `track` and `variant`) is read from the route, so a host does not need to bind
 * route parameters to inputs; the inputs are for who draws the page by hand (and the tests).
 */
@Component({
  selector: 'lab-videoclip-page',
  imports: [CastStep, ChopStep, ProjectStep, PromptsStep, RenderStep, TreatmentStep, SongLost, VideoclipsTab, AutoAnimateDirective, ConfirmDelete, MatIconModule, MatTooltip],
  providers: [VideoclipStore],
  templateUrl: './videoclip.page.html',
  styleUrl: './videoclip.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VideoclipPage {
  readonly project = input<string>();
  readonly track = input<string>();
  readonly variant = input<string | number>();
  private readonly route = inject(ActivatedRoute, { optional: true });
  private readonly params = this.route ? toSignal(this.route.paramMap) : () => undefined;
  private readonly router = inject(Router, { optional: true });
  private readonly queryTab = this.route ? toSignal(this.route.queryParamMap) : () => undefined;

  /** The tab open: the steps that make the videoclip, or the list of the videoclips made from the song. The address says it (`?tab=videoclips`). */
  protected readonly tab = signal<PageTab>('generation');
  /** The list is built the first time its tab opens and kept after, so coming back finds it as it was; the steps are only hidden, never destroyed. */
  protected readonly listOpened = signal(false);
  protected readonly tabs: readonly PageTab[] = ['generation', 'videoclips'];

  protected readonly store = inject(VideoclipStore);
  protected readonly t = textsFor(inject(LanguageService).lang);
  protected readonly steps = this.store.steps;
  protected readonly step = this.store.step;
  protected readonly label = computed(() => {
    const song = this.store.song();
    return song ? this.t.song(song.project, song.track, song.variant) : '';
  });
  /** What the question before starting from zero says: what goes with the chop and, apart, what stays. */
  protected readonly startOverRequest: ConfirmRequest = {
    question: this.t.startOver.question,
    confirmLabel: this.t.startOver.confirm,
    lost: this.t.startOver.lost,
    kept: this.t.startOver.kept,
  };
  /** The projects already made from this song when its chop is there and nothing after it is (the song was started from zero, or its treatment was never written): they can be opened in Render and have their lyrics changed without going through the steps again. */
  protected readonly shortcut = computed(() => (this.store.chop() && !this.store.treatment() ? this.store.songProjects() : []));
  /** What the open step waits for, if it cannot be done yet. */
  protected readonly need = computed(() => this.steps().find((s) => s.id === this.step())?.need ?? null);

  /** The steps and the buttons under the open one: the page goes down to the buttons when a job ends, and up to the steps when the person moves to another step. */
  private readonly stepsNav = viewChild<ElementRef<HTMLElement>>('stepsNav');
  private readonly pagerNav = viewChild<ElementRef<HTMLElement>>('pagerNav');

  /** The step before the open one, and the one after it: the buttons under the step go to them. The next one may be locked (it then says what it waits for). */
  protected readonly previous = computed(() => this.steps()[this.steps().findIndex((s) => s.id === this.step()) - 1] ?? null);
  protected readonly next = computed(() => {
    const at = this.steps().findIndex((s) => s.id === this.step());
    return at >= 0 ? (this.steps()[at + 1] ?? null) : null;
  });

  constructor() {
    // The projects made from the song are read when the page opens on it: the shortcut under the steps needs them, whatever tab is open.
    effect(() => {
      this.store.song();
      untracked(() => this.store.loadSongProjects());
    });
    // The list of the projects of the song asked for one to be opened in Render: that step is in the other tab.
    effect(() => {
      if (this.store.renderTarget()) untracked(() => this.showTab('generation'));
    });
    // The screen is long: when a job ends (the chop, the treatment, the prompts, the project…) the page goes down to the buttons under the step, so what to do next is in sight.
    let wasBusy = false;
    effect(() => {
      const busy = this.store.busy() !== null;
      const ended = wasBusy && !busy;
      wasBusy = busy;
      if (ended) untracked(() => revealWhenSettled(() => this.pagerNav()?.nativeElement));
    });
    // The address decides the tab (a link to `?tab=videoclips` opens the list); with no router the tab is only a signal.
    effect(() => {
      const asked = this.queryTab()?.get('tab');
      this.open(asked === 'videoclips' ? 'videoclips' : 'generation');
    });
    // A different song (the route changed) is read again, from its first open step.
    effect(() => {
      const from = this.params();
      const project = this.project() ?? from?.get('project') ?? '';
      const track = this.track() ?? from?.get('track') ?? '';
      const variant = Number(this.variant() ?? from?.get('variant'));
      if (project && track && Number.isInteger(variant) && variant >= 0) this.store.open({ project, track, variant });
    });
  }

  private open(tab: PageTab): void {
    this.tab.set(tab);
    if (tab === 'videoclips') this.listOpened.set(true);
  }

  /** Switches the tab and writes it in the address (replacing the entry, so Back leaves the page, not the tab), keeping the rest of the address. */
  protected showTab(tab: PageTab): void {
    this.open(tab);
    if (this.router && this.route) void this.router.navigate([], { relativeTo: this.route, queryParams: { tab: tab === 'generation' ? null : tab }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  /** Arrow keys move between the tabs, as a tab list does. */
  protected tabKey(event: KeyboardEvent): void {
    const at = this.tabs.indexOf(this.tab());
    const next = event.key === 'ArrowRight' ? at + 1 : event.key === 'ArrowLeft' ? at - 1 : event.key === 'Home' ? 0 : event.key === 'End' ? this.tabs.length - 1 : -1;
    if (next < 0) return;
    event.preventDefault();
    const tab = this.tabs[(next + this.tabs.length) % this.tabs.length];
    this.showTab(tab);
    queueMicrotask(() => document.getElementById(`videoclip-tab-${tab}`)?.focus());
  }

  /** The buttons under the step: moves to another step and shows it from its top. */
  protected move(id: StepId): void {
    this.go(id);
    queueMicrotask(() => revealTop(this.stepsNav()?.nativeElement));
  }

  /** A step that is locked does not open: its tooltip says what it waits for. */
  protected go(id: StepId): void {
    if (this.steps().find((s) => s.id === id)?.enabled) this.store.go(id);
  }

  /** What the colour of a step means, and what a locked one waits for: the tooltip and the accessible name. */
  protected hint(id: StepId): string {
    const s = this.steps().find((x) => x.id === id);
    if (!s) return '';
    return s.need ? `${this.t.stepHint[s.state]} ${this.t.needs[s.need]}` : this.t.stepHint[s.state];
  }
}
