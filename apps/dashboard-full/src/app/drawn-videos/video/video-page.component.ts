import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, Injector, LOCALE_ID, OnInit, afterNextRender, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { ComponentType } from '@angular/cdk/portal';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Router, RouterLink } from '@angular/router';
import { ConfirmService } from '@lab/confirm-ui';
import { prefersReducedMotion } from '@lab/motion-ui';
import { SaveLinkDirective } from '@lab/server-connection';
import { LabWindowService, WindowSize } from '@lab/window-ui';
import { firstValueFrom } from 'rxjs';

import { Lang } from '../../core/language';
import { openConfirm, openConfirmWithOption } from '../../shared/confirm/open-confirm';
import { PageHeaderComponent } from '../../shared/page-header/page-header.component';
import { Problem, explain } from '../drawn-errors';
import { languageChoices, notesOf } from '../drawn-notes';
import { clockOf, fileName, isActive, minutesOf, videoState } from '../drawn-text';
import { DrawnVideosApi } from '../drawn-videos.api';
import { FilmScene, LookDetail } from '../drawn-videos.types';
import { FilmLooksStore } from '../film-looks.store';
import { drawingPerSecond, isVertical, shapeOf } from '../format';
import { GestureJobStore } from '../gestures/gesture-job.store';
import { PictureQueue } from '../picture/picture-queue';
import { DrawnProblemComponent } from '../problem/problem.component';
import { ApplyBarComponent } from './apply-bar/apply-bar.component';
import { FilmStore } from './film.store';
import { LetterPanelComponent, LetterPanelData, LetterPanelResult } from './letter-panel/letter-panel.component';
import { FilmProgressComponent } from './progress/progress.component';
import { SceneEdits } from './scene-edits';
import { redrawnWith, secondsOf, withPhrase } from './scene-rules';
import { SceneGridComponent } from './scene-grid/scene-grid.component';
import { ScenePanelComponent, ScenePanelData, ScenePanelResult } from './scene-panel/scene-panel.component';
import { VersionMode, VersionPanelComponent, VersionPanelData, VersionPanelResult } from './version-panel/version-panel.component';
import { VideoVersionsComponent } from './versions/versions.component';

const NONE: ReadonlySet<number> = new Set();

/** A video: where the work is while it is being made, the player and the download when it is done, and its scenes, which can be changed. */
@Component({
  selector: 'app-drawn-video-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ApplyBarComponent, DrawnProblemComponent, FilmProgressComponent, MatButtonModule, MatIconModule, MatMenuModule, MatProgressBarModule, PageHeaderComponent, RouterLink, SaveLinkDirective, SceneGridComponent, VideoVersionsComponent],
  providers: [FilmStore, PictureQueue, SceneEdits],
  host: { '(window:beforeunload)': 'leaving($event)', '[style.--drawn-shape]': 'shape()' },
  templateUrl: './video-page.component.html',
  styleUrl: './video-page.component.scss',
})
export class DrawnVideoPageComponent implements OnInit {
  protected readonly store = inject(FilmStore);
  protected readonly edits = inject(SceneEdits);
  private readonly confirm = inject(ConfirmService);
  private readonly router = inject(Router);
  private readonly windows = inject(LabWindowService);
  /** Closes the panel opened last. */
  private closePanel: (() => void) | null = null;
  private readonly api = inject(DrawnVideosApi);
  private readonly looks = inject(FilmLooksStore);
  private readonly gestureJob = inject(GestureJobStore);
  /** The scene of this video with a movement being made or waiting to be chosen. */
  protected readonly waitingGesture = computed(() => {
    const scene = this.gestureJob.scene();
    const state = this.gestureJob.pending();
    return this.looks.written() && state && scene?.pieceId === this.id() ? { index: scene.index, state } : null;
  });
  private readonly lang: Lang = inject(LOCALE_ID).startsWith('es') ? 'es' : 'en';

  readonly id = input.required<string>();

