import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, Injector, LOCALE_ID, OnInit, afterNextRender, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_FORM_FIELD_DEFAULT_OPTIONS } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { DynamicFormComponent } from '@core/dynamic-forms';
import { AutoAnimateDirective, prefersReducedMotion } from '@lab/motion-ui';

import { ServerError } from '@lab/server-connection';
import { EnvironmentStore } from '../../../../core/environment.store';
import { Lang } from '../../../../core/language';
import { schemaFor } from '../../../../shared/dynamic/schema-loader';
import { LookDetail } from '../../../drawn-videos.types';
import { GestureJobStore, GestureScene } from '../../../gestures/gesture-job.store';
import { GestureVideoComponent } from '../../../gestures/gesture-video/gesture-video.component';
import { GestureAttempt, GestureJob } from '../../../gestures/gestures.types';
import { MyGesturesStore } from '../../../gestures/my-gestures.store';
import { PictureQueue } from '../../../picture/picture-queue';
import { DrawnProblemComponent } from '../../../problem/problem.component';
import formsEn from './dynamic/forms.en.json';
import formsEs from './dynamic/forms.es.json';
import titleEn from './title/dynamic/forms.en.json';
import titleEs from './title/dynamic/forms.es.json';
import understoodEn from './understood/dynamic/forms.en.json';
import understoodEs from './understood/dynamic/forms.es.json';

/** The length the name of a movement is written with. */
const NAME_LENGTH = 40;
/** The longest name the server takes. */
const MAX_TITLE = 100;
/** Words no name ends with: they ask for something after them. */
const DANGLING = new Set('y e o u ni de del se que a al el la los las un una unos unas con sin en por su sus lo le me te pero and or an the of to his its their'.split(' '));
/** Words that can end a whole sentence ("se para", "walks in"), so they are left out only where the sentence was cut. */
const DANGLING_WHEN_CUT = new Set('para como sobre desde hasta mientras luego entre in on at by with for from into as but so then that while her'.split(' '));

const bare = (word: string): string => word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/**
 * The sentence as the name of its movement: short and whole. A long one ends at its last comma or full stop that fits, or at a word;
 * never in the middle of one, nor on a word that asks for more.
 */
export function cutShort(say: string): string {
  const text = say.trim().replace(/\s+/g, ' ');
  let kept = text;
  const cut = text.length > NAME_LENGTH;
  if (cut) {
    const head = text.slice(0, NAME_LENGTH + 1);
    const clause = head.slice(0, Math.max(...[...',.;:'].map((mark) => head.lastIndexOf(`${mark} `))));
    // a first word alone says too little: then as many words as fit, and at least one, whole
    kept = clause.includes(' ') ? clause : head.slice(0, head.lastIndexOf(' ') > 0 ? head.lastIndexOf(' ') : undefined);
    if (!kept.includes(' ')) kept = text.split(' ')[0];
  }
  const words = kept.split(' ');
  while (words.length > 1) {
    const last = bare(words[words.length - 1]);
    if (last && !DANGLING.has(last) && !(cut && DANGLING_WHEN_CUT.has(last))) break;
    words.pop();
  }
  return words.join(' ').replace(/[\s,;:.…-]+$/u, '').slice(0, MAX_TITLE);
}

/** The movement seen large: an attempt, or one there already is. */
interface Large {
  key: string;
  name: string;
  src: string | null;
  attempt: GestureAttempt | null;
}

const attemptName = (n: number): string => $localize`:@@drawn.gesture.attempt:Attempt ${n}:number:`;

/** Writes a movement the list does not have, sees the attempts and keeps one. It takes the place of the choices of a scene. */
@Component({
  selector: 'app-drawn-write-gesture',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ServerError, AutoAnimateDirective, DrawnProblemComponent, DynamicFormComponent, GestureVideoComponent, MatButtonModule, MatIconModule, MatProgressBarModule, NgTemplateOutlet],
  // the label always up, so that the example inside the box is read before it is touched
  providers: [PictureQueue, { provide: MAT_FORM_FIELD_DEFAULT_OPTIONS, useFactory: () => ({ ...inject(MAT_FORM_FIELD_DEFAULT_OPTIONS, { skipSelf: true, optional: true }), floatLabel: 'always' }) }],
  templateUrl: './write-gesture.component.html',
  styleUrl: './write-gesture.component.scss',
})
export class WriteGestureComponent implements OnInit {
  protected readonly store = inject(GestureJobStore);
  private readonly mine = inject(MyGesturesStore);
  private readonly env = inject(EnvironmentStore);
  private readonly lang: Lang = inject(LOCALE_ID).startsWith('es') ? 'es' : 'en';

