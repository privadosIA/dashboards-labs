import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DynamicFormComponent } from '@core/dynamic-forms';
import { pickSchema } from '@lab/forms-kit';
import { AutoAnimateDirective } from '@lab/motion-ui';

import { LanguageService } from '../../core/language';
import { textsFor } from '../../core/texts';
import type { PiecePrompts } from '../../port/model';
import type { PromptsEdit, Writer } from '../../port/port';
import { VideoclipStore } from '../videoclip.store';
import enEdit from './dynamic/prompt-edit.en.json';
import esEdit from './dynamic/prompt-edit.es.json';
import enRewrite from './dynamic/prompt-rewrite.en.json';
import esRewrite from './dynamic/prompt-rewrite.es.json';
import enWriter from './dynamic/prompts-writer.en.json';
import esWriter from './dynamic/prompts-writer.es.json';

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
  imports: [DynamicFormComponent, AutoAnimateDirective],
  templateUrl: './prompts-step.html',
  styleUrl: './prompts-step.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PromptsStep {
  protected readonly store = inject(VideoclipStore);
  private readonly lang = inject(LanguageService).lang;
  protected readonly t = textsFor(this.lang);
  protected readonly writerSchema = pickSchema('prompts-writer', { en: enWriter, es: esWriter }, this.lang);
  protected readonly editSchema = pickSchema('prompt-edit', { en: enEdit, es: esEdit }, this.lang);
  protected readonly rewriteSchema = pickSchema('prompt-rewrite', { en: enRewrite, es: esRewrite }, this.lang);

  protected readonly writer = signal<FormModel>({});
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
  protected readonly suggestion = computed(() => this.store.direction().suggestion ?? '');
  /** The rewrite of a piece was refused by the model (a 502): the piece keeps what it had, and the server's words come beside. */
  protected readonly rewriting = (n: number): boolean => this.store.busy() === `rewrite:${n}`;

  private writerNow(): Writer {
    const w = this.writer();
    return { provider: text(w['provider']).trim(), model: text(w['model']).trim() };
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
