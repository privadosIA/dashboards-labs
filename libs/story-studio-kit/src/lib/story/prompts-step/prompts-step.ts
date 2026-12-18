import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ConfirmService } from '@lab/confirm-ui';
import { AutoAnimateDirective } from '@lab/motion-ui';
import type { PromptEdit, Writer } from '@lab/story-kit';

import { LanguageService } from '../../core/language';
import { textsFor } from '../../core/texts';
import { FailureCard } from '../failure-card/failure-card';
import { AUTO, WriterPick, type WriterChoice } from '../../shared/writer-pick/writer-pick';
import { StoryStore } from '../story.store';
import { countsOf, ownedBy } from './prompts-rows';
import { ShotCard } from './shot-card/shot-card';

/** The sixth step: a card for each shot of the film with what it is drawn from, and the way to have the director write every one, the missing ones or the ones with faults. */
@Component({
  selector: 'lab-prompts-step',
  imports: [WriterPick, AutoAnimateDirective, FailureCard, ShotCard],
  templateUrl: './prompts-step.html',
  styleUrl: './prompts-step.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PromptsStep {
  protected readonly store = inject(StoryStore);
  private readonly confirmService = inject(ConfirmService);
  private readonly lang = inject(LanguageService).lang;
  protected readonly t = textsFor(this.lang);
  /** Who writes: the two combos; Automatic sends neither. */
  protected readonly writer = signal<WriterChoice>(AUTO);

  constructor() {
    this.store.loadWriters();
  }

  protected readonly shots = computed(() => this.store.story()?.shots ?? []);
  protected readonly prompts = computed(() => this.store.story()?.prompts ?? {});
  protected readonly cast = computed(() => (this.store.story()?.treatment?.cast ?? []).map((m) => m.name));
  protected readonly counts = computed(() => countsOf(this.shots(), this.prompts()));
  protected readonly canAct = computed(() => this.store.canWrite() && this.shots().length > 0);
  protected readonly canWriteMissing = computed(() => this.canAct() && this.counts().missing > 0 && this.counts().written > 0);
  protected readonly canWriteReview = computed(() => this.canAct() && this.counts().review > 0);
  protected readonly ready = computed(() => this.shots().length > 0 && this.counts().missing === 0 && this.store.story()?.next === 'project');

  private writerOf(): Writer | undefined {
    const provider = this.writer().provider.trim();
    const model = this.writer().model.trim();
    return provider || model ? { ...(provider ? { provider } : {}), ...(model ? { model } : {}) } : undefined;
  }

  /** Writing the whole film again takes away what the person wrote: ask first, once, with how many. */
  private async mayWrite(): Promise<boolean> {
    const own = ownedBy(this.shots(), this.prompts()).length;
    if (own === 0) return true;
    const { confirmed } = await this.confirmService.ask({ question: this.t.prompts.replace.question, confirmLabel: this.t.prompts.replace.confirm, detail: this.t.prompts.replace.detail(own) });
    return confirmed;
  }

  protected async write(): Promise<void> {
    if (!this.canAct() || !(await this.mayWrite())) return;
    this.store.writePrompts({ ...this.writerOf() });
  }

  protected writeMissing(): void {
    if (this.canWriteMissing()) this.store.writePrompts({ onlyMissing: true, ...this.writerOf() });
  }

  protected writeReview(): void {
    if (this.canWriteReview()) this.store.writePrompts({ onlyReview: true, ...this.writerOf() });
  }

  protected save(e: { scene: string; edit: PromptEdit }): void {
    if (this.store.canWrite()) this.store.savePrompt(e.scene, e.edit);
  }

  protected rewrite(e: { scene: string; instruction: string }): void {
    if (this.store.canWrite()) this.store.rewritePrompt(e.scene, e.instruction, this.writerOf());
  }
}
