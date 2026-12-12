import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DynamicFormComponent } from '@core/dynamic-forms';
import { pickSchema } from '@lab/forms-kit';

import { PIECE_DEVICES, isProposing, type PieceDetail, type PiecePatch } from '@lab/animation-core';
import { ANIMATION } from '../../animation/tokens';
import { LanguageService } from '../../core/language';
import { textsFor } from '../../core/texts';
import { failureText } from '../../shared/failure-text';
import { LOCK_KEY, withLock } from '../../shared/lock';
import en from './dynamic/piece-details.en.json';
import es from './dynamic/piece-details.es.json';

type FormModel = Record<string, unknown>;

/** The fields of the form that can be cleared (an empty text clears them); the title cannot. */
const CLEARABLE = ['client', 'prompt', 'world', 'hook', 'device'] as const;

/** The form's model of a piece: what it has, as text (a missing one is empty). */
export const detailsModel = (piece: PieceDetail): FormModel => ({
  title: piece.title,
  client: piece.client ?? '',
  prompt: piece.prompt ?? '',
  world: piece.world ?? '',
  hook: piece.hook ?? '',
  device: piece.device ?? '',
});

/** What differs from the piece, as the patch the server takes: only the fields that changed, and `null` for one that was emptied. */
export function patchOf(piece: PieceDetail, model: Readonly<Record<string, unknown>>): PiecePatch {
  const now = detailsModel(piece);
  const patch: Record<string, string | null> = {};
  const title = String(model['title'] ?? '');
  if (title.trim() !== String(now['title'])) patch['title'] = title.trim();
  for (const key of CLEARABLE) {
    const typed = String(model[key] ?? '').trim();
    if (typed !== String(now[key])) patch[key] = typed === '' ? null : typed;
  }
  return patch as PiecePatch;
}

/** The details of a piece that can change after it is made: title, client, prompt, world, hook and device. They are sent as a patch of what changed. */
@Component({
  selector: 'app-piece-details',
  imports: [DynamicFormComponent],
  templateUrl: './details.html',
  styleUrl: './details.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PieceDetails {
  readonly piece = input.required<PieceDetail>();
  /** The piece as the server holds it after the details were saved. */
  readonly saved = output<PieceDetail>();

  private readonly port = inject(ANIMATION);
  private readonly destroyed = inject(DestroyRef);
  private readonly lang = inject(LanguageService).lang;
  private readonly texts = textsFor(this.lang);
  protected readonly t = this.texts.details;
  private readonly base = pickSchema('piece-details', { en, es }, this.lang);

  /** The server refuses a change while a proposal is being written: the form is off and says why. */
  protected readonly locked = computed(() => isProposing(this.piece()));
  protected readonly schema = computed(() =>
    withLock({
      ...this.base,
      fields: this.base.fields.map((f) =>
        'key' in f && f.key === 'device' ? { ...f, options: [{ value: '', label: this.t.noDevice }, ...PIECE_DEVICES.map((d) => ({ value: d, label: this.t.devices[d] }))] } : f,
      ),
    } as typeof this.base),
  );
  protected readonly model = signal<FormModel>({});
  protected readonly valid = signal(false);
  protected readonly working = signal(false);
  protected readonly done = signal(false);
  /** Why the server refused the change, in its own words. */
  protected readonly refused = signal('');
  protected readonly changed = computed(() => Object.keys(patchOf(this.piece(), this.model())).length > 0);

  constructor() {
    // The form starts from the piece, and again whenever the piece changes (a save, a proposal that replaced it).
    effect(() => {
      const piece = this.piece();
      untracked(() => this.model.set({ ...detailsModel(piece), [LOCK_KEY]: this.locked() }));
    });
    effect(() => {
      const locked = this.locked();
      untracked(() => this.model.update((m) => (m[LOCK_KEY] === locked ? m : { ...m, [LOCK_KEY]: locked })));
    });
  }

  protected save(): void {
    if (this.working() || this.locked() || !this.valid() || !this.changed()) return;
    const patch = patchOf(this.piece(), this.model());
    this.working.set(true);
    this.refused.set('');
    this.done.set(false);
    this.port
      .editPiece(this.piece().id, patch)
      .pipe(takeUntilDestroyed(this.destroyed))
      .subscribe({
        next: (piece) => {
          this.working.set(false);
          this.done.set(true);
          this.saved.emit(piece);
        },
        // What the person typed stays in the form and the piece stays as the server holds it.
        error: (e) => {
          this.working.set(false);
          this.refused.set(failureText(e, this.texts));
        },
      });
  }
}
