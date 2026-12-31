import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { LabWindowClose, LabWindowRef, setWindowTitle } from '@lab/window-ui';
import { ConfirmService } from '@lab/confirm-ui';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { EnvironmentStore } from '../../core/environment.store';
import { openConfirm } from '../../shared/confirm/open-confirm';
import { DetectedLanguageComponent } from '../../shared/detected-language/detected-language.component';
import { languagesWith } from '../music-options';
import { OwnSongStore } from './own-song.store';

/**
 * "Add a song of your own": the person chooses an MP3 or a WAV they already have, gives it a title and, if they want, its lyrics (typed, or read from the song and reviewed),
 * and says that the song and its lyrics are theirs. The server copies the file as it is: no engine, no model.
 */
@Component({
  selector: 'app-own-song-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LabWindowClose, MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressSpinnerModule, MatSelectModule, RouterLink, DetectedLanguageComponent],
  providers: [OwnSongStore],
  templateUrl: './own-song-dialog.component.html',
  styleUrl: './own-song-dialog.component.scss',
})
export class OwnSongDialogComponent {
  protected readonly windowTitle = setWindowTitle($localize`:@@ownSong.title:Add a song of your own`);
  private readonly ref = inject<LabWindowRef<boolean>>(LabWindowRef);
  private readonly confirm = inject(ConfirmService);
  private readonly env = inject(EnvironmentStore);
  protected readonly song = inject(OwnSongStore);

  protected readonly languagesWith = languagesWith;
  protected readonly whisperReady = this.env.whisperReady;
  protected readonly whisperMissing = this.env.whisperMissing;

  protected async choose(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    input.value = '';
    if (file) await this.song.pick(file);
  }

  /** Reading the lyrics replaces what is in the box, so the person is asked first when there is something. */
  protected async transcribe(): Promise<void> {
    if (this.song.lyrics().trim()) {
      const ok = await firstValueFrom(
        openConfirm(this.confirm, {
          title: $localize`:@@ownSong.replaceTitle:Replace the lyrics`,
          message: $localize`:@@ownSong.replaceMessage:Reading the lyrics from the song replaces what you wrote. You can correct what it hears before adding the song.`,
          confirmLabel: $localize`:@@ownSong.replaceAction:Replace`,
        }),
      );
      if (!ok) return;
    }
    await this.song.transcribe();
  }

  protected async add(): Promise<void> {
    if (await this.song.add()) this.ref.close(true);
  }
}
