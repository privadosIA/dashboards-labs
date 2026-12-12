import { ChangeDetectionStrategy, Component, effect, inject, input, output, signal } from '@angular/core';
import { DynamicFormComponent } from '@core/dynamic-forms';

import { LanguageService } from '../../core/language';
import { textsFor } from '../../core/texts';
import type { Motion, MotionPatch } from '../../motions/model';
import { validateMotionText } from '../../motions/validate';
import { motionEditSchema } from '../schemas';

/**
 * The form that changes the title and the tags of a motion that is in the library. It is filled from the motion, says which limit a text passes before
 * sending anything, and gives the dialog only what changed (what is not in the patch stays as it is). A refusal of the server is shown beside the form.
 */
@Component({
  selector: 'app-motion-edit',
  templateUrl: './motion-edit.html',
  styleUrl: './motion-edit.scss',
  imports: [DynamicFormComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MotionEdit {
  readonly motion = input.required<Motion>();
  /** What the server said when it refused the change (or that the motion is gone), to show beside the form. */
  readonly error = input('');
  readonly saving = input(false);
  /** The patch to send: only the fields that differ from the motion. */
  readonly save = output<MotionPatch>();
  /** Closed without a change (or with none made): nothing is sent. */
  readonly dismissed = output<void>();

  protected readonly t = textsFor(inject(LanguageService).lang);
  protected readonly schema = motionEditSchema(inject(LanguageService).lang);
  protected readonly model = signal<Record<string, unknown>>({ title: '', tags: '' });
  /** The limits the text passes, said before anything is sent. */
  protected readonly problem = signal('');

  constructor() {
    // the form starts from the motion it was opened for (and follows a different motion being chosen)
    effect(() => {
      const m = this.motion();
      this.model.set({ title: m.title, tags: m.tags.join(', ') });
      this.problem.set('');
    });
  }

  protected submit(): void {
    const m = this.motion();
    const read = (key: string): string => (typeof this.model()[key] === 'string' ? (this.model()[key] as string) : '');
    const title = read('title').trim();
    const tags = read('tags')
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean);
    const patch: MotionPatch = {
      ...(title !== m.title ? { title } : {}),
      ...(tags.join('\n') !== m.tags.join('\n') ? { tags } : {}),
    };
    if (Object.keys(patch).length === 0) return this.dismissed.emit();
    const problems = validateMotionText(patch);
    if (problems.length) {
      this.problem.set(`${this.t.motionLibrary.editRefused} ${problems.join('; ')}`);
      return;
    }
    this.problem.set('');
    this.save.emit(patch);
  }
}
