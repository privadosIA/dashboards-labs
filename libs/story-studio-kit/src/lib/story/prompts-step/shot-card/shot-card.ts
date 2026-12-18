import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { DynamicFormComponent } from '@core/dynamic-forms';
import { pickSchema } from '@lab/forms-kit';
import type { PromptEdit, Shot, ShotPrompt } from '@lab/story-kit';

import { LanguageService } from '../../../core/language';
import { textsFor } from '../../../core/texts';
import type { FormModel } from '../../treatment-step/treatment-rows';
import enRewrite from '../dynamic/prompts-rewrite.en.json';
import esRewrite from '../dynamic/prompts-rewrite.es.json';
import enShot from '../dynamic/prompts-shot.en.json';
import esShot from '../dynamic/prompts-shot.es.json';
import { SIZES, changed, editOf, faultOf, formOf, instructionOf, type PromptFault } from '../prompts-rows';

type Schema = ReturnType<typeof pickSchema>;
type Loose = { key?: string; options?: { value: string; label: string }[] };

/** One shot of the film: what it is (where, who, what is said, how long), the prompts it is drawn from, who wrote them, and the way to edit them or ask for them again. */
@Component({
  selector: 'lab-shot-card',
  imports: [DynamicFormComponent],
  templateUrl: './shot-card.html',
  styleUrl: './shot-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShotCard {
  private readonly lang = inject(LanguageService).lang;
  protected readonly t = textsFor(this.lang);
  private readonly shotBase = pickSchema('prompts-shot', { en: enShot, es: esShot }, this.lang);
  protected readonly rewriteSchema = pickSchema('prompts-rewrite', { en: enRewrite, es: esRewrite }, this.lang);

  readonly shot = input.required<Shot>();
  readonly prompt = input<ShotPrompt | null>(null);
  /** The people of the cast, for the select of who is on screen. */
  readonly cast = input<readonly string[]>([]);
  /** The page can write: no job is running and no model is writing. */
  readonly canAct = input(false);

  readonly save = output<{ scene: string; edit: PromptEdit }>();
  readonly rewrite = output<{ scene: string; instruction: string }>();

  protected readonly model = signal<FormModel>({});
  protected readonly instruction = signal<FormModel>({ instruction: '' });
  protected readonly problem = signal<PromptFault | null>(null);
  protected readonly rewriteProblem = signal<'empty' | 'long' | null>(null);

  protected readonly schema = computed<Schema>(() => {
    const sizes = [{ value: '', label: '—' }, ...SIZES.map((s) => ({ value: s, label: this.t.prompts.sizes[s] }))];
    const people = this.cast().map((n) => ({ value: n, label: n }));
    const fields = (this.shotBase.fields as unknown as Loose[]).map((f) => (f.key === 'shotSize' ? { ...f, options: sizes } : f.key === 'cast' ? { ...f, options: people } : f));
    return { ...this.shotBase, fields } as unknown as Schema;
  });
  protected readonly dirty = computed(() => changed(this.model(), this.shot(), this.prompt()));
  protected readonly review = computed(() => this.prompt()?.review ?? []);
  protected readonly note = computed(() => this.prompt()?.note ?? '');
  protected readonly by = computed(() => {
    const by = this.prompt()?.by;
    return by === 'director' || by === 'fallback' || by === 'user' ? this.t.prompts.by[by] : '';
  });

  constructor() {
    // What the server holds of the shot is what the card starts from: when it changes (written, rewritten, saved), the form starts again.
    effect(() => {
      const shot = this.shot();
      const prompt = this.prompt();
      untracked(() => {
        this.model.set(formOf(shot, prompt));
        this.problem.set(null);
      });
    });
  }

  protected size(): string {
    const size = this.prompt()?.shotSize ?? '';
    return (SIZES as readonly string[]).includes(size) ? this.t.prompts.sizes[size as (typeof SIZES)[number]] : size;
  }

  protected says(who: string, text: string): string {
    return this.t.prompts.says(who, text);
  }

  protected onSave(): void {
    const fault = faultOf(this.model());
    this.problem.set(fault);
    if (fault || !this.canAct()) return;
    this.save.emit({ scene: this.shot().scene, edit: editOf(this.model()) });
  }

  protected onRewrite(): void {
    const result = instructionOf(this.instruction()['instruction']);
    if ('fault' in result) {
      this.rewriteProblem.set(result.fault);
      return;
    }
    this.rewriteProblem.set(null);
    if (!this.canAct() || !this.prompt()) return;
    this.rewrite.emit({ scene: this.shot().scene, instruction: result.text });
    this.instruction.set({ instruction: '' });
  }
}
