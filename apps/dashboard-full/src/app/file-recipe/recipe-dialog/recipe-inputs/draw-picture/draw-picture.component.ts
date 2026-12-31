import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, Injector, afterNextRender, effect, inject, input, output, signal, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { DynamicFormComponent } from '@core/dynamic-forms';
import { AutoAnimateDirective } from '@lab/motion-ui';
import { firstValueFrom } from 'rxjs';

import { ImageEditResult } from '../../../../core/api.models';
import { ApiService } from '../../../../core/api.service';
import { ModelFitComponent } from '../../../../shared/model-fit/model-fit.component';
import { schemaFor } from '../../../../shared/dynamic/schema-loader';
import { PICTURE_TYPES } from '../place-inputs';
import formsEn from './dynamic/forms.en.json';
import formsEs from './dynamic/forms.es.json';
import { PictureModelsStore } from './picture-models.store';

/**
 * Draws the picture a file asks for and does not carry, from a text and the model the person chooses, with no project (`POST /api/pictures`). The result is followed as an image
 * edit, looked at, and either accepted (it becomes the picture of the card, as if the person had uploaded it) or drawn again or thrown away. What the server keeps of it is deleted
 * when it is accepted, replaced, discarded or the card goes. It is offered only when some model can draw from a text now.
 */
@Component({
  selector: 'app-draw-picture',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AutoAnimateDirective, DynamicFormComponent, ModelFitComponent, MatButtonModule, MatIconModule, MatProgressBarModule],
  templateUrl: './draw-picture.component.html',
  styleUrl: './draw-picture.component.scss',
})
export class DrawPictureComponent {
  /** The role the picture is for: it names the file that is given. */
  readonly role = input.required<string>();
  /** The picture the person accepted, as a file like one they had chosen. */
  readonly drawn = output<File>();

  private readonly api = inject(ApiService);
  protected readonly store = inject(PictureModelsStore);

  protected readonly schema = schemaFor({ es: formsEs, en: formsEn });
  protected readonly open = signal(false);
  protected readonly model = signal<Record<string, unknown>>({ prompt: '', model: '', width: null, height: null });
  protected readonly drawing = signal(false);
  protected readonly progress = signal(0);
  protected readonly problem = signal('');
  protected readonly result = signal<ImageEditResult | null>(null);
  protected readonly size = signal('');
  /** How long to wait between two looks at the picture being made. */
  protected pollMs = 1200;

  /** The image edit the server holds for what the card shows (the one being made or the one on view). */
  private editId: string | null = null;
  private gone = false;

  private readonly box = viewChild<ElementRef<HTMLElement>>('resultBox');
  private readonly injector = inject(Injector);

  constructor() {
    // The picture appears under the form, where the window may cut the card: it is brought into view once it is there and again when it has loaded (it grows then).
    effect(() => {
      if (!this.result()) return;
      afterNextRender(() => this.reveal(), { injector: this.injector });
    });
    // Whether there is a model to draw with decides if the card offers anything, so it is asked for when the card appears (once for all the cards).
    void this.store.ensure();
    inject(DestroyRef).onDestroy(() => {
      this.gone = true;
      void this.forget();
    });
  }

  protected show(): void {
    this.open.set(true);
  }

  /** Puts the drawn picture at the top of what the window shows (not animated for who asks for less motion). */
  protected reveal(): void {
    this.box()?.nativeElement.scrollIntoView?.({ block: 'start', behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ? 'auto' : 'smooth' });
  }

  protected hide(): void {
    this.open.set(false);
  }

  protected url(r: ImageEditResult): string {
    return this.api.imageEditUrl(r.image);
  }

  protected async draw(): Promise<void> {
    const form = this.model();
    const prompt = String(form['prompt'] ?? '').trim();
    const width = this.whole(form['width']);
    const height = this.whole(form['height']);
    if (!prompt) {
      this.problem.set($localize`:@@recipe.draw.noPrompt:Say what to draw.`);
      return;
    }
    if ((width === null) !== (height === null)) {
      this.problem.set($localize`:@@recipe.draw.oneSide:Give the width and the height, or neither.`);
      return;
    }
    const model = String(form['model'] ?? '');
    this.problem.set('');
    this.drawing.set(true);
    this.progress.set(0);
    this.result.set(null);
    await this.forget();
    try {
      let edit = await firstValueFrom(this.api.drawPicture({ prompt, ...(model ? { model } : {}), ...(width !== null && height !== null ? { width, height } : {}) }));
      this.editId = edit.id;
      while (!this.gone && (edit.state === 'queued' || edit.state === 'running')) {
        await new Promise((resolve) => setTimeout(resolve, this.pollMs));
        if (this.gone) return;
        edit = await firstValueFrom(this.api.getImageEdit(edit.id));
        this.progress.set(edit.progress ?? 0);
      }
      const first = edit.results?.[0];
      if (edit.state === 'done' && first) {
        this.result.set(first);
        const { width: w, height: h } = edit.request;
        this.size.set(w && h ? `${w}×${h}` : '');
      } else this.problem.set(edit.error || $localize`:@@recipe.draw.notMade:The picture was not made.`);
    } catch (e) {
      this.problem.set(this.said(e as HttpErrorResponse));
    } finally {
      this.drawing.set(false);
    }
  }

  /** The picture on view becomes the picture of the card. */
  protected async accept(): Promise<void> {
    const r = this.result();
    if (!r) return;
    this.drawing.set(true);
    this.problem.set('');
    try {
      const blob = await firstValueFrom(this.api.imageEditBlob(r.image));
      const type = PICTURE_TYPES.includes(blob.type) ? blob.type : 'image/png';
      this.drawn.emit(new File([blob], `drawn-${this.role()}.${type === 'image/jpeg' ? 'jpg' : type === 'image/webp' ? 'webp' : 'png'}`, { type }));
      this.result.set(null);
      this.open.set(false);
      await this.forget();
    } catch (e) {
      this.problem.set(this.said(e as HttpErrorResponse));
    } finally {
      this.drawing.set(false);
    }
  }

  protected async throwAway(): Promise<void> {
    this.result.set(null);
    await this.forget();
  }

  /** The server keeps an image edit until it is deleted: what the card no longer shows goes. */
  private async forget(): Promise<void> {
    const id = this.editId;
    this.editId = null;
    if (id) await firstValueFrom(this.api.deleteImageEdit(id)).catch(() => undefined);
  }

  private whole(v: unknown): number | null {
    const n = typeof v === 'string' ? Number(v.trim()) : v;
    return typeof n === 'number' && Number.isFinite(n) && n > 0 ? Math.round(n) : null;
  }

  /** The server's reason in its words; an older server that has no such operation says so. */
  private said(e: HttpErrorResponse): string {
    if (e.status === 404 || e.status === 405) return $localize`:@@recipe.draw.noServer:This server cannot draw a picture without a project.`;
    return e.error?.error?.message ?? $localize`:@@recipe.draw.failed:The picture could not be drawn.`;
  }
}
