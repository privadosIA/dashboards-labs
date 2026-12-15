import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, computed, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';
import { DynamicFormComponent } from '@core/dynamic-forms';
import { pickSchema } from '@lab/forms-kit';
import { AutoAnimateDirective } from '@lab/motion-ui';

import { LanguageService } from '../../core/language';
import { textsFor } from '../../core/texts';
import type { PiecePrompts, WriterOption } from '../../port/model';
import type { PromptsEdit, Writer } from '../../port/port';
import { VideoclipStore } from '../videoclip.store';
import enEdit from './dynamic/prompt-edit.en.json';
import esEdit from './dynamic/prompt-edit.es.json';
import enRewrite from './dynamic/prompt-rewrite.en.json';
import esRewrite from './dynamic/prompt-rewrite.es.json';

type FormModel = Record<string, unknown>;
const text = (v: unknown): string => (typeof v === 'string' ? v : '');

/** What the edit form holds as the changes of a piece's prompts. */
export const toPromptsEdit = (m: FormModel): PromptsEdit => ({
  imagePrompt: text(m['imagePrompt']).trim(),
  videoPrompt: text(m['videoPrompt']).trim(),
  camera: text(m['camera']).trim(),
  continuityNote: text(m['continuityNote']).trim(),
  singerOnCamera: m['singerOnCamera'] === true,
});

type Open = { n: number; mode: 'edit' | 'rewrite' } | null;

