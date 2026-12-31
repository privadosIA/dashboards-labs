import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSliderModule } from '@angular/material/slider';
import { DynamicFormComponent } from '@core/dynamic-forms';
import { AutoAnimateDirective } from '@lab/motion-ui';
import { LAB_WINDOW_DATA, LabWindowRef, setWindowTitle } from '@lab/window-ui';
import { Subscription, firstValueFrom } from 'rxjs';

import { schemaFor } from '../../../shared/dynamic/schema-loader';
import { Problem, explain } from '../../drawn-errors';
import { clockOf, minutesOf, partOf } from '../../drawn-text';
import { DrawnVideosApi } from '../../drawn-videos.api';
import { DrawnPiece, Excerpt, VersionRequest } from '../../drawn-videos.types';
import { Format, LookSpeed, drawingPerSecond, isVertical, shapeOf, versionSize } from '../../format';
import { FormatChoiceComponent } from '../../format-choice/format-choice.component';
import formsEn from './dynamic/forms.en.json';
import formsEs from './dynamic/forms.es.json';

export type VersionMode = 'whole' | 'excerpt';

export interface VersionPanelData {
  piece: DrawnPiece;
  mode: VersionMode;
  /** The video there is, to hear an excerpt before it is made; empty when there is none. */
  video: string;
  /** How long the song of the video is, in seconds. */
  duration: number;
  /** How long its look takes to draw; a version draws and does nothing else. */
  look?: LookSpeed;
  /** There are changes of scenes that are not applied. */
  pending: boolean;
  /** Told as soon as the new video exists, however the window is closed afterwards. */
  made: (id: string) => void;
}

/** The person wants their changes applied before asking for a version. */
export type VersionPanelResult = 'apply' | undefined;

const SHORTEST = 15;
const LONGEST = 60;
/** A cut further than this from what was asked was moved. */
const MOVED = 0.05;

function whyOf(why: Excerpt['why']): string {
  switch (why) {
    case 'chorus':
      return $localize`:@@drawn.version.chorus:The chorus`;
    case 'repeated':
      return $localize`:@@drawn.version.repeated:What is repeated`;
    case 'loudest':
      return $localize`:@@drawn.version.loudest:The loudest part`;
    default:
      return $localize`:@@drawn.version.start:The beginning`;
  }
}

/** Another version of a video: the whole of it in the other format, or a part of its song. The video it comes from stays. */
@Component({
  selector: 'app-drawn-version-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AutoAnimateDirective, DynamicFormComponent, FormatChoiceComponent, MatButtonModule, MatIconModule, MatProgressBarModule, MatSliderModule],
  templateUrl: './version-panel.component.html',
  styleUrl: './version-panel.component.scss',
  host: { '[style.--drawn-shape]': 'shape', '[class.whole]': '!excerpt || !data.video' },
})
export class VersionPanelComponent {
  private readonly window = inject<LabWindowRef<VersionPanelResult>>(LabWindowRef);
  protected readonly data = inject<VersionPanelData>(LAB_WINDOW_DATA);
  private readonly api = inject(DrawnVideosApi);

  protected readonly upright = isVertical(this.data.piece);
  protected readonly shape = shapeOf(this.data.piece);
  protected readonly excerpt = this.data.mode === 'excerpt';
  protected readonly windowTitle = setWindowTitle(
    this.excerpt
      ? $localize`:@@drawn.version.excerptTitle:Excerpt for social networks`
      : this.upright
        ? $localize`:@@drawn.version.alsoHorizontal:Also in horizontal`
        : $localize`:@@drawn.version.alsoVertical:Also in vertical`,
  );
  protected readonly tooShort = this.excerpt && this.data.duration < SHORTEST;
  protected readonly clock = clockOf;

