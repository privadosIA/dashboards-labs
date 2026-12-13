import { ChangeDetectionStrategy, Component, HostListener, effect, inject } from '@angular/core';
import { LAB_WINDOW_DATA, LabWindowRef, setWindowTitle } from '@lab/window-ui';

import { MusicStore } from '../music.store';
import { MixEditorComponent } from './mix-editor.component';

export interface MixDialogData {
  /** Index of the mix in the project's `mixes`. */
  index: number;
}

/**
 * The mixer in a window (`@lab/window-ui`): a mix grows with its clips, so it gets a large window instead of
 * the studio's column. It is the same editor, bound to the same store. It closes with the X, Esc or a click
 * outside (or by itself when its mix is removed).
 */
@Component({
  selector: 'app-mix-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MixEditorComponent],
  templateUrl: './mix-dialog.component.html',
  styleUrl: './mix-dialog.component.scss',
})
export class MixDialogComponent {
  protected readonly data = inject<MixDialogData>(LAB_WINDOW_DATA);
  private readonly ref = inject(LabWindowRef);
  private readonly store = inject(MusicStore);

  protected readonly windowTitle = setWindowTitle($localize`:@@mix.dialogTitle:Mixer`);

  /**
   * Ctrl/Cmd+Z undoes and Ctrl/Cmd+Shift+Z (or Ctrl+Y) redoes the project's
   * last edit, unless a text field has the focus: there the browser undoes typing.
   */
  @HostListener('keydown', ['$event'])
  protected onKey(e: KeyboardEvent): void {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    const key = e.key.toLowerCase();
    if (key === 'z' && !e.shiftKey) this.store.undo();
    else if ((key === 'z' && e.shiftKey) || key === 'y') this.store.redo();
    else return;
    e.preventDefault();
  }

  constructor() {
    effect(() => {
      if (!this.store.mixes()[this.data.index]) this.ref.close();
    });
  }
}