/** The fourth step: the director writes the prompts of every piece, and the person edits one or asks for one again. */
@Component({
  selector: 'lab-prompts-step',
  imports: [DynamicFormComponent, AutoAnimateDirective, MatIconModule, MatTooltip],
  templateUrl: './prompts-step.html',
  styleUrl: './prompts-step.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PromptsStep {
  protected readonly store = inject(VideoclipStore);
  private readonly lang = inject(LanguageService).lang;
  protected readonly t = textsFor(this.lang);
  protected readonly editSchema = pickSchema('prompt-edit', { en: enEdit, es: esEdit }, this.lang);
  protected readonly rewriteSchema = pickSchema('prompt-rewrite', { en: enRewrite, es: esRewrite }, this.lang);

  protected readonly writer = signal<FormModel>({});

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    this.store.loadWriterCatalog();
    // Sent here to see a piece (the launch summary does): it is shown once, when the step is drawn.
    afterNextRender(() => {
      const piece = this.store.takeFocus();
      if (piece !== null) this.host.nativeElement.querySelector(`[data-piece="${piece}"]`)?.scrollIntoView?.({ block: 'center' });
    });
  }
  protected readonly edit = signal<FormModel>({});
  protected readonly rewrite = signal<FormModel>({});
  protected readonly editValid = signal(true);
  protected readonly rewriteValid = signal(true);
  protected readonly open = signal<Open>(null);

  protected readonly pieces = computed(() => this.store.chop()?.pieces ?? []);
  protected readonly prompts = computed(() => this.store.direction().prompts);
  protected readonly approved = computed(() => this.store.treatment()?.approved === true);
  protected readonly someMissing = computed(() => this.prompts().length > 0 && this.prompts().length < this.pieces().length);
  protected readonly writing = computed(() => this.store.busy() === 'prompts');
  protected readonly idle = computed(() => this.store.busy() === null);
  protected readonly fallback = computed(() => this.store.direction().fallback ?? 0);
  protected readonly review = computed(() => this.store.direction().review ?? 0);
  /** The pieces ticked to be written again. */
  protected readonly selected = signal<ReadonlySet<number>>(new Set());
  /** The pieces the server says need another look. */
  protected readonly reviewPieces = computed(() => this.store.direction().reviewPieces ?? []);
  protected readonly selectedList = computed(() => this.prompts().map((p) => p.n).filter((n) => this.selected().has(n)));
  /** What can write: the server's catalog from the start, and what a call that wrote offered (its flags, such as the leave to send the words away, are the newer). */
  protected readonly writers = computed(() => {
    const merged = new Map<string, WriterOption>();
    for (const o of [...this.store.writerCatalog(), ...(this.store.direction().writers ?? [])]) merged.set(`${o.provider}/${o.model}`, { ...merged.get(`${o.provider}/${o.model}`), ...o });
    return [...merged.values()];
  });
  protected readonly suggestion = computed(() => this.store.direction().suggestion ?? '');
  /** The rewrite of a piece was refused by the model (a 502): the piece keeps what it had, and the server's words come beside. */
  protected readonly rewriting = (n: number): boolean => this.store.busy() === `rewrite:${n}`;

  private writerNow(): Writer {
    const w = this.writer();
    return { provider: text(w['provider']).trim(), model: text(w['model']).trim() };
  }

  protected toggle(n: number): void {
    this.selected.update((all) => {
      const next = new Set(all);
      if (!next.delete(n)) next.add(n);
      return next;
    });
  }

  protected selectReview(): void {
    this.selected.set(new Set(this.reviewPieces()));
  }

  protected selectAll(): void {
    this.selected.set(new Set(this.prompts().map((p) => p.n)));
  }

  protected selectNone(): void {
    this.selected.set(new Set());
  }

  /** Writes exactly the ticked pieces again, with the model chosen in «Who writes»; the ticks go away with the answer. */
  protected writeSelected(): void {
    const pieces = this.selectedList();
    if (!this.approved() || !this.idle() || pieces.length === 0) return;
    this.store.writePromptsOf(pieces, this.writerNow());
    this.selected.set(new Set());
  }

  /** The providers the server offers to write again with, once each, in the order it lists them. */
  protected readonly providers = computed(() => {
    const seen = new Map<string, string>();
    for (const o of this.writers()) if (!seen.has(o.provider)) seen.set(o.provider, o.name);
    return [...seen].map(([id, name]) => ({ id, name }));
  });
  /** The provider chosen in the first combo (empty: none yet). */
  protected readonly provider = computed(() => text(this.writer()['provider']));
  /** The models of the provider chosen: the second combo. */
  protected readonly modelsOfProvider = computed(() => this.writers().filter((o) => o.provider === this.provider()));
  protected readonly modelNow = computed(() => text(this.writer()['model']));

  /** Chooses the provider: the model is then the one the server marks as default among its models, else the first one that can be used. */
  protected chooseProvider(provider: string): void {
    if (!provider) {
      this.writer.set({});
      return;
    }
    const options = this.writers().filter((o) => o.provider === provider);
    const first = options.find((o) => o.isDefault && this.usable(o)) ?? options.find((o) => this.usable(o));
    this.writer.set({ provider, model: first?.model ?? '' });
  }

  /** Chooses the model of the provider: «Who writes» takes both, and the person writes the prompts again. */
  protected chooseModel(model: string): void {
    this.writer.set({ provider: this.provider(), model });
  }

  /** A model that sends the words away without leave cannot be chosen. */
  protected usable(option: WriterOption): boolean {
    return !(option.remote && !option.consented);
  }

  protected writerLabel(option: WriterOption): string {
    return this.t.prompts.writerLabel(option);
  }

  protected writeAll(onlyMissing: boolean): void {
    if (this.approved() && this.idle()) this.store.writePrompts(onlyMissing, this.writerNow());
  }

  protected openEdit(p: PiecePrompts): void {
    this.edit.set({ imagePrompt: p.imagePrompt, videoPrompt: p.videoPrompt, camera: p.camera, continuityNote: p.continuityNote, singerOnCamera: p.singerOnCamera });
    this.open.set({ n: p.n, mode: 'edit' });
  }

  protected openRewrite(p: PiecePrompts): void {
    this.rewrite.set({ instruction: '' });
    this.open.set({ n: p.n, mode: 'rewrite' });
  }

  protected close(): void {
    this.open.set(null);
  }

  protected saveEdit(n: number): void {
    if (!this.editValid() || !this.idle()) return;
    this.store.editPrompts(n, toPromptsEdit(this.edit()));
    this.close();
  }

  protected sendRewrite(n: number): void {
    if (!this.rewriteValid() || !this.idle()) return;
    this.store.rewritePrompts(n, text(this.rewrite()['instruction']), this.writerNow());
    this.close();
  }
}
