import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { AutoAnimateDirective } from '@lab/motion-ui';

import { activeLang } from '../../../core/language';
import { reasonText } from '../folder-texts';
import { FoldersStore } from '../folders.store';
import { CommandBoxComponent } from '../../../shared/command-box/command-box.component';

/**
 * The restart that puts a new folder in use, apart from the change: after the copy is checked the server has to restart, and until then it writes nothing in the projects. Here the person restarts now or
 * cancels the change (automatic), or is told what to do (manual, with the server's command); then the page waits, reconnects by itself and says the new folder is in use. The sentences about the
 * restart are the server's; the page only adds what to look at if the server does not come back.
 */
@Component({
  selector: 'app-restart-block',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommandBoxComponent, AutoAnimateDirective, MatButtonModule, MatIconModule, MatProgressBarModule],
  templateUrl: './restart-block.component.html',
  styleUrl: './restart-block.component.scss',
})
export class RestartBlockComponent {
  protected readonly store = inject(FoldersStore);

  /** The change that waits (or the one that was waiting while the server restarts). */
  protected readonly job = computed(() => this.store.restarting() ?? this.store.job());
  protected readonly visible = computed(() => this.store.waitingForRestart() || this.store.phase() !== 'idle');
  /** The server's own words, for a restart by hand. When the server restarts by itself the card says it (the server's «restarts by itself» before the button is pressed reads as if nothing had to be done). */
  protected readonly text = computed(() => {
    if (this.store.restart().how === 'automatic') return '';
    const t = this.store.restart().text;
    return (activeLang() === 'es' ? t?.es : t?.en) ?? t?.en ?? t?.es ?? '';
  });
  /** The reason the server gave for refusing the last try, if it did. */
  protected readonly refusal = computed(() => {
    const refused = this.store.refused();
    return refused ? reasonText(refused.refusal) : '';
  });
  protected readonly writesBlocked = computed(() => this.job()?.writes_blocked !== false);
  /** The new folder, as the server says it is now in use. */
  protected readonly newDir = computed(() => this.job()?.to ?? '');
}
