import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { DynamicFormComponent } from '@core/dynamic-forms';
import { AutoAnimateDirective } from '@lab/motion-ui';
import { LAB_WINDOW_DATA, LabWindowRef, setWindowTitle } from '@lab/window-ui';

import { schemaFor } from '../../../shared/dynamic/schema-loader';
import { clockOf } from '../../drawn-text';
import { FilmPlan, Lettering, LookLetters, PlanLetter } from '../../drawn-videos.types';
import { LetterChoicesComponent } from '../letter-choices/letter-choices.component';
import { letterOf, lightOf, sameLetter, tidyLettering, withLetter } from '../letter-rules';
import { PreviewPictureComponent, PreviewRequest } from '../preview-picture/preview-picture.component';
import { sameScene } from '../scene-rules';
import formsEn from './dynamic/forms.en.json';
import formsEs from './dynamic/forms.es.json';

export interface LetterPanelData {
  pieceId: string;
  /** The plan as it is on the page, with the changes not applied yet. */
  plan: FilmPlan;
  /** The plan as the server has it. */
  saved: FilmPlan;
  letters: LookLetters;
  /** The scene shown first, from 0. */
  index: number;
  /** The saved picture of each scene. */
  pictures: string[];
  /** The letter has a change that is not applied. */
  pending: boolean;
  /** The shape of the video, width by height, and whether it is vertical. */
  shape?: number;
  vertical?: boolean;
}

/** What the person did: kept a letter, or took their change back. Closed otherwise, it is nothing. */
export type LetterPanelResult = { letter: PlanLetter } | { revert: true } | undefined;

/** The letter of the whole video, seen on a picture of any of its scenes. Nothing is saved from here. */
@Component({
  selector: 'app-drawn-letter-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AutoAnimateDirective, DynamicFormComponent, LetterChoicesComponent, MatButtonModule, MatIconModule, PreviewPictureComponent],
  templateUrl: './letter-panel.component.html',
  styleUrl: './letter-panel.component.scss',
  host: { '[style.--drawn-shape]': 'data.shape' },
})
export class LetterPanelComponent {
  private readonly window = inject<LabWindowRef<LetterPanelResult>>(LabWindowRef);
  protected readonly data = inject<LetterPanelData>(LAB_WINDOW_DATA);

  protected readonly windowTitle = setWindowTitle($localize`:@@drawn.letter.title:Lettering`);
  protected readonly silentSchema = schemaFor({ es: formsEs, en: formsEn });
  protected readonly total = this.data.plan.scenes.length;
  protected readonly index = signal(this.data.index);
  protected readonly letter = signal<PlanLetter>(letterOf(this.data.plan));

  protected readonly silent = computed(() => this.letter().letter === false);
  protected readonly silentModel = computed(() => ({ silent: this.silent() }));
  protected readonly own = computed(() => tidyLettering(this.letter().lettering));
  protected readonly lights = [...new Set(this.data.plan.scenes.map(lightOf))];
  protected readonly scene = computed(() => this.data.plan.scenes[this.index()]);
  protected readonly light = computed(() => lightOf(this.scene()));
  protected readonly at = computed(() => clockOf(this.scene().start));
  protected readonly number = computed(() => this.index() + 1);
  /** The scene on show says something of its own letter. */
  protected readonly apart = computed(() => Object.keys(tidyLettering(this.scene().lettering)).length > 0);
  protected readonly changed = computed(() => !sameLetter(this.letter(), letterOf(this.data.saved)));

  /** How the scene on show would be: `null` while it is what the server has. */
  protected readonly preview = computed<PreviewRequest | null>(() => {
    const saved = this.data.saved.scenes[this.index()];
    if (!this.changed() && sameScene(this.scene(), saved)) return null;
    return { plan: withLetter(this.data.plan, this.letter()), t: (saved.start + saved.end) / 2 };
  });
  /** What the server says the plan breaks. */
  protected readonly refused = signal('');

  protected go(by: number): void {
    this.index.set((this.index() + by + this.total) % this.total);
  }

  protected chose(lettering: Lettering): void {
    this.letter.update((letter) => {
      const next = { ...letter };
      if (Object.keys(lettering).length) next.lettering = lettering;
      else delete next.lettering;
      return next;
    });
  }

  protected silenced(next: Record<string, unknown>): void {
    const silent = !!next['silent'];
    if (silent === this.silent()) return;
    this.letter.update((letter) => {
      const out = { ...letter };
      if (silent) out.letter = false;
      else delete out.letter;
      return out;
    });
  }

  protected keep(): void {
    this.close({ letter: this.letter() });
  }

  protected close(result?: LetterPanelResult): void {
    this.window.close(result);
  }

  protected revert(): void {
    this.close({ revert: true });
  }
}
