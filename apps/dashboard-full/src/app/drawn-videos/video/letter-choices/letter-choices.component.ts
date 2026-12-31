import { ChangeDetectionStrategy, Component, LOCALE_ID, computed, inject, input, output } from '@angular/core';
import { DfFormSchema, DynamicFormComponent } from '@core/dynamic-forms';

import { Lang } from '../../../core/language';
import { schemaFor } from '../../../shared/dynamic/schema-loader';
import { Lettering, LookLetters } from '../../drawn-videos.types';
import { LetterKey, choose, chosen, readableColors } from '../letter-rules';
import formsEn from './dynamic/forms.en.json';
import formsEs from './dynamic/forms.es.json';

const LISTS = { size: 'sizes', place: 'places', enter: 'enters', big: 'bigs' } as const;
type Listed = keyof typeof LISTS;

/** Typeface, colours, size, place, entrance and large word, with what the look has: for the whole video or for one scene. */
@Component({
  selector: 'app-drawn-letter-choices',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DynamicFormComponent],
  templateUrl: './letter-choices.component.html',
  styleUrl: './letter-choices.component.scss',
})
export class LetterChoicesComponent {
  private readonly lang: Lang = inject(LOCALE_ID).startsWith('es') ? 'es' : 'en';

  readonly letters = input.required<LookLetters>();
  /** What is said at this level. */
  readonly own = input.required<Lettering>();
  /** What applies where this level says nothing. */
  readonly below = input.required<Lettering>();
  /** The lights the colours have to be read in. */
  readonly lights = input.required<string[]>();
  /** The light of the picture on show: the colours are painted as they are there. */
  readonly light = input.required<string>();
  /** A vertical video: what it has not is not offered. */
  readonly vertical = input(false);
  readonly picked = output<Lettering>();

  /** Each typeface of the server written in its own letters; one the dashboard does not carry is written in its usual one, with its name. */
  protected readonly fonts = computed(() => {
    const on = chosen(this.own(), this.below(), 'font');
    const quoted = (family: string) => `'${family.replace(/['\\]/g, '\\$&')}'`;
    return this.letters().fonts.map((f) => ({ name: f.name, title: f.title, family: `${quoted(`${f.title} Variable`)}, ${quoted(f.title)}, var(--lab-font)`, on: f.name === on }));
  });

  protected readonly colorRows = computed(() => {
    const colors = readableColors(this.letters(), this.lights());
    const titles: Record<'color' | 'accent', string> = {
      color: $localize`:@@drawn.letter.color:Colour`,
      accent: $localize`:@@drawn.letter.accent:Colour of the word that stands out`,
    };
    return (['color', 'accent'] as const).map((key) => {
      const on = chosen(this.own(), this.below(), key);
      const title = this.letters().colors.find((c) => c.name === on)?.title[this.lang] ?? '';
      return {
        key,
        label: titles[key],
        chosen: title,
        swatches: colors.map((c) => ({ name: c.name, title: c.title[this.lang], hex: c.lights[this.light()] ?? Object.values(c.lights)[0], on: c.name === on })),
      };
    });
  });

  protected readonly schema = computed(() => {
    const base = schemaFor({ es: formsEs, en: formsEn });
    const letters = this.letters();
    return { ...base, fields: base.fields.map((f) => ({ ...f, options: this.offered(letters[LISTS[(f as { key: Listed }).key]]).map((c) => ({ value: c.name, label: c.title[this.lang] })) })) } as DfFormSchema;
  });

  private offered<T extends { not_in_vertical?: boolean }>(choices: T[]): T[] {
    return this.vertical() ? choices.filter((c) => !c.not_in_vertical) : choices;
  }

  private readonly listed = computed(() => {
    const listed = Object.fromEntries((Object.keys(LISTS) as Listed[]).map((key) => [key, chosen(this.own(), this.below(), key)])) as Record<Listed, string>;
    // a vertical video draws behind the figure what a plan puts over the picture, and the plan keeps it for a horizontal one
    if (this.vertical() && this.letters().bigs.some((c) => c.name === listed.big && c.not_in_vertical)) listed.big = 'behind';
    return listed;
  });
  /** The form writes in the object it is given: a copy. */
  protected readonly model = computed(() => ({ ...this.listed() }));

  protected pick(key: LetterKey, value: string): void {
    if (value && value !== chosen(this.own(), this.below(), key)) this.picked.emit(choose(this.own(), this.below(), key, value));
  }

  protected changed(next: Record<string, unknown>): void {
    // only what is not what the form showed: the form says back what it was given
    for (const key of Object.keys(LISTS) as Listed[]) if (next[key] !== this.listed()[key]) this.pick(key, String(next[key] ?? ''));
  }
}
