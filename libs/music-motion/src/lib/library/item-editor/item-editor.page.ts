import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DynamicFormComponent } from '@core/dynamic-forms';
import { pickSchema } from '@lab/forms-kit';

import { AnimationFailure, type LibraryKind } from '@lab/animation-core';
import { ANIMATION } from '../../animation/tokens';
import { injectLink } from '../../core/links';
import { LanguageService } from '../../core/language';
import { textsFor } from '../../core/texts';
import { failureText } from '../../shared/failure-text';
import en from '../dynamic/library-item.en.json';
import es from '../dynamic/library-item.es.json';
import { backdropOf } from '../paint';
import { drawingKey, fileNames, filesOf, inputOf, kindOf, manifestOf, pictureOf, templateOf, withDrawings } from '../library-item';

type FormModel = Record<string, unknown>;

/** The name a copy starts with: the original's and `-copy`, cut to what a name can be (64). */
export const copyName = (name: string): string => {
  const cut = `${name}-copy`.slice(0, 64);
  let end = cut.length;
  while (end > 0 && cut[end - 1] === '-') end--;
  return cut.slice(0, end);
};

/**
 * A character or a background of the person's, new or to change. It is edited as the server takes it: the manifest as text and the drawing of each file the
 * manifest names, each with a picture beside it. The server checks the drawings, and what it finds is shown one problem to a line.
 */
