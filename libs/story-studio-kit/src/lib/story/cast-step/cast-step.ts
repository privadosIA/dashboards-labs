import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { DynamicFormComponent } from '@core/dynamic-forms';
import { ConfirmService } from '@lab/confirm-ui';
import { pickSchema } from '@lab/forms-kit';
import { AutoAnimateDirective } from '@lab/motion-ui';
import type { CastMember, Costume, Treatment } from '@lab/story-kit';

import { LanguageService } from '../../core/language';
import { textsFor } from '../../core/texts';
import { FailureCard } from '../failure-card/failure-card';
import { StoryStore } from '../story.store';
import type { FormModel } from '../treatment-step/treatment-rows';
import { complete, costumesOf, drawOptionsOf, formOf, lacksOf, loses, lossOf, pictureProblem, type DrawForm } from './cast-rows';
import enDraw from './dynamic/cast-draw.en.json';
import esDraw from './dynamic/cast-draw.es.json';

type Schema = ReturnType<typeof pickSchema>;
/** A field of a schema as far as the key and the options go: the type of the forms library is a union of nodes that do not all have them. */
type Loose = { key?: string; options?: { value: string; label: string; disabled?: boolean }[] };

/** The fourth step: a picture for each person of the cast (drawn or the person's own), the costumes, and the approval of them all. */
@Component({
  selector: 'lab-cast-step',
  imports: [DynamicFormComponent, AutoAnimateDirective, FailureCard],
  templateUrl: './cast-step.html',
  styleUrl: './cast-step.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CastStep {
  protected readonly store = inject(StoryStore);
  private readonly confirmService = inject(ConfirmService);
  private readonly lang = inject(LanguageService).lang;
  protected readonly t = textsFor(this.lang);
  private readonly drawBase = pickSchema('cast-draw', { en: enDraw, es: esDraw }, this.lang);

  protected readonly treatment = computed<Treatment | null>(() => this.store.story()?.treatment ?? null);
  protected readonly members = computed(() => this.treatment()?.cast ?? []);
  protected readonly costumes = computed(() => this.treatment()?.costumes ?? []);
  protected readonly warnings = computed(() => this.store.story()?.warnings ?? []);
  protected readonly lacks = computed(() => {
    const t = this.treatment();
    return t ? lacksOf(t) : { members: [], costumes: [] };
  });
  protected readonly approved = computed(() => this.treatment()?.castApproved === true);

  /** What each card holds, by member: only the ones the person touched; the others are `formOf` the member as the server has it. */
  private readonly forms = signal<Record<string, FormModel>>({});
  /** A picture that cannot be sent, by member, and why. */
  protected readonly problems = signal<Record<string, 'type' | 'size'>>({});
  /** What the server held of each member when its form was last seeded: a drawing that changes it starts the form again. */
  private readonly seen = new Map<string, string>();

  /** The form of the cards: the model is chosen only when the server has more than one that can draw, and the ones that cannot run now are listed but cannot be picked. */
  protected readonly drawSchema = computed<Schema>(() => {
    const models = this.store.imageModels();
    const fields = (this.drawBase.fields as unknown as Loose[])
      .filter((f) => f.key !== 'model' || models.length > 1)
      .map((f) => (f.key === 'model' ? { ...f, options: [{ value: '', label: this.t.cast.modelAuto }, ...models.map((m) => ({ value: m.id, label: m.available || !m.reason ? m.name : `${m.name} (${m.reason})`, disabled: !m.available }))] } : f));
    return { ...this.drawBase, fields } as unknown as Schema;
  });

  protected readonly canAct = computed(() => this.store.canWrite() && this.treatment()?.approved === true);
  /** Making the costumes needs a picture of every person who wears one, and something to make. */
  protected readonly canMake = computed(() => {
    const t = this.treatment();
    if (!t || !this.canAct() || this.lacks().costumes.length === 0) return false;
    return this.lacks().costumes.every((c) => t.cast.some((m) => m.name === c.member && m.reference));
  });
  protected readonly canApprove = computed(() => this.canAct() && complete(this.lacks()) && this.members().length > 0 && !this.approved());
  protected readonly needs = computed(() => {
    const lacks = this.lacks();
    return [...lacks.members.map((n) => this.t.cast.needs.member(n)), ...lacks.costumes.map((c) => this.t.cast.needs.costume(c.member, c.look))];
  });

  constructor() {
    this.store.readImageModels();
    // What the server holds of a member is what the card starts from: when a drawing changes it (the file, the prompt it kept), the form starts again.
    effect(() => {
      const members = this.members();
      untracked(() => {
        for (const m of members) {
          const key = `${m.reference}|${m.referencePrompt ?? ''}`;
          if (this.seen.get(m.name) === key) continue;
          if (this.seen.has(m.name)) this.forms.update((f) => Object.fromEntries(Object.entries(f).filter(([name]) => name !== m.name)));
          this.seen.set(m.name, key);
        }
      });
    });
  }

  protected formOf(m: CastMember): FormModel {
    return this.forms()[m.name] ?? { ...formOf(m) };
  }

  protected changeForm(name: string, model: FormModel): void {
    this.forms.update((f) => ({ ...f, [name]: model }));
  }

  protected costumesOf(m: CastMember): Costume[] {
    const t = this.treatment();
    return t ? costumesOf(t, m.name) : [];
  }

  protected sourceOf(m: CastMember): string {
    return m.referenceSource === 'own' ? this.t.cast.source.own : m.referenceSource ? this.t.cast.source.generated : '';
  }

  protected modelNameOf(m: CastMember): string {
    return this.store.imageModels().find((x) => x.id === m.referenceModel)?.name ?? m.referenceModel;
  }

  /** Where and when a costume is worn: a place (or anywhere) and the scenes it covers. */
  protected whereOf(c: Costume): string {
    const place = c.place.trim() ? this.t.cast.costumes.inPlace(c.place) : this.t.cast.costumes.anywhere;
    const scenes = c.fromBeat && c.toBeat ? this.t.cast.costumes.fromTo(c.fromBeat, c.toBeat) : c.fromBeat ? this.t.cast.costumes.from(c.fromBeat) : c.toBeat ? this.t.cast.costumes.until(c.toBeat) : '';
    return scenes ? `${place}, ${scenes}` : place;
  }

  /** Whether changing the picture of a member takes something away, and the question to ask when it does. */
  private async mayChange(m: CastMember): Promise<boolean> {
    const t = this.treatment();
    if (!t) return false;
    const loss = lossOf(t, m.name);
    if (!m.reference || !loses(loss)) return true;
    const { confirmed } = await this.confirmService.ask({ question: this.t.cast.redraw.question(m.name), confirmLabel: this.t.cast.redraw.confirm, detail: this.t.cast.redraw.detail(loss.costumes, loss.approved) });
    return confirmed;
  }

  protected async draw(m: CastMember): Promise<void> {
    if (!this.canAct() || !(await this.mayChange(m))) return;
    this.problems.update(({ [m.name]: _, ...rest }) => rest);
    this.store.drawReference(m.name, drawOptionsOf(this.formOf(m) as unknown as DrawForm, m));
  }

  protected async chosen(m: CastMember, event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || !this.canAct()) return;
    const problem = pictureProblem(file);
    if (problem) {
      this.problems.update((p) => ({ ...p, [m.name]: problem }));
      return;
    }
    this.problems.update(({ [m.name]: _, ...rest }) => rest);
    if (!(await this.mayChange(m))) return;
    this.store.useOwnPicture(m.name, file);
  }

  protected makeCostumes(): void {
    if (this.canMake()) this.store.makeCostumes();
  }

  protected approve(): void {
    if (this.canApprove()) this.store.approveCast();
  }
}
