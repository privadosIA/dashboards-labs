import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { DynamicFormComponent } from '@core/dynamic-forms';
import { pickSchema } from '@lab/forms-kit';

import { AnimationFailure } from '@lab/animation-core';
import { ANIMATION } from '../../animation/tokens';
import { injectLink } from '../../core/links';
import { LanguageService } from '../../core/language';
import { textsFor } from '../../core/texts';
import { failureText } from '../../shared/failure-text';
import { PartPreview } from '../part-preview/part-preview';
import en from '../dynamic/edit-draft.en.json';
import es from '../dynamic/edit-draft.es.json';
import { PART_TEMPLATE } from './template';

type FormModel = Record<string, unknown>;

/**
 * A part written from scratch: the two texts, starting from a template, saved as a draft with no assistant. The draft page takes it from there
 * (preview, changes, approval), also when the text did not pass: that draft is `failed` with its problems and the text to fix.
 */
@Component({
  selector: 'app-new-part-page',
  imports: [DynamicFormComponent, RouterLink, PartPreview],
  templateUrl: './new-part.page.html',
  styleUrl: './new-part.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NewPartPage {
  private readonly port = inject(ANIMATION);
  private readonly router = inject(Router);
  private readonly destroyed = inject(DestroyRef);
  protected readonly link = injectLink();
  private readonly lang = inject(LanguageService).lang;
  private readonly texts = textsFor(this.lang);
  protected readonly t = this.texts.parts;
  protected readonly schema = pickSchema('edit-draft', { en, es }, this.lang);

  protected readonly model = signal<FormModel>({ manifest: PART_TEMPLATE.manifest, fragment: PART_TEMPLATE.fragment });
  protected readonly manifestText = computed(() => String(this.model()['manifest'] ?? ''));
  protected readonly fragmentText = computed(() => String(this.model()['fragment'] ?? ''));
  protected readonly valid = signal(true);
  protected readonly creating = signal(false);
  /** A part is being kept at once (no draft). */
  protected readonly keeping = signal(false);
  /** The problems the server found in the text when it was kept as a part, one to a line of its reason. */
  protected readonly problems = signal<readonly string[]>([]);
  /** Why the draft could not be made, in the server's words (it has no Chrome, for one). */
  protected readonly refused = signal('');

  protected create(): void {
    if (this.creating() || this.keeping() || !this.valid()) return;
    const m = this.model();
    this.creating.set(true);
    this.refused.set('');
    this.problems.set([]);
    this.port
      .createDraftFromText({ manifest: String(m['manifest'] ?? ''), fragment: String(m['fragment'] ?? '') })
      .pipe(takeUntilDestroyed(this.destroyed))
      .subscribe({
        next: (d) => {
          this.creating.set(false);
          void this.router.navigate([this.link('parts', d.id)]);
        },
        // What the person wrote stays in the form.
        error: (e) => {
          this.creating.set(false);
          this.refused.set(failureText(e, this.texts));
        },
      });
  }

  /**
   * Keeps the part at once, with no draft and no assistant: the server checks it like an approval. On success the user's parts open and say it is saved; otherwise what
   * the server found is shown (the problems one to a line, a name that is taken, a server with no Chrome) and what was written stays in the form.
   */
  protected savePart(): void {
    if (this.creating() || this.keeping() || !this.valid()) return;
    const m = this.model();
    this.keeping.set(true);
    this.refused.set('');
    this.problems.set([]);
    this.port
      .createPart({ manifest: String(m['manifest'] ?? ''), fragment: String(m['fragment'] ?? '') })
      .pipe(takeUntilDestroyed(this.destroyed))
      .subscribe({
        next: (part) => {
          this.keeping.set(false);
          void this.router.navigate([this.link('parts')], { queryParams: { saved: part.name } });
        },
        error: (e) => {
          this.keeping.set(false);
          if (e instanceof AnimationFailure && e.kind === 'refused') this.problems.set(e.reason.split('\n').map((l) => l.trim()).filter(Boolean));
          else if (e instanceof AnimationFailure && e.kind === 'busy') this.refused.set(`${this.t.newTaken} ${e.reason}`);
          else this.refused.set(failureText(e, this.texts));
        },
      });
  }
}