@Component({
  selector: 'app-library-item-editor-page',
  imports: [DynamicFormComponent, RouterLink],
  templateUrl: './item-editor.page.html',
  styleUrl: './item-editor.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ItemEditorPage implements OnInit {
  private readonly port = inject(ANIMATION);
  private readonly router = inject(Router);
  private readonly destroyed = inject(DestroyRef);
  private readonly snapshot = inject(ActivatedRoute).snapshot;
  private readonly params = this.snapshot.paramMap;
  protected readonly link = injectLink();
  private readonly lang = inject(LanguageService).lang;
  private readonly texts = textsFor(this.lang);
  protected readonly t = this.texts.library;
  protected readonly e = this.t.editor;
  protected readonly common = this.texts;

  /** The kind the route names, `null` for anything else (the page then says there is nothing there). */
  protected readonly kind: LibraryKind | null = kindOf(this.params.get('kind'));
  /** The name of the item to change; none for a new one. */
  protected readonly name: string | null = this.params.get('name') ?? null;
  protected readonly isNew = this.name === null;
  /** The item a new one starts as a copy of (`?from=`), if any. */
  protected readonly from: string | null = (this.snapshot.queryParamMap?.get('from') ?? null) || null;

  /** `undefined` while it loads; `'ready'` when there is a form; otherwise why there is none. */
  protected readonly state = signal<'ready' | 'missing' | 'builtin' | 'failed' | undefined>(undefined);
  protected readonly error = signal('');
  protected readonly model = signal<FormModel>({});
  protected readonly valid = signal(true);
  protected readonly saving = signal(false);
  protected readonly saved = signal(false);
  /** The problems the server found, one to a line of its reason. */
  protected readonly problems = signal<readonly string[]>([]);
  /** Why a save did not happen for another reason (the name is taken, the server is not there), in the server's words. */
  protected readonly refused = signal('');
  /** The colour the pictures are shown on (the dark background of a piece). */
  protected readonly backdrop = backdropOf('dark');
  /** The pictures the browser could not draw, by their address. */
  private readonly broken = signal<ReadonlySet<string>>(new Set());

  /** The drawing files the manifest names, or `null` when what is typed is not JSON. Equal lists are the same, so that typing in the manifest does not rebuild the form. */
  protected readonly names = computed(() => (this.kind ? fileNames(this.kind, String(this.model()['manifest'] ?? '')) : null), { equal: (a, b) => (a === null || b === null ? a === b : a.join('\n') === b.join('\n')) });
  private readonly base = pickSchema('library-item', { en, es }, this.lang);
  protected readonly schema = computed(() => withDrawings(this.base, this.names() ?? [], this.e));
  /** A picture for each drawing that has a text. */
  protected readonly pictures = computed(() =>
    (this.names() ?? []).map((file, i) => {
      const text = String(this.model()[drawingKey(i)] ?? '');
      const src = pictureOf(text);
      return { file, text, src: src && !this.broken().has(src) ? src : null, empty: text.trim() === '' };
    }),
  );

  ngOnInit(): void {
    if (!this.kind) this.state.set('missing');
    else if (this.isNew && this.from) this.copy(this.kind, this.from);
    else if (this.isNew) this.start(this.kind);
    else this.load(this.kind, this.name as string);
  }

  private start(kind: LibraryKind): void {
    const template = templateOf(kind);
    this.model.set(this.modelOf(kind, template.manifest, template.files));
    this.state.set('ready');
  }

  /** A new item that starts as a copy of another: its manifest and drawings, under the name `<name>-copy`. */
  private copy(kind: LibraryKind, from: string): void {
    this.port
      .libraryItem(kind, from)
      .pipe(takeUntilDestroyed(this.destroyed))
      .subscribe({
        next: (item) => {
          const manifest = { ...manifestOf(kind, item), name: copyName(item.name) };
          this.model.set(this.modelOf(kind, JSON.stringify(manifest, null, 2), filesOf(kind, item)));
          this.state.set('ready');
        },
        error: (e) => this.failed(e),
      });
  }

  private load(kind: LibraryKind, name: string): void {
    this.port
      .libraryItem(kind, name)
      .pipe(takeUntilDestroyed(this.destroyed))
      .subscribe({
        next: (item) => {
          if (item.source === 'builtin') {
            this.state.set('builtin');
            return;
          }
          this.model.set(this.modelOf(kind, JSON.stringify(manifestOf(kind, item), null, 2), filesOf(kind, item)));
          this.state.set('ready');
        },
        error: (e) => this.failed(e),
      });
  }

  private failed(e: unknown): void {
    if (e instanceof AnimationFailure && e.kind === 'missing') this.state.set('missing');
    else {
      this.error.set(failureText(e, this.texts));
      this.state.set('failed');
    }
  }

  /** The form's model: the manifest text and, for the n-th file it names, the n-th drawing. */
  private modelOf(kind: LibraryKind, manifest: string, files: Readonly<Record<string, string>>): FormModel {
    const names = fileNames(kind, manifest) ?? [];
    return { manifest, ...Object.fromEntries(names.map((file, i) => [drawingKey(i), files[file] ?? ''])) };
  }

  protected markBroken(src: string): void {
    this.broken.update((set) => new Set([...set, src]));
  }

  protected save(): void {
    if (!this.kind || this.saving() || !this.valid() || this.state() !== 'ready') return;
    const input = inputOf(this.kind, this.model());
    if (!input) return;
    this.saving.set(true);
    this.saved.set(false);
    this.problems.set([]);
    this.refused.set('');
    const kind = this.kind;
    const call = this.isNew ? this.port.addLibraryItem(kind, input) : this.port.replaceLibraryItem(kind, this.name as string, input);
    call.pipe(takeUntilDestroyed(this.destroyed)).subscribe({
      next: () => {
        this.saving.set(false);
        this.saved.set(true);
        if (this.isNew) void this.router.navigate([this.link('library')]);
      },
      // What the person typed stays in the form and the item stays as the server holds it.
      error: (err) => {
        this.saving.set(false);
        if (err instanceof AnimationFailure && err.kind === 'refused') this.problems.set(err.reason.split('\n').map((l) => l.trim()).filter(Boolean));
        else if (err instanceof AnimationFailure && err.kind === 'busy') this.refused.set(`${this.e.taken} ${err.reason}`);
        else this.refused.set(failureText(err, this.texts));
      },
    });
  }
}
