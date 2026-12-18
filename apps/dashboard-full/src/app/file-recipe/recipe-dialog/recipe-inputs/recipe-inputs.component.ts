import { ChangeDetectionStrategy, Component, DestroyRef, inject, input, model, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { AutoAnimateDirective } from '@lab/motion-ui';

import { RecipeInput } from '../../../core/api.models';
import { DrawPictureComponent } from './draw-picture/draw-picture.component';
import { GivenPictures, PICTURE_MAX_BYTES, PICTURE_TYPES, fieldOf, roleName } from './place-inputs';

/**
 * The pictures the file was made from and does not carry, one card each: the person drops or chooses the picture, sees it and can take it away. Nothing is uploaded
 * here: the pictures are kept until the project is created, and they go to its sources then. The card takes the drop itself, so the window does not open the picture
 * as a file to read. A picture can also be drawn from a text (`app-draw-picture`); the one the person accepts is given like a chosen file.
 */
@Component({
  selector: 'app-recipe-inputs',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AutoAnimateDirective, DrawPictureComponent, MatButtonModule, MatIconModule],
  templateUrl: './recipe-inputs.component.html',
  styleUrl: './recipe-inputs.component.scss',
})
export class RecipeInputsComponent {
  readonly inputs = input.required<RecipeInput[]>();
  /** The pictures given so far, by the position of their input. */
  readonly pictures = model<GivenPictures>({});

  protected readonly accept = PICTURE_TYPES.join(',');
  protected readonly roleName = roleName;
  /** The role has a field in a scene: the picture is placed for the person; otherwise it only goes to the sources. */
  protected readonly placed = (role: string): boolean => !!fieldOf(role);
  /** Why the file chosen for a card was not taken. */
  protected readonly errors = signal<Readonly<Record<number, string>>>({});
  /** The card a file is being dragged over. */
  protected readonly over = signal<number | null>(null);

  private readonly urls = new Map<File, string>();

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      for (const url of this.urls.values()) URL.revokeObjectURL(url);
    });
  }

  /** The address the chosen picture is shown from. */
  protected preview(file: File): string {
    let url = this.urls.get(file);
    if (!url) {
      url = URL.createObjectURL(file);
      this.urls.set(file, url);
    }
    return url;
  }

  protected hover(e: DragEvent, index: number, on: boolean): void {
    if (!Array.from(e.dataTransfer?.types ?? []).includes('Files')) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer && on) e.dataTransfer.dropEffect = 'copy';
    this.over.set(on ? index : null);
  }

  protected dropped(e: DragEvent, index: number): void {
    this.hover(e, index, false);
    e.preventDefault();
    e.stopPropagation();
    const file = e.dataTransfer?.files?.[0];
    if (file) this.give(index, file);
  }

  protected chosen(picker: HTMLInputElement, index: number): void {
    const file = picker.files?.[0];
    picker.value = '';
    if (file) this.give(index, file);
  }

  protected give(index: number, file: File): void {
    let why = '';
    if (!PICTURE_TYPES.includes(file.type)) why = $localize`:@@recipe.inputs.type:Give a PNG, JPEG or WebP picture.`;
    else if (file.size > PICTURE_MAX_BYTES) why = $localize`:@@recipe.inputs.size:The picture is larger than 10 MB.`;
    this.errors.update((m) => ({ ...m, [index]: why }));
    if (!why) this.pictures.update((p) => ({ ...p, [index]: file }));
  }

  protected takeAway(index: number): void {
    const file = this.pictures()[index];
    const url = file && this.urls.get(file);
    if (file && url) {
      URL.revokeObjectURL(url);
      this.urls.delete(file);
    }
    this.pictures.update((p) => Object.fromEntries(Object.entries(p).filter(([k]) => Number(k) !== index)));
  }
}