  protected readonly state = computed(() => {
    const piece = this.store.piece();
    return piece ? videoState(piece) : null;
  });
  protected readonly working = computed(() => {
    const piece = this.store.piece();
    return !!piece && isActive(piece);
  });
  protected readonly lookTitle = computed(() => this.looks.looks().find((l) => l.name === this.store.piece()?.look)?.title[this.lang] ?? this.store.piece()?.look ?? '');

  /** The video is vertical: its pictures, its player and its scenes take that shape. */
  protected readonly upright = computed(() => isVertical(this.store.piece()));
  protected readonly shape = computed(() => shapeOf(this.store.piece()));
  protected readonly downloadName = computed(() => {
    const piece = this.store.piece();
    return piece ? fileName(piece) : '';
  });
  /** The server makes other versions of videos. */
  protected readonly notes = computed(() => notesOf(this.store.piece()));
  protected readonly versions = this.looks.vertical;
  /** A video with a story has other versions; while the server works on it, none is asked. */
  protected readonly canVersion = computed(() => {
    const plan = this.store.plan()?.film_plan;
    return !!this.versions() && !!plan && !this.working() && !this.planning() && !this.store.sending() && (this.state() === 'done' || !!plan.story);
  });

  /** The scenes are worth showing once the story is thought: before that the plan is only the fixed rule's. */
  protected readonly scenes = computed(() => {
    const answer = this.store.plan();
    const step = this.store.piece()?.film?.step;
    if (!answer || (this.state() !== 'done' && (step === 'listening' || step === 'planning'))) return null;
    return this.state() === 'done' || step ? answer : null;
  });
  protected readonly unsung = computed(() => this.store.plan()?.film_plan.unsung ?? []);

  protected readonly planning = computed(() => !!this.store.plan()?.planning);
  /** Scenes are changed while the server is not working on the video. */
  protected readonly editable = computed(() => !!this.scenes() && !this.working() && !this.planning() && !this.store.sending());
  /** A finished video that is not what is saved: the server says it, so it is still said after reloading. */
  protected readonly undrawn = computed(() => !!this.store.piece()?.outdated && this.state() === 'done' && !this.planning() && !this.edits.pending() && !this.store.sending());
  /** The plan as it would be applied, while there is something to apply. */
  protected readonly pendingPlan = computed(() => {
    const plan = this.store.plan()?.film_plan;
    return plan && this.edits.pending() ? this.edits.applyTo(plan) : null;
  });
  /** Drawing only what the changes touch. */
  protected readonly drawMinutes = computed(() => {
    const piece = this.store.piece();
    const perSecond = piece ? drawingPerSecond(this.looks.looks().find((l) => l.name === piece.look), piece) : 0;
    const scenes = this.store.plan()?.film_plan.scenes ?? [];
    // a change of the letter draws every scene again
    const seconds = secondsOf(scenes, redrawnWith(this.edits.letter() ? scenes.keys() : this.edits.changed().keys()));
    return perSecond && seconds ? minutesOf(seconds * perSecond) : null;
  });

  /** The scenes asked again from this page, by their number from 0. */
  private readonly asked = signal<ReadonlySet<number>>(new Set());
  /** They are marked while the server works on the video. */
  protected readonly redoing = computed(() => (this.working() || this.planning() ? this.asked() : NONE));
  /** The bar of the work, or of the story being thought, and why an order was not obeyed. */
  private readonly progress = viewChild<ElementRef<HTMLElement>>('progress');
  private readonly notice = viewChild('notice', { read: ElementRef });
  private readonly injector = inject(Injector);

  /** Why the panel of a scene could not open. */
  protected readonly panelProblem = signal<Problem | null>(null);
  private vocabulary: LookDetail | null = null;
  private opening = false;

  private readonly video = computed(() => (this.state() === 'done' ? (this.store.piece()?.video ?? '') : ''));
  /** Set once for each video: a ticket renewed while it plays must not start it again. */
  protected readonly videoUrl = signal('');
  private retried = false;