  protected readonly schema = schemaFor({ es: formsEs, en: formsEn });
  protected readonly seconds = signal(30);
  /** The form writes in the object it is given: a copy. */
  protected readonly lengthModel = computed(() => ({ seconds: String(this.seconds()) }));
  /** `null` while they are asked for. */
  private readonly proposals = signal<Excerpt[] | null>(null);
  protected readonly loading = computed(() => this.proposals() === null);
  protected readonly estimated = signal(false);
  protected readonly cards = computed(() =>
    (this.proposals() ?? []).map((e, index) => {
      const from = clockOf(e.from);
      const to = clockOf(e.to);
      return { index, from: e.from, to: e.to, span: `${from} – ${to}`, why: whyOf(e.why), line: e.first_line ?? '', listen: $localize`:@@drawn.version.listenFrom:Listen from ${from}:from: to ${to}:to:` };
    }),
  );

  /** The proposal chosen, or the bounds the person sets. */
  protected readonly chosen = signal<number | 'mine'>(0);
  protected readonly mine = signal({ from: 0, to: Math.min(30, this.data.duration) });
  protected readonly format = signal<Format>(this.excerpt || !this.upright ? 'vertical' : 'horizontal');

  private readonly bounds = computed(() => {
    if (!this.excerpt) return null;
    const chosen = this.chosen();
    return chosen === 'mine' ? this.mine() : (this.proposals()?.[chosen] ?? null);
  });
  private readonly lasts = computed(() => {
    const bounds = this.bounds();
    return bounds ? bounds.to - bounds.from : this.data.duration;
  });
  protected readonly badLength = computed(() => this.excerpt && !!this.bounds() && (this.lasts() < SHORTEST - MOVED || this.lasts() > LONGEST + MOVED));
  protected readonly lastsText = computed(() => clockOf(this.lasts()));
  protected readonly minutes = computed(() => {
    const perSecond = drawingPerSecond(this.data.look, versionSize(this.data.piece, this.format()));
    if (!perSecond || (this.excerpt && (!this.bounds() || this.badLength()))) return null;
    return minutesOf(this.lasts() * perSecond);
  });

  protected readonly sending = signal(false);
  protected readonly problem = signal<Problem | null>(null);
  /** Where the new video was cut, when it is not where it was asked. */
  protected readonly moved = signal<{ from: string; to: string } | null>(null);
  protected readonly ready = computed(() => !this.sending() && !this.tooShort && (!this.excerpt || (!!this.bounds() && !this.badLength())));
  /** The nearest places the server can cut at, when it could not where it was asked. */
  protected readonly places = computed(() => {
    const problem = this.problem();
    if (problem?.reason !== 'excerpt_no_place') return [];
    return (['from_before', 'from_after', 'to_before', 'to_after'] as const).flatMap((key) => {
      const at = problem.values?.[key];
      if (at === undefined) return [];
      const end = key.startsWith('to');
      const time = clockOf(at);
      return [{ key, end, at, label: end ? $localize`:@@drawn.version.endAt:End at ${time}:time:` : $localize`:@@drawn.version.startAt:Start at ${time}:time:` }];
    });
  });

  private readonly player = viewChild<ElementRef<HTMLVideoElement>>('player');
  /** Where what is being heard ends. */
  private stopAt: number | null = null;
  /** Which part is being heard: its button stops it. */
  protected readonly playing = signal<number | 'mine' | null>(null);
  protected readonly stopText = $localize`:@@drawn.video.stop:Stop`;

  constructor() {
    // closing the window, however it is closed, stops the sound
    effect((onCleanup) => {
      const video = this.player()?.nativeElement;
      onCleanup(() => video?.pause?.());
    });
    effect((onCleanup) => {
      const seconds = this.seconds();
      if (!this.excerpt || this.tooShort) return;
      // only the length asks again: what an answer reads and writes does not
      const asked = untracked(() => this.propose(seconds));
      onCleanup(() => asked.unsubscribe());
    });
  }

