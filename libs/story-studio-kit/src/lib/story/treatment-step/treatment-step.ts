import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { DynamicFormComponent } from '@core/dynamic-forms';
import { ConfirmDelete, ConfirmService, type ConfirmRequest } from '@lab/confirm-ui';
import { pickSchema } from '@lab/forms-kit';
import { AutoAnimateDirective } from '@lab/motion-ui';
import type { Treatment } from '@lab/story-kit';

import { LanguageService } from '../../core/language';
import { textsFor } from '../../core/texts';
import { FailureCard } from '../failure-card/failure-card';
import { StoryStore } from '../story.store';
import enCast from './dynamic/cast-member.en.json';
import esCast from './dynamic/cast-member.es.json';
import enCostume from './dynamic/costume.en.json';
import esCostume from './dynamic/costume.es.json';
import enPlace from './dynamic/place.en.json';
import esPlace from './dynamic/place.es.json';
import enEdit from './dynamic/treatment-edit.en.json';
import esEdit from './dynamic/treatment-edit.es.json';
import {
  Keys,
  castSignature,
  costumesOfMember,
  costumesOfPlace,
  editOf,
  memberNameOf,
  missingOf,
  placeNameOf,
  rowsOf,
  storyTextOf,
  treatmentOf,
  type CostumeRow,
  type FormModel,
  type MemberRow,
  type PlaceRow,
  type Rows,
} from './treatment-rows';

type Schema = ReturnType<typeof pickSchema>;
type Option = { value: string; label: string };
/** A field of a schema as far as the options go: the type of the forms library is a union of nodes that do not all have a key. */
type Loose = { key?: string; options?: Option[] };

