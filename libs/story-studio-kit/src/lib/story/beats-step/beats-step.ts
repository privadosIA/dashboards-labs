import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { DynamicFormComponent } from '@core/dynamic-forms';
import { ConfirmDelete, ConfirmService, type ConfirmRequest } from '@lab/confirm-ui';
import { pickSchema } from '@lab/forms-kit';
import { AutoAnimateDirective } from '@lab/motion-ui';
import type { Plan, Treatment, Writer } from '@lab/story-kit';

import { LanguageService } from '../../core/language';
import { textsFor } from '../../core/texts';
import { FailureCard } from '../failure-card/failure-card';
import { AUTO, WriterPick, type WriterChoice } from '../../shared/writer-pick/writer-pick';
import { StoryStore } from '../story.store';
import { Keys, type FormModel } from '../treatment-step/treatment-rows';
import {
  beatsOf,
  faultsOf,
  moved,
  newBeat,
  newLine,
  rowsOf,
  signatureOf,
  speakersOutside,
  type BeatFault,
  type BeatRow,
  type LineRow,
} from './beats-rows';
import enBeat from './dynamic/beat.en.json';
import esBeat from './dynamic/beat.es.json';
import enLine from './dynamic/line.en.json';
import esLine from './dynamic/line.es.json';

type Schema = ReturnType<typeof pickSchema>;
type Option = { value: string; label: string };
/** A field of a schema as far as the options and the key go: the type of the forms library is a union of nodes that do not all have a key. */
type Loose = { key?: string; options?: Option[] };