  private readonly player = viewChild<ElementRef<HTMLVideoElement>>('player');
  /** The second the player is at, once it has been used. */
  private readonly at = signal<number | null>(null);
  protected readonly playing = computed(() => {
    const at = this.at();
    if (at === null || !this.videoUrl()) return -1;
    return this.store.plan()?.film_plan.scenes.findIndex((s) => at >= s.start && at < s.end) ?? -1;
  });

  protected moved(): void {
    const video = this.player()?.nativeElement;
    if (video && (!video.paused || video.currentTime > 0)) this.at.set(video.currentTime);
  }

  protected ended(): void {
    this.at.set(null);
  }

  /** From a picture of the grid: the player goes to that second, plays and comes into sight. */
  protected seek(seconds: number): void {
    const video = this.player()?.nativeElement;
    if (!video) return;
    video.currentTime = seconds;
    this.at.set(seconds);
    video.play()?.catch(() => undefined);
    video.scrollIntoView?.({ block: 'nearest', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }

  /** Why the work did not start, said by the page that made the piece. */
  protected readonly arrivedWith = signal<Problem | null>(null);
  /** A film that failed: what to do, with the server's reason below. */
  protected readonly failure = computed<Problem>(() => ({
    message: $localize`:@@drawn.video.failed:The video was left half made. Press Continue: what is done is kept.`,
    detail: this.store.piece()?.film?.error || this.store.piece()?.error || '',
  }));

  constructor() {
    // the window is not part of the page: it must not stay over another one
    inject(DestroyRef).onDestroy(() => this.closePanel?.());
    // the page stays when it goes from a video to another one of its versions
    effect(() => {
      const id = this.id();
      untracked(() => this.open(id));
    });
    effect(() => {
      const video = this.video();
      // read here so that the address is made again when the first ticket arrives
      const url = video ? this.api.mediaUrl(video) : '';
      untracked(() => {
        if (!url) this.at.set(null);
        const has = this.videoUrl();
        if (!url || has.split('?')[0] !== url.split('?')[0] || (!has.includes('ticket=') && url.includes('ticket='))) this.videoUrl.set(url);
      });
    });
  }

  ngOnInit(): void {
    void this.looks.load();
    // a movement asked for and not chosen is told on its scene
    void this.gestureJob.open();
  }

  /** Everything said of the video that was on the page goes with it. */
  private open(id: string): void {
    this.closePanel?.();
    this.edits.clear();
    this.videoUrl.set('');
    this.at.set(null);
    this.retried = false;
    this.asked.set(NONE);
    this.panelProblem.set(null);
    this.arrivedWith.set((history.state as { problem?: Problem } | null)?.problem ?? null);
    void this.store.load(id);
  }

  /** A ticket that ran out while the page was open: the address is made again, once. */
  protected videoFailed(): void {
    if (this.retried) return;
    this.retried = true;
    this.videoUrl.set(this.api.mediaUrl(this.video()));
  }

  private async lookDetail(name: string): Promise<LookDetail> {
    if (this.vocabulary?.name !== name) this.vocabulary = await firstValueFrom(this.api.look(name));
    return this.vocabulary;
  }

  /** Opens a panel in the shared window, with the providers of the page; answers what it was closed with. */
  private openPanel<D, R>(panel: ComponentType<unknown>, data: D, maximized = false, size: WindowSize = 'large'): Promise<R | undefined> {
    const ref = this.windows.open<R, D>(panel, { data, size, maximized, flush: true, injector: this.injector, testid: 'drawn-window' });
    this.closePanel = () => ref.close();
    return firstValueFrom(ref.afterClosed());
  }

  private pictureOf(id: string, scene: FilmScene): string {
    return this.api.frameAddress(id, (scene.start + scene.end) / 2);
  }

  /** Opens the panel of the letter of the whole video, on the scene the player is at. */
  protected async openLetter(): Promise<void> {
    const answer = this.store.plan();
    const piece = this.store.piece();
    if (!answer || !piece?.look || this.opening) return;
    this.opening = true;
    this.panelProblem.set(null);
    try {
      const look = await this.lookDetail(piece.look);
      const data: LetterPanelData = {
        pieceId: piece.id,
        plan: this.edits.applyTo(answer.film_plan),
        saved: answer.film_plan,
        letters: look.lettering,
        index: Math.max(0, this.playing()),
        pictures: answer.film_plan.scenes.map((s) => this.pictureOf(piece.id, s)),
        pending: !!this.edits.letter(),
        shape: this.shape(),
        vertical: this.upright(),
      };
      const result = await this.openPanel<LetterPanelData, LetterPanelResult>(LetterPanelComponent, data);
      if (result && 'revert' in result) this.edits.letter.set(null);
      else if (result) this.edits.keepLetter(result.letter, answer.film_plan);
    } catch (e) {
      this.panelProblem.set(explain(e, $localize`:@@drawn.video.panelFailed:The choices of this look could not be read. Try again.`));
    } finally {
      this.opening = false;
    }
  }

  /** Opens the panel of a scene. */
  protected async change(index: number, write = false): Promise<void> {
    const answer = this.store.plan();
    const piece = this.store.piece();
    if (!answer || !piece?.look || this.opening) return;
    this.opening = true;
    this.panelProblem.set(null);
    try {
      const look = await this.lookDetail(piece.look);
      const plan = this.edits.applyTo(answer.film_plan);
      const scenes = plan.scenes;
      const saved = answer.film_plan.scenes[index];
      const scene = scenes[index];
      const data: ScenePanelData = {
        pieceId: piece.id,
        plan,
        index,
        number: index + 1,
        at: clockOf(scene.start),
        scene,
        saved,
        neighbourShots: [scenes[index - 1]?.shot, scenes[index + 1]?.shot].filter((s): s is string => !!s),
        look,
        picture: this.pictureOf(piece.id, saved),
        version: JSON.stringify(saved),
        pending: this.edits.changed().has(index),
        letterPending: !!this.edits.letter(),
        write,
        shape: this.shape(),
        vertical: this.upright(),
      };
      // a scene has much to show at once
      const result = await this.openPanel<ScenePanelData, ScenePanelResult>(ScenePanelComponent, data, true);
      if (result && 'revert' in result) this.edits.revert(index);
      else if (result) {
        this.edits.keep(index, result.scene, saved);
        for (const other of result.also) this.edits.keep(other, withPhrase(scenes[other], result.scene), answer.film_plan.scenes[other]);
        if (result.goTo) void this.router.navigateByUrl(result.goTo);
      }
    } catch (e) {
      this.panelProblem.set(explain(e, $localize`:@@drawn.video.panelFailed:The choices of this look could not be read. Try again.`));
    } finally {
      this.opening = false;
    }
  }

  /** The window of another version; the page of the new video opens when one is made. */
  protected async anotherVersion(mode: VersionMode): Promise<void> {
    const answer = this.store.plan();
    const piece = this.store.piece();
    if (!answer || !piece || this.opening) return;
    this.opening = true;
    this.panelProblem.set(null);
    this.player()?.nativeElement.pause?.();
    let made = '';
    const data: VersionPanelData = {
      piece,
      mode,
      video: this.videoUrl(),
      duration: answer.film_plan.scenes.at(-1)?.end ?? 0,
      look: this.looks.looks().find((l) => l.name === piece.look),
      pending: this.edits.pending(),
      made: (id) => (made = id),
    };
    const result = await this.openPanel<VersionPanelData, VersionPanelResult>(VersionPanelComponent, data, mode === 'excerpt', mode === 'excerpt' ? 'large' : 'small');
    this.opening = false;
    if (made) void this.router.navigate(['/drawn-videos', made]);
    else if (result === 'apply') await this.apply();
  }

  protected async apply(): Promise<void> {
    const plan = this.store.plan()?.film_plan;
    if (!plan) return;
    const changed = new Set(this.edits.letter() ? plan.scenes.keys() : this.edits.changed().keys());
    if (await this.store.apply(this.edits.applyTo(plan))) {
      this.asked.set(changed);
      this.edits.clear();
    }
    this.goUp();
  }

  protected async discard(): Promise<void> {
    if (await this.confirmLoss($localize`:@@drawn.video.discardTitle:Discard the changes?`, $localize`:@@drawn.video.discardConfirm:Discard the changes`)) this.edits.clear();
  }

  /** The route asks before leaving: a change not applied would be lost. */
  canLeave(): boolean | Promise<boolean> {
    return !this.edits.pending() || this.confirmLoss($localize`:@@drawn.video.leaveTitle:Leave without applying the changes?`, $localize`:@@drawn.video.leaveConfirm:Leave and lose them`);
  }

  protected leaving(event: BeforeUnloadEvent): void {
    if (this.edits.pending()) event.preventDefault();
  }

  private confirmLoss(title: string, confirmLabel: string): Promise<boolean> {
    const count = this.edits.count();
    const lost = count === 1 ? $localize`:@@drawn.video.lostOne:The change of one scene, not applied` : $localize`:@@drawn.video.lostMany:The changes of ${count}:count: scenes, not applied`;
    const letter = $localize`:@@drawn.video.lostLetter:The change of the lettering, not applied`;
    return firstValueFrom(openConfirm(this.confirm, { title, confirmLabel, destructive: true, lost: [...(count ? [lost] : []), ...(this.edits.letter() ? [letter] : [])] }));
  }

  protected readonly languages = computed(() => languageChoices(this.store.piece()));

  /** Hearing the song again in another language: it says first what is lost. */
  protected async listenIn(code: string, name: string): Promise<void> {
    const sure = await firstValueFrom(
      openConfirm(this.confirm, {
        title: $localize`:@@drawn.relisten.title:Listen to the song again in ${name}:language:?`,
        confirmLabel: $localize`:@@drawn.relisten.confirm:Listen again`,
        destructive: true,
        lost: [$localize`:@@drawn.relisten.lost:The times of words moved by hand and the words corrected in the verses.`],
      }),
    );
    if (sure) await this.store.relisten(code);
  }

  /** Another story: said before asking what happens to the scenes the person changed. */
  protected async thinkAgain(): Promise<void> {
    const mine = this.store.plan()?.film_plan.scenes.filter((s) => s.by === 'person').length ?? 0;
    const kept =
      mine === 0
        ? $localize`:@@drawn.story.plain:The story is thought again and the video is drawn again.`
        : mine === 1
          ? $localize`:@@drawn.story.keptOne:The scene you changed is kept. The others are thought again and the video is drawn again.`
          : $localize`:@@drawn.story.keptMany:The ${mine}:count: scenes you changed are kept. The others are thought again and the video is drawn again.`;
    const answer = await firstValueFrom(
      openConfirmWithOption(this.confirm, {
        title: $localize`:@@drawn.story.title:Think the story again?`,
        message: kept,
        confirmLabel: $localize`:@@drawn.story.confirm:Think another story`,
        ...(mine ? { option: $localize`:@@drawn.story.throw:Throw away the scenes I changed too` } : {}),
      }),
    );
    if (!answer.confirmed) return;
    const all = !!mine && answer.option;
    const scenes = this.store.plan()?.film_plan.scenes ?? [];
    this.asked.set(new Set(scenes.flatMap((s, i) => (all || s.by !== 'person' ? [i] : []))));
    await this.store.think(all);
    this.goUp();
  }

  /** The person is down among the scenes: the page goes up to what the server answered, a refusal or the work. */
  private goUp(): void {
    afterNextRender(
      () => {
        const to: HTMLElement | undefined = (this.store.problem() ? this.notice() : this.progress())?.nativeElement;
        to?.scrollIntoView?.({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
      },
      { injector: this.injector },
    );
  }

  protected resume(): void {
    this.arrivedWith.set(null);
    void this.store.resume();
  }
}
