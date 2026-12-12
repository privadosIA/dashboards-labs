import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { DynamicFormComponent } from '@core/dynamic-forms';
import { pickSchema } from '@lab/forms-kit';
import { AutoAnimateDirective } from '@lab/motion-ui';

import { formatBytes, formatDuration } from '../../core/format';
import { RouterLink } from '@angular/router';

import { LanguageService } from '../../core/language';
import { VIDEOCLIP_OPTIONS } from '../../core/options';
import { textsFor } from '../../core/texts';
import { withOptions } from '../../core/with-options';
import { VideoclipStore } from '../videoclip.store';
import enPiece from './dynamic/render-piece.en.json';
import esPiece from './dynamic/render-piece.es.json';
import enProject from './dynamic/render-project.en.json';
import esProject from './dynamic/render-project.es.json';
import { RenderStore } from './render.store';
import { ScenesView } from './scenes-view/scenes-view';

type FormModel = Record<string, unknown>;
type Asking = 'all' | 'unused' | 'every' | null;

/** The last step: the scenes of the project, its estimate, the run with its progress, the video, the clips in a piece and the cache. */
@Component({
  selector: 'lab-render-step',
  imports: [DynamicFormComponent, AutoAnimateDirective, RouterLink, ScenesView],
  providers: [RenderStore],
  templateUrl: './render-step.html',
  styleUrl: './render-step.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RenderStep {
  protected readonly store = inject(RenderStore);
  private readonly clip = inject(VideoclipStore);
  private readonly lang = inject(LanguageService).lang;
  protected readonly t = textsFor(this.lang);
  protected readonly bytes = formatBytes;
  protected readonly duration = formatDuration;

  private readonly baseProject = pickSchema('render-project', { en: enProject, es: esProject }, this.lang);
  private readonly basePiece = pickSchema('render-piece', { en: enPiece, es: esPiece }, this.lang);

  protected readonly form = signal<FormModel>({ project: this.clip.made()?.id ?? '' });
  protected readonly formValid = signal(false);
  protected readonly choice = signal<FormModel>({ piece: '', replace: false });
  protected readonly choiceValid = signal(false);
  protected readonly asking = signal<Asking>(null);
  private readonly pieceLinkOf = inject(VIDEOCLIP_OPTIONS, { optional: true })?.pieceLink;
  /** Where the piece the clips went into is, if the host says so. */
  protected readonly pieceLink = computed(() => (this.pieceLinkOf && this.store.usedIn() ? [...this.pieceLinkOf(this.store.usedIn())] : null));

  protected readonly projectSchema = this.baseProject;
  protected readonly pieceSchema = computed(() => withOptions(this.basePiece, 'piece', this.store.pieces().map((p) => ({ value: p.id, label: p.title }))));
  protected readonly idle = computed(() => this.store.busy() === null && !this.store.running());
  protected readonly name = computed(() => String(this.form()['project'] ?? '').trim());
  protected readonly sceneLines = computed(() => this.store.run()?.scenes ?? []);
  protected readonly skipped = computed(() => (this.store.freedAll()?.skipped ?? []).map((s) => s.id).join(', '));
  protected readonly busyRefusal = computed(() => this.store.failure()?.kind === 'busy');
  /** A failure of the scenes view shows its own lines there. */
  protected readonly generalFailure = computed(() => {
    const f = this.store.failure();
    return f && f.status !== 422 ? f : null;
  });

  constructor() {
    // The project made in this visit opens by itself; any other is named by the person.
    effect(() => {
      const made = this.clip.made();
      if (made) untracked(() => this.open(made.id));
    });
    // A piece is chosen when there is only one.
    effect(() => {
      const pieces = this.store.pieces();
      if (pieces.length === 1) untracked(() => this.choice.update((c) => ({ ...c, piece: pieces[0].id })));
    });
    inject(DestroyRef).onDestroy(() => this.store.close());
  }

  protected open(project: string = this.name()): void {
    if (!project) return;
    this.form.set({ project });
    this.store.open(project);
  }

  protected use(): void {
    const c = this.choice();
    if (this.choiceValid() && this.idle()) this.store.useClips(String(c['piece']), c['replace'] === true);
  }

  protected confirm(): void {
    const what = this.asking();
    this.asking.set(null);
    if (what === 'every') this.store.freeAllCache();
    else if (what) this.store.freeCache(what === 'unused');
  }
}
