import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { AutoAnimateDirective } from '@lab/motion-ui';

import { LanguageService } from '../../core/language';
import { textsFor } from '../../core/texts';
import { VideoclipStore } from '../videoclip.store';

export const PICTURE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
export const MAX_PICTURE_BYTES = 10 * 1024 * 1024;

/** Why a file cannot be a reference picture, or null: it is checked on the screen so that nothing is sent. */
export function pictureProblem(file: { type: string; size: number }): 'notAPicture' | 'tooBig' | null {
  if (!PICTURE_TYPES.includes(file.type)) return 'notAPicture';
  return file.size > MAX_PICTURE_BYTES ? 'tooBig' : null;
}

/** The third step: a picture for each character, drawn or the person's own, and the approval of all of them. */
@Component({
  selector: 'lab-cast-step',
  imports: [AutoAnimateDirective],
  templateUrl: './cast-step.html',
  styleUrl: './cast-step.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CastStep {
  protected readonly store = inject(VideoclipStore);
  protected readonly t = textsFor(inject(LanguageService).lang);

  protected readonly treatment = this.store.treatment;
  protected readonly members = computed(() => this.treatment()?.cast ?? []);
  /** The characters that have no picture yet. */
  protected readonly missing = computed(() => this.members().filter((m) => !m.reference).map((m) => m.name));
  protected readonly approved = computed(() => this.treatment()?.castApproved === true);
  protected readonly canApprove = computed(() => this.members().length > 0 && this.missing().length === 0 && !this.approved() && this.store.busy() === null);
  /** The pictures are all there but the approval is gone: it must be given again. */
  protected readonly again = computed(() => !this.approved() && this.store.castWasApproved());
  /** What is wrong with the file the person chose, said on the screen. */
  protected readonly refused = signal<'notAPicture' | 'tooBig' | null>(null);
  protected readonly refusedFor = signal('');

  protected drawing(name: string): boolean {
    return this.store.busy() === `draw:${name}`;
  }

  protected picture(name: string): string {
    return this.store.pictureUrl(name);
  }

  protected draw(name: string): void {
    this.refused.set(null);
    this.store.drawPicture(name);
  }

  protected choose(name: string, input: HTMLInputElement): void {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const problem = pictureProblem(file);
    this.refused.set(problem);
    this.refusedFor.set(name);
    if (!problem) this.store.uploadPicture(name, file);
  }

  protected approve(): void {
    if (this.canApprove()) this.store.approveCast();
  }
}