  readonly look = input.required<LookDetail>();
  /** The scene it is written for, noted with the request. */
  readonly scene = input.required<GestureScene>();
  /** How long the scene lasts; the server takes it to what a movement can last. */
  readonly seconds = input.required<number>();

  readonly back = output<void>();
  /** The `does` the scene takes. */
  readonly use = output<string>();
  /** The person goes to install the engine. */
  readonly environment = output<void>();

  protected readonly schema = schemaFor({ es: formsEs, en: formsEn });
  protected readonly titleSchema = schemaFor({ es: titleEs, en: titleEn });
  protected readonly understoodSchema = schemaFor({ es: understoodEs, en: understoodEn });

  /** The server says that the models are not there. A server that says nothing of them is left to refuse. */
  protected readonly missing = computed(() => this.env.report()?.gestures?.length === 0);
  protected readonly job = this.store.job;

  /** The forms write in the object they are given: a new one each time. */
  protected readonly model = computed(() => ({ say: this.store.say() }));
  protected readonly correcting = signal(false);
  private readonly corrected = signal('');
  protected readonly correctedModel = computed(() => ({ understood: this.corrected() }));
  /** The attempt being named, by its number. */
  protected readonly naming = signal<number | null>(null);
  private readonly title = signal('');
  protected readonly titleModel = computed(() => ({ title: this.title() }));

  protected readonly there = computed(() => (this.job()?.there ?? []).map((movement) => ({ name: movement.name, title: movement[this.lang], preview: movement.preview ?? null })));

  protected readonly attemptName = attemptName;
  /** What is seen large: `a:2` for the second attempt, `t:sit` for one there already is. */
  private readonly picked = signal('');
  protected readonly large = computed<Large | null>(() => {
    const key = this.picked();
    const known = this.there().find((m) => `t:${m.name}` === key);
    if (known) return { key, name: known.title, src: known.preview, attempt: null };
    const attempt = this.job()?.attempts.find((a) => `a:${a.n}` === key);
    return attempt ? { key, name: attemptName(attempt.n), src: attempt.preview ?? null, attempt } : null;
  });
  private readonly largeBox = viewChild<ElementRef<HTMLElement>>('largeBox');
  private readonly injector = inject(Injector);

  ngOnInit(): void {
    void this.env.refresh();
    void this.store.open();
  }

  protected typed(next: Record<string, unknown>): void {
    this.store.say.set(String(next['say'] ?? ''));
  }

  protected send(): void {
    this.ask(this.store.say().trim());
  }

  protected startCorrecting(job: GestureJob): void {
    this.corrected.set(job.understood?.you ?? job.say);
    this.correcting.set(true);
  }

  protected typedCorrection(next: Record<string, unknown>): void {
    this.corrected.set(String(next['understood'] ?? ''));
  }

  protected askAgain(job: GestureJob): void {
    const understood = this.corrected().trim();
    if (understood) this.ask(job.say, understood);
  }

  protected canCorrect(): boolean {
    return !!this.corrected().trim() && !this.store.working() && !this.store.sending();
  }

  protected pick(key: string): void {
    if (key !== this.picked()) this.naming.set(null);
    this.picked.set(key);
    this.showLarge();
  }

  protected useThere(name: string): void {
    this.store.chose();
    this.use.emit(name);
  }

  protected startKeeping(attempt: GestureAttempt): void {
    this.title.set(cutShort(this.job()?.say ?? ''));
    this.naming.set(attempt.n);
    this.showLarge();
  }

  protected typedTitle(next: Record<string, unknown>): void {
    this.title.set(String(next['title'] ?? ''));
  }

  protected canKeep(): boolean {
    return !!this.title().trim() && !this.store.sending();
  }

  protected stopNaming(): void {
    this.naming.set(null);
  }

  protected async keep(): Promise<void> {
    const attempt = this.naming();
    if (attempt === null || !this.canKeep()) return;
    const gesture = await this.store.keep(attempt, this.title().trim());
    if (!gesture) return;
    this.naming.set(null);
    this.mine.add(gesture);
    this.use.emit(gesture.does);
  }

  private ask(say: string, understood?: string): void {
    if (!say || this.store.working() || this.store.sending()) return;
    this.correcting.set(false);
    this.naming.set(null);
    this.picked.set('');
    this.store.say.set(say);
    void this.store.ask({ say, look: this.look().name as 'miniature' | 'diagram' | 'comic', seconds: Math.round(this.seconds() * 10) / 10, ...(understood ? { understood } : {}) }, this.scene());
  }

  /** What is seen large is under the small ones: it is brought into sight. */
  private showLarge(): void {
    afterNextRender(() => this.largeBox()?.nativeElement.scrollIntoView?.({ block: 'nearest', behavior: prefersReducedMotion() ? 'auto' : 'smooth' }), { injector: this.injector });
  }
}
