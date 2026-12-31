import { ChangeDetectionStrategy, Component, LOCALE_ID, computed, effect, inject, signal, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { DynamicFormComponent } from '@core/dynamic-forms';
import { AutoAnimateDirective } from '@lab/motion-ui';
import { LAB_WINDOW_DATA, LabWindowRef, setWindowTitle } from '@lab/window-ui';

import { AvailabilityStore } from '../../../core/availability.store';
import { Lang } from '../../../core/language';
import { schemaFor } from '../../../shared/dynamic/schema-loader';
import { FilmPlan, FilmScene, LookChoice, LookDetail } from '../../drawn-videos.types';
import { FilmLooksStore } from '../../film-looks.store';
import { DiscardGestureComponent } from '../../gestures/discard-gesture/discard-gesture.component';
import { GestureJobStore } from '../../gestures/gesture-job.store';
import { MyGesturesStore } from '../../gestures/my-gestures.store';
import { SuggestSupportStore } from '../../suggest-support.store';
import { LetterChoicesComponent } from '../letter-choices/letter-choices.component';
import { lightOf, tidyLettering } from '../letter-rules';
import { PreviewPictureComponent, PreviewRequest } from '../preview-picture/preview-picture.component';
import { ChoicePart, MAX_ACTING, SceneChoice, choiceOf, differs, proposedOver, sameScene, sceneWith, settle, shotsFor, withPhrase, wordsOf } from '../scene-rules';
import { lineOf, phraseProblem, sameLineAs } from '../scene-text';
import formsEn from './dynamic/forms.en.json';
import formsEs from './dynamic/forms.es.json';
import moreEn from './more/dynamic/forms.en.json';
import moreEs from './more/dynamic/forms.es.json';
import { PhraseComponent } from './phrase/phrase.component';
import { SayComponent } from './say/say.component';
import { SceneOptionsStore } from './scene-options.store';
import { ThingsComponent } from './things/things.component';
import { WriteGestureComponent } from './write-gesture/write-gesture.component';

export interface ScenePanelData {
  pieceId: string;
  /** The plan as it is on the page, with the changes not applied yet, and which scene of it this is. */
  plan: FilmPlan;
  index: number;
  number: number;
  at: string;
  /** The scene as it is on the page. */
  scene: FilmScene;
  /** The scene as the server has it. */
  saved: FilmScene;
  /** The shots of the scene before and after. */
  neighbourShots: string[];
  look: LookDetail;
  picture: string;
  version: string;
  /** It has a change that is not applied. */
  pending: boolean;
  /** It opens where the movement is written: the person goes back to the one asked for. */
  write?: boolean;
  /** The letter of the whole video has one: the saved picture does not show it. */
  letterPending?: boolean;
  /** The shape of the video, width by height, and whether it is vertical. */
  shape?: number;
  vertical?: boolean;
}

/**
 * What the person did: kept a scene, with the other scenes that take its phrase, or took their change back. Closed
 * otherwise, it is nothing.
 */
export type ScenePanelResult = { scene: FilmScene; also: number[]; goTo?: string } | { revert: true } | undefined;

function partName(part: ChoicePart): string {
  const names: Record<ChoicePart, string> = {
    set: $localize`:@@drawn.say.place:the place`,
    light: $localize`:@@drawn.say.light:the light`,
    things: $localize`:@@drawn.say.things:the things`,
    does: $localize`:@@drawn.say.does:what the figure does`,
    acts: $localize`:@@drawn.say.acts:what the things do`,
    text: $localize`:@@drawn.say.text:the phrase`,
    shot: $localize`:@@drawn.say.shot:the shot`,
    word: $localize`:@@drawn.say.word:the large word`,
    lettering: $localize`:@@drawn.say.lettering:the lettering`,
  };
  return names[part];
}

/** Changes one scene, with what its look has. Nothing is saved from here: the page keeps the change until it is applied. */
@Component({
  selector: 'app-drawn-scene-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AutoAnimateDirective, DiscardGestureComponent, DynamicFormComponent, LetterChoicesComponent, MatButtonModule, MatIconModule, PhraseComponent, PreviewPictureComponent, SayComponent, ThingsComponent, WriteGestureComponent],
  templateUrl: './scene-panel.component.html',
  styleUrl: './scene-panel.component.scss',
  host: { '[class.writing]': 'writing()', '[style.--drawn-shape]': 'data.shape' },
})
export class ScenePanelComponent {
  private readonly window = inject<LabWindowRef<ScenePanelResult>>(LabWindowRef);
  protected readonly data = inject<ScenePanelData>(LAB_WINDOW_DATA);
  private readonly options = inject(SceneOptionsStore);
  private readonly availability = inject(AvailabilityStore);
  private readonly suggest = inject(SuggestSupportStore);
  private readonly lang: Lang = inject(LOCALE_ID).startsWith('es') ? 'es' : 'en';

  private readonly looks = inject(FilmLooksStore);
  private readonly myGestures = inject(MyGesturesStore);

  protected readonly windowTitle = setWindowTitle($localize`:@@drawn.panel.title:Scene ${this.data.number}:INTERPOLATION: · ${this.data.at}:INTERPOLATION_1:`);
  protected readonly placeSchema = schemaFor({ es: formsEs, en: formsEn });
  protected readonly moreSchema = schemaFor({ es: moreEs, en: moreEn });
  protected readonly line = lineOf(this.data.scene);
  private readonly opened = choiceOf(this.data.scene);
  protected readonly model = signal<SceneChoice>(this.opened);
  /** A form writes in the object it is given: a copy, so that what there was before a change is still known. */
  protected readonly placeModel = computed(() => ({ set: this.model().set, light: this.model().light }));
  protected readonly moreModel = computed(() => ({ shot: this.model().shot, word: this.model().word }));
  /** The server makes movements from a sentence. */
  protected readonly canWrite = this.looks.written;
  /** A movement is being written: it takes the place of the choices, which are kept meanwhile. */
  protected readonly writing = signal(!!this.data.write);
  private readonly gestureJob = inject(GestureJobStore);
  protected readonly gestureScene = { pieceId: this.data.pieceId, index: this.data.index };
  /** The movement asked for this scene that is being made or waits to be chosen. */
  protected readonly waitingGesture = computed(() => {
    const scene = this.gestureJob.scene();
    return this.canWrite() && scene?.pieceId === this.data.pieceId && scene.index === this.data.index ? this.gestureJob.pending() : null;
  });
  protected readonly seconds = this.data.scene.end - this.data.scene.start;
  /** The person's movements, as choices of the figure; and the one the scene does when it is not among them any more. */
  protected readonly mine = computed<LookChoice[]>(() => {
    const kept = this.canWrite() ? this.myGestures.list() : [];
    const choice = (name: string, title: string): LookChoice => {
      const label = $localize`:@@drawn.gesture.mine:My movements · ${title}:title:`;
      return { name, title: { es: label, en: label } };
    };
    const does = this.model().does;
    const gone = does.startsWith('mine:') && !kept.some((g) => g.does === does);
    return [...kept.map((g) => choice(g.does, g.title)), ...(gone ? [choice(does, this.data.plan.moves?.[does]?.title ?? does)] : [])];
  });

  /** The server can propose a scene and there is a model to do it. */
  protected readonly canSay = computed(() => this.suggest.supported() && this.availability.available('assistant'));
  /** What there was before the proposal and what it changed, until the person chooses something else. */
  private readonly proposal = signal<{ before: SceneChoice; parts: ChoicePart[] } | null>(null);
  protected readonly proposalNames = computed(() => this.proposal()?.parts.map((part) => partName(part)) ?? null);

  protected readonly letters = this.data.look.lettering;
  /** The letter of the whole video: what the scene takes where it says nothing. */
  protected readonly videoLetter = { ...this.letters?.own, ...tidyLettering(this.data.plan.lettering) };
  protected readonly light = computed(() => lightOf({ ...this.data.scene, light: this.model().light }));
  protected readonly lights = computed(() => [this.light()]);
  protected readonly apart = computed(() => Object.keys(this.model().lettering).length > 0);

  protected readonly sameLine = sameLineAs(this.data.plan.scenes, this.data.index);
  protected readonly also = signal(false);
  protected readonly phraseChanged = computed(() => this.model().text !== this.opened.text);
  private readonly alsoScenes = computed(() => (this.also() && this.phraseChanged() ? this.sameLine : []));

  /** How the video would be with this: `null` while it is what the server has. */
  protected readonly preview = computed<PreviewRequest | null>(() => {
    const scene = sceneWith(this.data.scene, this.model());
    const also = this.alsoScenes();
    if (sameScene(scene, this.data.saved) && !also.length && !this.data.letterPending) return null;
    const scenes = this.data.plan.scenes.map((s, i) => (i === this.data.index ? scene : also.includes(i) ? withPhrase(s, scene) : s));
    return { plan: { ...this.data.plan, scenes }, t: (this.data.saved.start + this.data.saved.end) / 2 };
  });
  /** What the server says the plan breaks. */
  protected readonly refused = signal('');
  protected readonly phraseRefused = computed(() => phraseProblem(this.refused(), this.data.number));
  protected readonly tooManyActing = computed(() => Object.keys(sceneWith(this.data.scene, this.model()).acts ?? {}).length > MAX_ACTING);

  constructor() {
    this.suggest.load();
    if (this.canWrite()) {
      void this.myGestures.load();
      void this.gestureJob.open();
    }
    effect(() => {
      const choice = this.model();
      untracked(() => this.offer(choice));
    });
  }

  protected useGesture(does: string): void {
    this.writing.set(false);
    this.changed({ does });
  }

  /** To install what is missing: what was chosen is kept on the page, which asks before leaving. */
  protected toEnvironment(): void {
    this.close({ scene: sceneWith(this.data.scene, this.model()), also: this.alsoScenes(), goTo: '/environment' });
  }

  /** Every change comes here; with a new main thing the figure is put where it can be. */
  protected changed(patch: Record<string, unknown>): void {
    const before = this.model();
    const choice = { ...before, ...(patch as Partial<SceneChoice>) };
    choice.word ??= '';
    if (choice.text !== before.text && choice.word && !this.readWords(choice).includes(choice.word)) choice.word = '';
    // a form also says what it already had: that is not a choice of the person's
    if (differs(before, choice).length) this.proposal.set(null);
    this.model.set(choice.main === before.main ? choice : settle(choice, this.data.look));
  }

  /** The scene the server proposes, as changes of the panel. */
  protected propose(scene: FilmScene): void {
    const before = this.model();
    const choice = proposedOver(before, this.data.saved, scene);
    choice.word ??= '';
    this.model.set(choice.main === before.main ? choice : settle(choice, this.data.look));
    this.proposal.set({ before, parts: differs(before, this.model()) });
  }

  protected undoProposal(): void {
    const proposal = this.proposal();
    if (!proposal) return;
    this.model.set(proposal.before);
    this.proposal.set(null);
  }

  protected phrase(text: string | null): void {
    this.changed({ text });
  }

  private readWords(choice: SceneChoice): string[] {
    return wordsOf(sceneWith(this.data.scene, { ...choice, word: '' }));
  }

  private offer(choice: SceneChoice): void {
    const look = this.data.look;
    const option = (c: LookChoice) => ({ value: c.name, label: c.title[this.lang] });
    const words = [...new Set([...this.readWords(choice), ...(choice.word ? [choice.word] : [])])];
    this.options.offer({
      set: look.sets.map(option),
      light: look.lights.map(option),
      shot: shotsFor(look, choice.shot, this.data.neighbourShots).map(option),
      word: [{ value: '', label: $localize`:@@drawn.panel.noWord:None` }, ...words.map((w) => ({ value: w, label: w }))],
    });
  }

  protected keep(): void {
    this.close({ scene: sceneWith(this.data.scene, this.model()), also: this.alsoScenes() });
  }

  protected close(result?: ScenePanelResult): void {
    this.window.close(result);
  }

  protected revert(): void {
    this.close({ revert: true });
  }
}
