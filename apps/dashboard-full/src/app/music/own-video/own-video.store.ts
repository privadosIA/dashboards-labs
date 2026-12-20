import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { ApiErrorBody, MotionPresetOption } from '../../core/api.models';
import { ApiService } from '../../core/api.service';
import { MusicStore } from '../music.store';
import { OWN_VIDEO_FILE, OWN_VIDEO_SCRIM, ownVideoRequest, scrimValid, videoTitleOf, type OwnVideoVerseStyle } from './own-video';

/**
 * Making a lyric video out of a video the person already has: the file goes up to the project's `sources/` as a clip as soon as it is chosen, then the title, the lyrics, the
 * language, the style of the verse and, in the advanced fold, the style of the piece and the veil, and the person's word that the video, its music and its lyrics are theirs;
 * nothing is written to the project until `add()`. The request does not wait for the words: they are heard afterwards, in the editor.
 */
@Injectable()
export class OwnVideoStore {
  private readonly api = inject(ApiService);
  private readonly music = inject(MusicStore);

  /** The name the video is stored under in `sources/`; empty until it went up. A refused add keeps it, so a retry does not upload it again. */
  readonly clip = signal('');
  readonly uploading = signal(false);
  readonly title = signal('');
  readonly lyrics = signal('');
  readonly instrumental = signal(false);
  readonly language = signal('');
  readonly verseStyle = signal<OwnVideoVerseStyle>('karaoke');
  readonly preset = signal('');
  readonly scrim = signal(OWN_VIDEO_SCRIM);
  /** The person's word that the video, its music and its lyrics are theirs or that they may use them: never ticked beforehand, never kept between times. */
  readonly rights = signal(false);
  readonly adding = signal(false);
  /** The styles the server lists for a piece to start from; empty when it lists none or cannot be asked. */
  readonly presets = signal<readonly MotionPresetOption[]>([]);
  /** What went wrong choosing the file or making the lyric video, in the server's words when it gave them. */
  readonly error = signal<string | null>(null);

  readonly busy = computed(() => this.uploading() || this.adding());
  readonly scrimOk = computed(() => scrimValid(this.scrim()));
  readonly canAdd = computed(() => !!this.clip() && this.title().trim().length > 0 && this.scrimOk() && this.rights() && !this.busy());

  /** Reads the styles once; a server without them (or a failure) leaves the choice out. */
  async loadPresets(): Promise<void> {
    try {
      this.presets.set(await firstValueFrom(this.api.getMotionPresets()));
    } catch {
      this.presets.set([]);
    }
  }

  /** Checks the file by its name, uploads it as a clip and fills the title when the person has not written one. */
  async pick(file: File): Promise<void> {
    this.error.set(null);
    if (!OWN_VIDEO_FILE.test(file.name)) {
      this.error.set($localize`:@@ownVideo.notVideo:That is not a video the server takes: use an MP4, a MOV, a WebM or an MKV.`);
      return;
    }
    this.uploading.set(true);
    try {
      const name = await this.music.uploadKeptVideo(file);
      if (!name) {
        this.error.set(this.music.sourceError() ?? $localize`:@@ownVideo.uploadFailed:The video could not be uploaded.`);
        return;
      }
      this.clip.set(name);
      if (!this.title().trim()) this.title.set(videoTitleOf(file.name));
    } finally {
      this.uploading.set(false);
    }
  }

  /**
   * Makes the lyric video and follows the run that keeps the song. `rights_confirmed: true` is written by `ownVideoRequest` and this runs only with the tick on, so no other path sends it.
   * The id of the piece to open, or null: then `error` says why and the uploaded video stays for a retry.
   */
  async add(): Promise<string | null> {
    if (!this.canAdd() || !this.rights()) return null;
    this.error.set(null);
    this.adding.set(true);
    try {
      const res = await firstValueFrom(
        this.api.addOwnVideo(
          this.music.projectId(),
          ownVideoRequest({
            clip: this.clip(),
            title: this.title(),
            lyrics: this.lyrics(),
            instrumental: this.instrumental(),
            language: this.language(),
            verseStyle: this.verseStyle(),
            preset: this.preset(),
            scrim: this.scrim(),
          }),
        ),
      );
      await this.music.followRun(res.run_id, res.track_id);
      return res.piece_id;
    } catch (err) {
      this.error.set(this.refusal(err));
      return null;
    } finally {
      this.adding.set(false);
    }
  }

  /** The server's message; for a `409` it also says what the two causes are, for a `503` that the program that reads the sound is missing. */
  private refusal(err: unknown): string {
    const message = serverMessage(err);
    if (err instanceof HttpErrorResponse && err.status === 409) {
      const why = $localize`:@@ownVideo.conflict:A run of this project is active, or the id of the track is already taken: wait for the run to end or choose another title.`;
      return message ? `${why} (${message})` : why;
    }
    if (err instanceof HttpErrorResponse && err.status === 503) {
      const why = $localize`:@@ownVideo.unavailable:The server cannot take the sound of the video now (ffmpeg is missing or busy).`;
      return message ? `${why} (${message})` : why;
    }
    return message ?? $localize`:@@ownVideo.addFailed:The lyric video could not be made.`;
  }
}

function serverMessage(err: unknown): string | null {
  return err instanceof HttpErrorResponse ? ((err.error as ApiErrorBody | undefined)?.error?.message ?? null) : null;
}
