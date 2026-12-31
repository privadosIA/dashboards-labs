import { ChangeDetectionStrategy, Component, LOCALE_ID, OnInit, computed, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Router, RouterLink } from '@angular/router';
import { DynamicFormComponent } from '@core/dynamic-forms';
import { firstValueFrom } from 'rxjs';

import { EnvironmentReport, LibrarySong } from '../../core/api.models';
import { ApiService } from '../../core/api.service';
import { AvailabilityStore } from '../../core/availability.store';
import { Lang } from '../../core/language';
import { RoutingStore } from '../../core/routing.store';
import { schemaFor } from '../../shared/dynamic/schema-loader';
import { PageHeaderComponent } from '../../shared/page-header/page-header.component';
import { Problem, explain } from '../drawn-errors';
import { clockOf, minutesOf } from '../drawn-text';
import { DrawnVideosApi } from '../drawn-videos.api';
import { Look } from '../drawn-videos.types';
import { FilmLooksStore } from '../film-looks.store';
import { Format } from '../format';
import { FormatChoiceComponent } from '../format-choice/format-choice.component';
import { PictureQueue } from '../picture/picture-queue';
import { DrawnPictureComponent } from '../picture/picture.component';
import { DrawnProblemComponent } from '../problem/problem.component';
import formsEn from './dynamic/forms.en.json';
import formsEs from './dynamic/forms.es.json';
import { SongPickerComponent } from './song-picker/song-picker.component';

/** Where a library song is looked for, a page at a time, when the address names it. */
const FIND_PAGE = 200;

/** Making a video takes three choices: the song, the look and, if wanted, a line of direction. */
@Component({
  selector: 'app-new-drawn-video',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DrawnPictureComponent, DrawnProblemComponent, DynamicFormComponent, FormatChoiceComponent, MatButtonModule, MatIconModule, MatProgressBarModule, PageHeaderComponent, RouterLink, SongPickerComponent],
  providers: [PictureQueue],
  templateUrl: './new-page.component.html',
  styleUrl: './new-page.component.scss',
})
export class NewDrawnVideoComponent implements OnInit {
  private readonly api = inject(DrawnVideosApi);
  private readonly core = inject(ApiService);
  private readonly router = inject(Router);
  protected readonly store = inject(FilmLooksStore);
  protected readonly availability = inject(AvailabilityStore);
  private readonly routing = inject(RoutingStore);
  protected readonly lang: Lang = inject(LOCALE_ID).startsWith('es') ? 'es' : 'en';

  /** The song the address names (`?project=&track=&variant=`), as the Library sends it. */
  readonly project = input<string>();
  readonly track = input<string>();
  readonly variant = input<string>();

  protected readonly schema = schemaFor({ es: formsEs, en: formsEn });
  protected readonly model = signal<Record<string, unknown>>({ prompt: '', silent: false });
  protected readonly song = signal<LibrarySong | null>(null);
  protected readonly look = signal('');
  /** Horizontal unless the person says otherwise: it is not remembered, a vertical one takes longer. */
  private readonly asked = signal<Format>('horizontal');
  protected readonly format = computed<Format>(() => (this.store.vertical() ? this.asked() : 'horizontal'));
  protected readonly environment = signal<EnvironmentReport | null>(null);
  protected readonly making = signal(false);
  protected readonly problem = signal<Problem | null>(null);

  private present(name: string): boolean {
    return !!this.environment()?.binaries.some((b) => b.name === name && b.present);
  }

  /** Only what the server has said is missing counts: an answer still on its way, or lost, disables nothing. */
  protected readonly noBrowser = computed(() => !!this.environment() && !this.present('chrome'));
  /** The browser is on the disk and does not start: it is not missing, and installing it again does not fix it. */
  protected readonly browserBroken = computed(() => !!this.environment()?.binaries.some((b) => b.name === 'chrome' && b.broken));
  protected readonly noAssistant = computed(() => this.availability.known() && !this.availability.available('motion_graphics'));
  protected readonly noWhisper = computed(() => !!this.environment() && !(this.present('whisper-cli') && !!this.environment()?.transcription?.length));
  protected readonly assistantModel = computed(() => this.routing.task('motion_graphics')?.model ?? '');

