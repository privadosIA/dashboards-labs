import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { LabWindowClose, LabWindowRef, setWindowTitle } from '@lab/window-ui';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';

import { VOCAL_LANGUAGES } from '../music-options';
import { OWN_VIDEO_SCRIM_MAX, VERSE_STYLES, type OwnVideoVerseStyle } from './own-video';
import { OwnVideoStore } from './own-video.store';

/**
 * "Lyrics over your video": the person chooses a video they already have, gives it a title and, if they want, the lyrics, and says that the video, its music and its lyrics are theirs.
 * The server keeps the video's sound as the song and makes a piece with the video as a locked item; the dialog closes with the id of that piece, which the page opens in the editor,
 * where the words are heard. The request is quick: it does not wait for the words.
 */
@Component({
  selector: 'app-own-video-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LabWindowClose, MatButtonModule, MatCheckboxModule, MatExpansionModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressSpinnerModule, MatSelectModule],
  providers: [OwnVideoStore],
  templateUrl: './own-video-dialog.component.html',
  styleUrl: './own-video-dialog.component.scss',
})
export class OwnVideoDialogComponent {
  protected readonly windowTitle = setWindowTitle($localize`:@@ownVideo.title:Lyrics over your video`);
  private readonly ref = inject<LabWindowRef<string>>(LabWindowRef);
  protected readonly video = inject(OwnVideoStore);

  protected readonly languages = VOCAL_LANGUAGES;
  protected readonly styles = VERSE_STYLES;
  protected readonly scrimMax = OWN_VIDEO_SCRIM_MAX;

  constructor() {
    void this.video.loadPresets();
  }

  protected async choose(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    input.value = '';
    if (file) await this.video.pick(file);
  }

  protected setScrim(raw: string): void {
    this.video.scrim.set(raw.trim() === '' ? Number.NaN : Number(raw));
  }

  protected styleLabel(style: OwnVideoVerseStyle): string {
    switch (style) {
      case 'karaoke':
        return $localize`:@@ownVideo.styleKaraoke:Karaoke: each word lights up as it is sung`;
      case 'highlight':
        return $localize`:@@ownVideo.styleHighlight:Highlight: the line being sung stands out`;
      default:
        return $localize`:@@ownVideo.stylePlain:Plain: the lines, with no marking`;
    }
  }

  /** Makes it and closes with the piece's id for the page to open; a refusal stays in the dialog. */
  protected async add(): Promise<void> {
    const pieceId = await this.video.add();
    if (pieceId) this.ref.close(pieceId);
  }
}