/** The third step: the scenes the director wrote from the approved treatment, to read, edit, save and approve, or to write again. */
@Component({
  selector: 'lab-beats-step',
  imports: [WriterPick, DynamicFormComponent, AutoAnimateDirective, ConfirmDelete, FailureCard],
  templateUrl: './beats-step.html',
  styleUrl: './beats-step.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BeatsStep {
  protected readonly store = inject(StoryStore);
  private readonly confirmService = inject(ConfirmService);
  private readonly lang = inject(LanguageService).lang;
  protected readonly t = textsFor(this.lang);
  private readonly beatBase = pickSchema('beat', { en: enBeat, es: esBeat }, this.lang);
  private readonly lineBase = pickSchema('line', { en: enLine, es: esLine }, this.lang);

  private readonly keys = new Keys();
  protected readonly plan = computed<Plan | null>(() => this.store.story()?.plan ?? null);
  private readonly treatment = computed<Treatment | null>(() => this.store.story()?.treatment ?? null);
  protected readonly rows = signal<BeatRow[]>([]);
  /** Who writes: the two combos; Automatic sends neither. */
  protected readonly writer = signal<WriterChoice>(AUTO);
  /** What the form was last filled with from the server, so a read that brings the same plan does not overwrite what the person is editing. */
  private seeded = '';

  protected readonly places = computed(() => this.treatment()?.sets ?? []);
  private readonly people = computed(() => (this.treatment()?.cast ?? []).map((m) => m.name));
  protected readonly working = computed(() => this.store.working()?.task === 'beats');
  protected readonly canWrite = computed(() => this.store.canWrite() && this.treatment()?.approved === true);
  protected readonly canSave = computed(() => this.store.canWrite());

  /** What the screen finds wrong, beat by beat, and what that keeps the plan from: the checks the server makes, so Approve is not offered for what it would refuse. */
  protected readonly faults = computed(() => faultsOf(this.rows(), this.places().length));
  protected readonly needs = computed(() => {
    const out: string[] = this.rows().length === 0 ? [this.t.beats.needs.noBeats] : [];
    this.faults().forEach((list, i) => list.forEach((f) => out.push(this.t.beats.forBeat(i + 1, this.faultText(f)))));
    return out;
  });
  protected readonly canApprove = computed(() => this.needs().length === 0 && this.store.canWrite());
  /** Something changed and the story already has prompts: the server takes away the ones of the shots that change. */
  protected readonly takesPromptsAway = computed(() => {
    const plan = this.plan();
    if (!plan || Object.keys(this.store.story()?.prompts ?? {}).length === 0) return false;
    return signatureOf(beatsOf(this.rows())) !== signatureOf(plan.beats);
  });

  /** The select of the place and the choice of people list what the treatment has now. */
  protected readonly beatSchemas = computed(() => {
    const places = this.places().map((p, i) => ({ value: String(i), label: p.trim() || this.t.beats.unnamedPlace(i + 1) }));
    const people = this.people().map((n) => ({ value: n, label: n }));
    const fields = (this.beatBase.fields as unknown as Loose[]).map((f) => (f.key === 'place' ? { ...f, options: places } : f.key === 'who' ? { ...f, options: people } : f));
    const make = (keep: (f: Loose) => boolean) => ({ ...this.beatBase, fields: fields.filter(keep) }) as unknown as Schema;
    return { talking: make((f) => f.key !== 'seconds'), silent: make(() => true) };
  });
  /** The schema of the form of a beat: the seconds only when nobody speaks in it. */
  protected beatSchema(row: BeatRow): Schema {
    return row.lines.length ? this.beatSchemas().talking : this.beatSchemas().silent;
  }

  /** The speaker of a line is chosen among the people of its beat (and whoever already has a line in it, so a speaker who left the beat is still seen). A schema is kept while its options do not change, so typing does not rebuild the form. */
  private readonly lineCache = new Map<number, { sig: string; schema: Schema }>();
  protected readonly lineSchemas = computed(() => {
    const out = new Map<number, Schema>();
    for (const r of this.rows()) {
      const who = (r.model['who'] as string[] | undefined) ?? [];
      const outside = speakersOutside(r);
      const options = [...who.map((n) => ({ value: n, label: n })), ...outside.map((n) => ({ value: n, label: `${n || this.t.beats.needs.speaker('')} (${this.t.beats.notInScene})` }))];
      const sig = JSON.stringify(options);
      let hit = this.lineCache.get(r.key);
      if (!hit || hit.sig !== sig) {
        const fields = (this.lineBase.fields as unknown as Loose[]).map((f) => (f.key === 'who' ? { ...f, options } : f));
        hit = { sig, schema: { ...this.lineBase, fields } as unknown as Schema };
        this.lineCache.set(r.key, hit);
      }
      out.set(r.key, hit.schema);
    }
    return out;
  });

  constructor() {
    this.store.loadWriters();
    // What the server holds is what the cards show: a plan that comes in (written, saved, read again) loads into them, unless it is the one already shown.
    effect(() => {
      const p = this.plan();
      const key = JSON.stringify(p);
      untracked(() => {
        if (key === this.seeded) return;
        this.seeded = key;
        this.rows.set(p ? rowsOf(p, this.keys) : []);
      });
    });
  }

  protected faultText(f: BeatFault): string {
    const n = this.t.beats.needs;
    return f.code === 'speaker' ? n.speaker(f.who) : f.code === 'noAction' ? n.noAction : f.code === 'place' ? n.place : f.code === 'people' ? n.people : f.code === 'empty' ? n.empty : n.long;
  }

  protected writerOf(): Writer | undefined {
    const provider = this.writer().provider.trim();
    const model = this.writer().model.trim();
    return provider || model ? { ...(provider ? { provider } : {}), ...(model ? { model } : {}) } : undefined;
  }

  /** Has the director write the scenes (a second time, after a confirmation: it replaces the plan with the person's edits). */
  protected async write(): Promise<void> {
    if (!this.canWrite()) return;
    if (this.plan()) {
      const { confirmed } = await this.confirmService.ask({ question: this.t.beats.replace.question, confirmLabel: this.t.beats.replace.confirm, detail: this.t.beats.replace.detail });
      if (!confirmed) return;
    }
    this.store.writeBeats(this.writerOf());
  }

  protected save(): void {
    const plan = this.plan();
    if (!plan || !this.canSave()) return;
    this.store.saveBeats(beatsOf(this.rows()), plan.approved);
  }

  protected approve(): void {
    if (!this.plan() || !this.canApprove()) return;
    this.store.approveBeats(beatsOf(this.rows()));
  }

  protected addBeat(): void {
    this.rows.update((rows) => [...rows, newBeat(this.keys, rows)]);
  }

  protected changeBeat(key: number, model: FormModel): void {
    this.rows.update((rows) => rows.map((r) => (r.key === key ? { ...r, model } : r)));
  }

  protected removeBeat(key: number): void {
    this.rows.update((rows) => rows.filter((r) => r.key !== key));
  }

  protected moveBeat(key: number, by: -1 | 1): void {
    this.rows.update((rows) => moved(rows, key, by));
  }

  protected addLine(key: number): void {
    this.rows.update((rows) => rows.map((r) => (r.key === key ? { ...r, lines: [...r.lines, newLine(this.keys, r)] } : r)));
  }

  protected changeLine(beat: number, line: number, model: FormModel): void {
    this.rows.update((rows) => rows.map((r) => (r.key === beat ? { ...r, lines: r.lines.map((l) => (l.key === line ? { ...l, model } : l)) } : r)));
  }

  protected removeLine(beat: number, line: number): void {
    this.rows.update((rows) => rows.map((r) => (r.key === beat ? { ...r, lines: r.lines.filter((l) => l.key !== line) } : r)));
  }

  /** What the shared confirmation asks before a scene is removed: it names it and the lines that go with it. */
  protected beatRequest(row: BeatRow, index: number): ConfirmRequest {
    const lost = row.lines.map((l) => this.t.beats.lineName(String(l.model['who'] ?? ''), String(l.model['text'] ?? '')));
    return { thing: this.t.beats.beatName(index + 1, String(row.model['action'] ?? '').trim()), noun: this.t.beats.beatNoun, ...(lost.length ? { lost } : {}) };
  }

  protected lineRequest(line: LineRow): ConfirmRequest {
    return { thing: this.t.beats.lineName(String(line.model['who'] ?? ''), String(line.model['text'] ?? '')), noun: this.t.beats.lineNoun };
  }
}