  private propose(seconds: number): Subscription {
    // the parts there were go, and with them the buttons that stop them
    if (untracked(this.playing) !== null) this.stop();
    this.proposals.set(null);
    this.problem.set(null);
    return this.api.excerpts(this.data.piece.id, seconds).subscribe({
      next: ({ excerpts, words_estimated }) => {
        this.proposals.set(excerpts);
        this.estimated.set(words_estimated);
        if (this.chosen() !== 'mine') this.chosen.set(excerpts.length ? 0 : 'mine');
      },
      error: (e) => {
        this.proposals.set([]);
        this.chosen.set('mine');
        this.problem.set(explain(e, $localize`:@@drawn.version.proposalsFailed:The parts of the song could not be read. Choose it yourself, or try again.`));
      },
    });
  }

  protected length(next: Record<string, unknown>): void {
    const seconds = Number(next['seconds']);
    if (seconds && seconds !== this.seconds()) this.seconds.set(seconds);
  }

  protected choose(index: number): void {
    this.chosen.set(index);
    this.problem.set(null);
  }

  /** The bounds are the person's: they start at what was chosen. */
  protected chooseMine(): void {
    if (this.chosen() === 'mine') return;
    const at = this.bounds();
    const from = at?.from ?? 0;
    const to = Math.min(this.data.duration, at?.to ?? from + this.seconds());
    this.mine.set({ from: Math.max(0, Math.min(from, to - SHORTEST)), to });
    this.chosen.set('mine');
    this.problem.set(null);
  }

  /** Moves the start of the person's excerpt, or its end. */
  protected bound(end: boolean, value: number): void {
    if ((end ? this.mine().to : this.mine().from) === value) return;
    this.mine.update((mine) => (end ? { ...mine, to: value } : { ...mine, from: value }));
    this.problem.set(null);
    if (this.playing() !== null) this.stop();
    this.seek(value);
  }

  protected use(place: { end: boolean; at: number }): void {
    this.bound(place.end, place.at);
  }

  /** Plays a part, or stops it when it is the one playing. */
  protected listen(part: number | 'mine', from: number, to: number): void {
    const video = this.player()?.nativeElement;
    if (!video) return;
    if (this.playing() === part) {
      this.stop();
      return;
    }
    this.seek(from);
    this.stopAt = to;
    this.playing.set(part);
    video.play?.()?.catch(() => this.stop());
  }

  protected heard(): void {
    const video = this.player()?.nativeElement;
    if (video && this.stopAt !== null && video.currentTime >= this.stopAt) this.stop();
  }

  /** Paused with the player's own buttons, or at the end of the song. The event comes late: one already playing again is left alone. */
  protected paused(): void {
    if (!this.player()?.nativeElement.paused) return;
    this.stopAt = null;
    this.playing.set(null);
  }

  private stop(): void {
    this.stopAt = null;
    this.playing.set(null);
    this.player()?.nativeElement.pause?.();
  }

  private seek(seconds: number): void {
    const video = this.player()?.nativeElement;
    this.stopAt = null;
    if (video) video.currentTime = seconds;
  }

  protected async make(): Promise<void> {
    if (!this.ready()) return;
    const bounds = this.bounds();
    const body: VersionRequest = { format: this.format(), ...(bounds ? { from: bounds.from, to: bounds.to } : {}) };
    this.stop();
    this.sending.set(true);
    this.problem.set(null);
    let made: DrawnPiece;
    try {
      made = await firstValueFrom(this.api.version(this.data.piece.id, body));
    } catch (e) {
      this.problem.set(explain(e, $localize`:@@drawn.new.failed:The video could not be made. Try again.`));
      this.sending.set(false);
      return;
    }
    this.data.made(made.id);
    const { from, to } = made.version_of ?? {};
    if (bounds && from !== undefined && to !== undefined && (Math.abs(from - bounds.from) > MOVED || Math.abs(to - bounds.to) > MOVED)) {
      // where it was asked counts in the song of this video; what is said, in the whole song, as the new video's page does
      const part = partOf(made) ?? { from, to };
      this.moved.set({ from: clockOf(part.from), to: clockOf(part.to) });
      return;
    }
    this.close();
  }

  protected applyFirst(): void {
    this.close('apply');
  }

  protected close(result?: VersionPanelResult): void {
    this.window.close(result);
  }
}
