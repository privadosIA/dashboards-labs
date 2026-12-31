import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, OnInit, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { AutoAnimateDirective } from '@lab/motion-ui';

import { PanelComponent } from '../../shared/panel/panel.component';
import { BytesPipe } from '../../shared/pipes/bytes.pipe';
import { DeleteOldBlockComponent } from './delete-old-block/delete-old-block.component';
import { FolderRowComponent } from './folder-row/folder-row.component';
import { FolderProblem } from '../../core/api.models';
import { noteText, problemText } from './folder-texts';
import { FoldersStore } from './folders.store';
import { RestartBlockComponent } from './restart-block/restart-block.component';

/**
 * Where the server keeps the models and the projects, and the way to move them: each folder with its space and where it comes from, **Change** (a dialog that checks the path, asks whether to copy what is
 * there or use what is in the new folder, and follows the copy), the restart that puts the new folder in use, and the removal of the old one as a separate act. It draws what the server says and decides
 * nothing: the rules, the reasons and the commands are the server's. A server without the routes hides the card.
 */
@Component({
  selector: 'app-folders-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { id: 'folders' },
  providers: [FoldersStore],
  imports: [PanelComponent, BytesPipe, FolderRowComponent, RestartBlockComponent, DeleteOldBlockComponent, AutoAnimateDirective, MatButtonModule, MatIconModule, MatProgressBarModule],
  templateUrl: './folders-card.component.html',
  styleUrl: './folders-card.component.scss',
})
export class FoldersCardComponent implements OnInit {
  protected readonly store = inject(FoldersStore);
  protected readonly noteText = noteText;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);

  protected choiceText(p: FolderProblem): string {
    return problemText(p);
  }

  ngOnInit(): void {
    void this.store.read().then(() => {
      // the address `/settings/data#folders` leads here: the card is drawn after the page has scrolled
      if (typeof location !== 'undefined' && location.hash === '#folders' && !this.store.absent()) this.host.nativeElement.scrollIntoView?.({ block: 'start' });
    });
    this.destroyRef.onDestroy(() => this.store.ngOnDestroy());
  }
}
