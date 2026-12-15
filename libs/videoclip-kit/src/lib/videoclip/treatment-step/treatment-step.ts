import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { ConfirmDelete, type ConfirmRequest } from '@lab/confirm-ui';
import { DynamicFormComponent } from '@core/dynamic-forms';
import { pickSchema } from '@lab/forms-kit';
import { AutoAnimateDirective } from '@lab/motion-ui';

import { LanguageService } from '../../core/language';
import { textsFor } from '../../core/texts';
import type { Treatment } from '../../port/model';
import type { TreatmentEdit } from '../../port/port';
import { VideoclipStore } from '../videoclip.store';
import enMember from './dynamic/cast-member.en.json';
import esMember from './dynamic/cast-member.es.json';
import enEdit from './dynamic/treatment-edit.en.json';
import esEdit from './dynamic/treatment-edit.es.json';
import enWriter from './dynamic/treatment-writer.en.json';
import esWriter from './dynamic/treatment-writer.es.json';

type FormModel = Record<string, unknown>;
const text = (v: unknown): string => (typeof v === 'string' ? v : '');

/** One character as the person edits it; `key` only tells the rows apart. */
export interface MemberRow {
  key: number;
  model: FormModel;
}

/**
 * The idea the director is given: the person's own text, unchanged, or with the sentence that says the video has no people after it (alone when
 * the idea is empty). The sentence is shown to the person, so nothing is sent that they cannot read.
 */
export const ideaFor = (idea: string, noCast: boolean, guard: string): string => {
  if (!noCast) return idea;
  const typed = idea.trim();
  return typed ? `${typed}\n\n${guard}` : guard;
};

/** The treatment form's values as the server's look. */
export const lookOf = (m: FormModel): Treatment['look'] => ({
  palette: text(m['palette']).trim(),
  ...(text(m['lens']).trim() ? { lens: text(m['lens']).trim() } : {}),
  ...(text(m['era']).trim() ? { era: text(m['era']).trim() } : {}),
  ...(text(m['grain']).trim() ? { grain: text(m['grain']).trim() } : {}),
});

/** The second step: the director writes the treatment from the person's idea, and the person edits and approves it. */
@Component({
  selector: 'lab-treatment-step',
  imports: [DynamicFormComponent, AutoAnimateDirective, ConfirmDelete],
  templateUrl: './treatment-step.html',
  styleUrl: './treatment-step.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TreatmentStep {
  protected readonly store = inject(VideoclipStore);
  private readonly lang = inject(LanguageService).lang;
  protected readonly t = textsFor(this.lang);
  protected readonly writerSchema = pickSchema('treatment-writer', { en: enWriter, es: esWriter }, this.lang);
  protected readonly editSchema = pickSchema('treatment-edit', { en: enEdit, es: esEdit }, this.lang);
  protected readonly memberSchema = pickSchema('cast-member', { en: enMember, es: esMember }, this.lang);

  protected readonly writer = signal<FormModel>({});
  protected readonly edit = signal<FormModel>({});
  protected readonly editValid = signal(false);
  protected readonly rows = signal<MemberRow[]>([]);
  private nextKey = 1;
  /** The characters the director listed (or the server holds), kept aside while the person writes for a video with none. */
  private readonly listed = signal<MemberRow[]>([]);
  /** The writer's "No characters" checkbox. */
  protected readonly noCast = computed(() => this.writer()['noCast'] === true);
  /** The first treatment seen decides the checkbox once: a stored one with no cast starts it on. After that the person's choice wins. */
  private seeded = false;

  protected readonly treatment = this.store.treatment;
  protected readonly hasChop = computed(() => this.store.chop() !== null);
  protected readonly writing = computed(() => this.store.busy() === 'treatment');
  /** Every character has a name, and no two share it. */
  protected readonly membersValid = computed(() => {
    const names = this.rows().map((r) => text(r.model['name']).trim());
    return names.every((n) => n.length > 0) && new Set(names).size === names.length;
  });
  protected readonly canSave = computed(() => this.editValid() && this.membersValid() && !this.writing());

  constructor() {
    // What the server holds is what the form shows: a new treatment (written, saved, read again) loads into it.
    effect(() => {
      const t = this.treatment();
      untracked(() => {
        if (!t) {
          this.edit.set({});
          this.rows.set([]);
          return;
        }
        this.edit.set({ logline: t.logline, palette: t.look.palette, lens: t.look.lens ?? '', era: t.look.era ?? '', grain: t.look.grain ?? '', arc: t.arc });
        const listed = t.cast.map((m) => ({ key: this.nextKey++, model: { name: m.name, description: m.description, singer: m.singer } }));
        this.listed.set(listed);
        if (!this.seeded) {
          this.seeded = true;
          if (t.cast.length === 0) this.writer.update((w) => ({ ...w, noCast: true }));
        }
        // With "No characters" on, what the director listed is not the draft: the person saves the treatment as it is shown, with none.
        this.rows.set(this.noCast() ? [] : listed);
      });
    });
    // Turning the checkbox on empties the draft of the cast; turning it off puts back the characters that were listed.
    effect(() => {
      const on = this.noCast();
      untracked(() => this.rows.set(on ? [] : this.listed()));
    });
  }

  protected write(): void {
    if (!this.hasChop() || this.writing()) return;
    const w = this.writer();
    this.store.writeTreatment(ideaFor(text(w['idea']), this.noCast(), this.t.treatment.noCastGuard), { provider: text(w['provider']).trim(), model: text(w['model']).trim() });
  }

  protected save(approve: boolean): void {
    if (!this.canSave()) return;
    this.store.saveTreatment(this.toEdit(approve));
  }

  protected toEdit(approved: boolean): TreatmentEdit {
    const e = this.edit();
    return {
      logline: text(e['logline']).trim(),
      look: lookOf(e),
      arc: text(e['arc']).trim(),
      cast: this.rows().map((r) => ({ name: text(r.model['name']).trim(), description: text(r.model['description']).trim(), singer: r.model['singer'] === true })),
      approved,
    };
  }

  protected addMember(): void {
    this.rows.update((rows) => [...rows, { key: this.nextKey++, model: { name: '', description: '', singer: false } }]);
  }

  protected removeMember(key: number): void {
    this.rows.update((rows) => rows.filter((r) => r.key !== key));
  }

  protected changeMember(key: number, model: FormModel): void {
    this.rows.update((rows) => rows.map((r) => (r.key === key ? { key, model } : r)));
  }

  /** What the shared confirmation asks before a member of the cast is removed: it names the member. */
  protected removeRequest(row: MemberRow): ConfirmRequest {
    return { thing: text(row.model['name']).trim() || this.t.treatment.memberNoun, noun: this.t.treatment.memberNoun };
  }
}