  protected readonly seconds = computed(() => this.song()?.duration ?? this.song()?.audio_seconds ?? 0);
  protected readonly ready = computed(() => !!this.song() && !!this.look() && !this.noBrowser() && !this.noAssistant() && !this.making());

  ngOnInit(): void {
    void this.store.load();
    void this.availability.load();
    void this.routing.load();
    void this.readEnvironment();
    void this.findSong();
  }

  protected shaped(format: Format): void {
    this.asked.set(format);
  }

  /** The whole work: hearing the words, the story and the drawing, as the server measures them, in the format chosen. */
  protected totalMinutes(look: Look): number | null {
    const perSecond = this.format() === 'vertical' ? look.vertical_total_seconds_per_second : look.total_seconds_per_second;
    return this.seconds() && perSecond ? minutesOf(this.seconds() * perSecond) : null;
  }

  protected readonly chosenLook = computed(() => this.store.looks().find((l) => l.name === this.look()));
  protected readonly songLength = computed(() => clockOf(this.seconds()));

  private async readEnvironment(): Promise<void> {
    try {
      this.environment.set(await firstValueFrom(this.core.getEnvironment()));
    } catch {
      this.environment.set(null); // the call itself says what failed
    }
  }

  private async findSong(): Promise<void> {
    const project = this.project();
    const track = this.track();
    if (!project || !track) return;
    const variant = Number(this.variant() ?? 0);
    try {
      for (let offset = 0; ; offset += FIND_PAGE) {
        const page = await firstValueFrom(this.core.listLibrarySongs({ project, limit: FIND_PAGE, offset }));
        const found = page.items.find((s) => s.track_id === track && s.variant === variant);
        if (found) this.song.set(found);
        if (found || offset + FIND_PAGE >= page.total) return;
      }
    } catch {
      // the picker below says that the songs cannot be read
    }
  }

  /**
   * The words are turned off in the plan before the film is asked for: the server keeps what a plan says of its letter.
   * When that is not kept the film is not started, so that it is not drawn with words.
   */
  private async silence(id: string): Promise<Problem | null> {
    try {
      const { film_plan } = await firstValueFrom(this.api.plan(id));
      await firstValueFrom(this.api.savePlan(id, { ...film_plan, letter: false }));
      return null;
    } catch (e) {
      return explain(e, $localize`:@@drawn.new.notSilenced:The words could not be turned off, so the video was not started. Turn them off in Lettering, or press Continue to make it with them.`);
    }
  }

  private async start(id: string): Promise<Problem | null> {
    try {
      await firstValueFrom(this.api.startFilm(id));
      return null;
    } catch (e) {
      // The piece exists: its page says why the work did not start and offers to continue.
      return explain(e, $localize`:@@drawn.new.notStarted:The work did not start. Press Continue to try again.`);
    }
  }

  protected async make(): Promise<void> {
    const song = this.song();
    if (!song || !this.ready()) return;
    this.making.set(true);
    this.problem.set(null);
    const prompt = String(this.model()['prompt'] ?? '').trim();
    let id: string;
    try {
      id = (await firstValueFrom(this.api.create(song, this.look(), prompt, this.format()))).id;
    } catch (e) {
      this.problem.set(explain(e, $localize`:@@drawn.new.failed:The video could not be made. Try again.`));
      this.making.set(false);
      return;
    }
    const refused = (this.model()['silent'] ? await this.silence(id) : null) ?? (await this.start(id));
    await this.router.navigate(['/drawn-videos', id], refused ? { state: { problem: refused } } : {});
  }
}
