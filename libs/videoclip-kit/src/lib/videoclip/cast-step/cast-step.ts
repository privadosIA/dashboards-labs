import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';
import { AutoAnimateDirective } from '@lab/motion-ui';

import { LanguageService } from '../../core/language';
import type { CastMember } from '../../port/model';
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
  imports: [AutoAnimateDirective, MatIconModule, MatTooltip],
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

  /** The models that can draw: with fewer than two there is nothing to choose and the cards have no select. */
  protected readonly models = this.store.castModels;
  protected readonly choosable = computed(() => this.models().length > 1);

  constructor() {
    this.store.loadCastModels();
    // Each picture is read when its member has one and again after each change (the version moves).
    effect(() => {
      this.store.pictureVersions();
      this.store.song();
      const names = this.members().filter((m) => m.reference).map((m) => m.name);
      untracked(() => names.forEach((n) => this.store.loadPicture(n)));
    });
  }

  protected text(m: CastMember): string {
    return this.store.castText(m);
  }

  protected model(m: CastMember): string {
    return this.store.castModel(m);
  }

  protected typeText(name: string, event: Event): void {
    this.store.setCastText(name, (event.target as HTMLTextAreaElement).value);
  }

  protected chooseModel(name: string, event: Event): void {
    this.store.setCastModel(name, (event.target as HTMLSelectElement).value);
  }

  /** The name of the model that drew a picture, from the server's list (its id when the list has no such entry). */
  protected modelName(id: string): string {
    return this.models().find((m) => m.id === id)?.name ?? id;
  }

  protected optionLabel(m: { name: string; available: boolean; reason?: string; noAdult: boolean }): string {
    const label = m.available ? m.name : this.t.cast.unavailable(m.name, m.reason ?? '');
    return m.noAdult ? `${label} (${this.t.cast.noAdult})` : label;
  }

  protected drawing(name: string): boolean {
    return this.store.busy() === `draw:${name}`;
  }

  /** Saves the picture of a member as a file: its name is the song's and the member's, and its extension the one of the picture (the person's own may be a JPEG or a WebP). */
  protected async download(name: string): Promise<void> {
    const src = this.picture(name);
    if (!src) return;
    let extension = 'png';
    try {
      const type = (await (await fetch(src)).blob()).type;
      extension = type === 'image/jpeg' ? 'jpg' : type === 'image/webp' ? 'webp' : 'png';
    } catch {
      // The type could not be read: the name keeps the usual one.
    }
    const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const link = document.createElement('a');
    link.href = src;
    link.download = `${[this.store.song()?.track, name].filter(Boolean).map((p) => slug(p as string)).join('-')}.${extension}`;
    link.click();
  }

  protected picture(name: string): string {
    return this.store.pictureSources()[name] ?? '';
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
