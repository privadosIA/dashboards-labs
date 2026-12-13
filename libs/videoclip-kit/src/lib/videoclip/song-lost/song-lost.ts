import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ConfirmService } from '@lab/confirm-ui';

import { LanguageService } from '../../core/language';
import { textsFor } from '../../core/texts';
import { VideoclipStore } from '../videoclip.store';

/**
 * What the page offers under a refusal that says the piece lost its song (the file is gone): the server's sentence stays as it came, and the person chooses between deleting that piece (after asking) and
 * making a new one from the song, which the next hearing of the words uses. A plain `409` of a busy project is not this and shows neither button.
 */
@Component({
  selector: 'lab-song-lost',
  templateUrl: './song-lost.html',
  styleUrl: './song-lost.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SongLost {
  protected readonly store = inject(VideoclipStore);
  private readonly confirm = inject(ConfirmService);
  private readonly lang = inject(LanguageService).lang;
  protected readonly t = textsFor(this.lang).songLost;
  private readonly clips = textsFor(this.lang).videoclips;

  protected async delete(): Promise<void> {
    const id = this.store.lostPiece();
    if (!id) return;
    const { confirmed } = await this.confirm.ask({ thing: id, noun: this.lang === 'es' ? 'pieza' : 'piece', lost: [this.clips.lostVideo, this.clips.lostRun] });
    if (confirmed) this.store.deleteLostPiece();
  }

  protected make(): void {
    this.store.makeNewPiece();
  }
}