/** The second step: the treatment the director wrote, to edit, save, approve or write again. */
@Component({
  selector: 'lab-treatment-step',
  imports: [DynamicFormComponent, AutoAnimateDirective, ConfirmDelete, FailureCard],
  templateUrl: './treatment-step.html',
  styleUrl: './treatment-step.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TreatmentStep {
  protected readonly store = inject(StoryStore);
  private readonly confirmService = inject(ConfirmService);
  private readonly lang = inject(LanguageService).lang;
  protected readonly t = textsFor(this.lang);
  protected readonly editSchema = pickSchema('treatment-edit', { en: enEdit, es: esEdit }, this.lang);
  protected readonly memberSchema = pickSchema('cast-member', { en: enCast, es: esCast }, this.lang);
  protected readonly placeSchema = pickSchema('place', { en: enPlace, es: esPlace }, this.lang);
  private readonly costumeBase = pickSchema('costume', { en: enCostume, es: esCostume }, this.lang);

  private readonly keys = new Keys();
  protected readonly treatment = computed(() => this.store.story()?.treatment ?? null);
  protected readonly edit = signal<FormModel>({});
  protected readonly members = signal<MemberRow[]>([]);
  protected readonly places = signal<PlaceRow[]>([]);
  protected readonly costumes = signal<CostumeRow[]>([]);
  /** What the form was last filled with from the server, so a read that brings the same treatment does not overwrite what the person is editing. */
  private seeded = '';

  protected readonly rows = computed<Rows>(() => ({ members: this.members(), places: this.places(), costumes: this.costumes() }));
  protected readonly missing = computed(() => missingOf(this.edit(), this.members(), this.places()));
  protected readonly canApprove = computed(() => this.missing().length === 0 && this.store.canWrite());
  protected readonly canSave = computed(() => this.store.canWrite());
  protected readonly canWriteAgain = computed(() => this.store.story()?.input != null && this.store.canWrite());
  /** The cast or the costumes differ from what the server holds, and their pictures were approved: the approval goes. */
  protected readonly takesPicturesBack = computed(() => {
    const server = this.treatment();
    if (!server || !server.castApproved) return false;
    return castSignature(treatmentOf(server, this.edit(), this.rows())) !== castSignature(server);
  });

  /** The select of a costume lists the characters and the places as they are now, so a name edited or removed cannot leave a costume pointing nowhere. */
  protected readonly costumeSchema = computed<Schema>(() => {
    const members = this.members().map((m) => ({ value: String(m.key), label: String(m.model['name'] ?? '').trim() || this.t.treatment.unnamed }));
    const places = this.places().map((p) => ({ value: String(p.key), label: String(p.model['name'] ?? '').trim() || this.t.treatment.unnamed }));
    const withOptions = (f: Loose, added: Option[]): Loose => ({ ...f, options: [...(f.options ?? []).slice(0, 1), ...added] });
    const fields = (this.costumeBase.fields as unknown as Loose[]).map((f) => (f.key === 'member' ? withOptions(f, members) : f.key === 'place' ? withOptions(f, places) : f));
    return { ...this.costumeBase, fields } as unknown as Schema;
  });

  constructor() {
    // What the server holds is what the forms show: a treatment that comes in (written, saved, read again) loads into them, unless it is the one already shown.
    effect(() => {
      const t = this.treatment();
      const key = JSON.stringify(t);
      untracked(() => {
        if (key === this.seeded) return;
        this.seeded = key;
        this.load(t);
      });
    });
  }

  private load(t: Treatment | null): void {
    if (!t) {
      this.edit.set({});
      this.members.set([]);
      this.places.set([]);
      this.costumes.set([]);
      return;
    }
    const rows = rowsOf(t, this.keys);
    this.edit.set(editOf(t));
    this.members.set(rows.members);
    this.places.set(rows.places);
    this.costumes.set(rows.costumes);
  }

  protected save(): void {
    const base = this.treatment();
    if (!base || !this.canSave()) return;
    this.store.saveTreatment(treatmentOf(base, this.edit(), this.rows()));
  }

  protected approve(): void {
    const base = this.treatment();
    if (!base || !this.canApprove()) return;
    this.store.approveTreatment(treatmentOf(base, this.edit(), this.rows()));
  }

  /** Asks the director for another treatment from the same story, after a confirmation, because it replaces this one. */
  protected async writeAgain(): Promise<void> {
    const input = this.store.story()?.input;
    if (!input || !this.canWriteAgain()) return;
    if (this.treatment()) {
      const { confirmed } = await this.confirmService.ask({ question: this.t.story.replace.question, confirmLabel: this.t.story.replace.confirm, detail: this.t.story.replace.detail });
      if (!confirmed) return;
    }
    this.store.give(storyTextOf(input));
  }

  protected addMember(): void {
    this.members.update((rows) => [...rows, { key: this.keys.take(), base: null, model: { name: '', description: '', gender: '' } }]);
  }

  protected addPlace(): void {
    this.places.update((rows) => [...rows, { key: this.keys.take(), model: { name: '' } }]);
  }

  protected addCostume(): void {
    const first = this.members()[0];
    this.costumes.update((rows) => [...rows, { key: this.keys.take(), base: null, model: { member: first ? String(first.key) : '', place: '', look: '' }, looseMember: '', loosePlace: '' }]);
  }

  protected changeMember(key: number, model: FormModel): void {
    this.members.update((rows) => rows.map((r) => (r.key === key ? { ...r, model } : r)));
  }

  protected changePlace(key: number, model: FormModel): void {
    this.places.update((rows) => rows.map((r) => (r.key === key ? { ...r, model } : r)));
  }

  protected changeCostume(key: number, model: FormModel): void {
    this.costumes.update((rows) => rows.map((r) => (r.key === key ? { ...r, model } : r)));
  }

  /** A character goes with the costumes that name it. */
  protected removeMember(key: number): void {
    this.costumes.update((rows) => rows.filter((c) => !costumesOfMember(key, [c]).length));
    this.members.update((rows) => rows.filter((r) => r.key !== key));
  }

  /** A place goes with the costumes that name it. */
  protected removePlace(key: number): void {
    this.costumes.update((rows) => rows.filter((c) => !costumesOfPlace(key, [c]).length));
    this.places.update((rows) => rows.filter((r) => r.key !== key));
  }

  protected removeCostume(key: number): void {
    this.costumes.update((rows) => rows.filter((c) => c.key !== key));
  }

  private costumeLabel(c: CostumeRow): string {
    const member = memberNameOf(c, this.members()) || this.t.treatment.unnamed;
    return this.t.treatment.costumeName(member, placeNameOf(c, this.places()));
  }

  /** What the shared confirmation asks before a character is removed: it names the character and the costumes that go with it. */
  protected memberRequest(row: MemberRow): ConfirmRequest {
    const lost = costumesOfMember(row.key, this.costumes()).map((c) => this.costumeLabel(c));
    return { thing: String(row.model['name'] ?? '').trim() || this.t.treatment.unnamed, noun: this.t.treatment.memberNoun, ...(lost.length ? { lost } : {}) };
  }

  protected placeRequest(row: PlaceRow): ConfirmRequest {
    const lost = costumesOfPlace(row.key, this.costumes()).map((c) => this.costumeLabel(c));
    return { thing: String(row.model['name'] ?? '').trim() || this.t.treatment.unnamed, noun: this.t.treatment.placeNoun, ...(lost.length ? { lost } : {}) };
  }

  protected costumeRequest(row: CostumeRow): ConfirmRequest {
    return { thing: this.costumeLabel(row), noun: this.t.treatment.costumeNoun };
  }

  /** What a costume says about the beats it covers: shown, never edited. */
  protected beatsOf(c: CostumeRow): string {
    return c.base ? this.t.treatment.beats(c.base.fromBeat, c.base.toBeat) : '';
  }
}
