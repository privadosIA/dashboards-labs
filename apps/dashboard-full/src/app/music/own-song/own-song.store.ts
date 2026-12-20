import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { ApiErrorBody } from '../../core/api.models';
import { ApiService } from '../../core/api.service';
import { APP_CLIENT } from '../../core/app-client';
import { DetectedLanguage, detectedLanguage } from '../../shared/detected-language/detected-language';
import { VOCAL_LANGUAGES } from '../music-options';
import { MusicStore } from '../music.store';

/** What the server takes as the song: an MP3 or a WAV, or a video whose audio it takes. */
const TAKEN = /\.(mp3|wav|mp4|mov|mkv|webm|avi)$/i;
/** What people have and the server does not take: it says to convert them first. */
const CONVERT = /\.(flac|m4a|ogg|opus|aac|wma)$/i;

/** The title a file name suggests: its name without the extension, with spaces where the separators are. */
export function titleOf(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * Adding a song the person already has to a music project: the file goes up to the project's `sources/` as soon as it is chosen (so that its lyrics can be read), then
 * the title, the lyrics, the language and the person's word that the song is theirs; nothing is written to the project until `add()`.
 */
@Injectable()
export class OwnSongStore {
  private readonly api = inject(ApiService);
  private readonly music = inject(MusicStore);

  /** The name the file is stored under in `sources/`; empty until it went up. A refused add keeps it, so a retry does not upload it again. */
  readonly source = signal('');
  readonly uploading = signal(false);
  readonly title = signal('');
  readonly lyrics = signal('');
  readonly instrumental = signal(false);
  readonly language = signal('');
  /** What the last *Transcribe* detected (null when the person had chosen the language, or nothing was transcribed): the dialog says it and, when it is unclear, asks. */
  readonly detected = signal<DetectedLanguage | null>(null);
  /**
   * The detection to show now: a clear one while the language field still holds it, an unclear one while the field is empty. Once the person chooses (from the candidates or the list),
   * an unclear one goes away; a clear one goes away if they change it.
   */
  readonly detectedShown = computed(() => {
    const d = this.detected();
    if (!d) return null;
    return d.unclear ? (this.language() === '' ? d : null) : this.language() === d.language ? d : null;
  });
  /** The person's word that the song and its lyrics are theirs or that they may use them: never ticked beforehand, never kept between times. */
  readonly rights = signal(false);
  readonly transcribing = signal(false);
  readonly adding = signal(false);
  /** What went wrong choosing the file, reading the lyrics or adding the song, in the server's words when it gave them. */
  readonly error = signal<string | null>(null);

  readonly busy = computed(() => this.uploading() || this.transcribing() || this.adding());
  readonly canTranscribe = computed(() => !!this.source() && !this.instrumental() && !this.busy());
  readonly canAdd = computed(() => !!this.source() && this.title().trim().length > 0 && this.rights() && !this.busy());

  /** Checks the file by its name, uploads it and fills the title when the person has not written one. */
  async pick(file: File): Promise<void> {
    this.error.set(null);
    if (CONVERT.test(file.name)) {
      this.error.set($localize`:@@ownSong.convert:Only an MP3 or a WAV is taken (or a video, whose sound is used). Convert this file to one of them first.`);
      return;
    }
    if (!TAKEN.test(file.name)) {
      this.error.set($localize`:@@ownSong.notAudio:That is not an MP3, a WAV or a video.`);
      return;
    }
    this.uploading.set(true);
    try {
      const name = await this.music.uploadSource(file);
      if (!name) {
        this.error.set(this.music.sourceError() ?? $localize`:@@ownSong.uploadFailed:The file could not be uploaded.`);
        return;
      }
      this.source.set(name);
      this.detected.set(null);
      if (!this.title().trim()) this.title.set(titleOf(file.name));
    } finally {
      this.uploading.set(false);
    }
  }

  /** Reads the lyrics of the uploaded song into the box, for the person to read and correct; nothing is saved. */
  async transcribe(): Promise<void> {
    if (!this.canTranscribe()) return;
    this.error.set(null);
    this.transcribing.set(true);
    try {
      const heard = await firstValueFrom(this.api.transcribeSource(this.music.projectId(), this.source(), this.language() || undefined));
      if (!heard.text.trim()) {
        this.error.set($localize`:@@ownSong.noWords:No words were heard in the song: write the lyrics yourself or leave them empty.`);
        return;
      }
      this.lyrics.set(heard.text);
      // a language the person chose is kept and nothing is said about detection; a detected one fills the field only when it is clear
      const detected = this.language() ? null : detectedLanguage(heard, VOCAL_LANGUAGES);
      this.detected.set(detected);
      if (!this.language() && heard.language && !detected?.unclear) this.language.set(heard.language);
    } catch (err) {
      this.error.set(serverMessage(err) ?? $localize`:@@ownSong.transcribeFailed:The lyrics could not be read.`);
    } finally {
      this.transcribing.set(false);
    }
  }

  /**
   * Adds the song and follows the run that copies it. `rights_confirmed: true` is written here and only when the tick is on, so no other path can send it.
   * True when the run started; otherwise `error` says why and the uploaded file stays for a retry.
   */
  async add(): Promise<boolean> {
    if (!this.canAdd() || !this.rights()) return false;
    this.error.set(null);
    this.adding.set(true);
    try {
      const lyrics = this.lyrics().trim();
      const res = await firstValueFrom(
        this.api.addOwnSong(this.music.projectId(), {
          source: this.source(),
          title: this.title().trim(),
          ...(!this.instrumental() && lyrics ? { lyrics: this.lyrics() } : {}),
          ...(this.instrumental() ? { instrumental: true } : {}),
          ...(this.language() ? { vocal_language: this.language() } : {}),
          rights_confirmed: true,
          client: APP_CLIENT,
        }),
      );
      await this.music.followRun(res.run_id, res.track_id);
      return true;
    } catch (err) {
      this.error.set(this.refusal(err));
      return false;
    } finally {
      this.adding.set(false);
    }
  }

  /** The server's message; for a `409` it also says what the two causes are. */
  private refusal(err: unknown): string {
    const message = serverMessage(err);
    if (err instanceof HttpErrorResponse && err.status === 409) {
      const why = $localize`:@@ownSong.conflict:A run of this project is active, or the id of the track is already taken: wait for the run to end or choose another title.`;
      return message ? `${why} (${message})` : why;
    }
    return message ?? $localize`:@@ownSong.addFailed:The song could not be added.`;
  }
}

function serverMessage(err: unknown): string | null {
  return err instanceof HttpErrorResponse ? ((err.error as ApiErrorBody | undefined)?.error?.message ?? null) : null;
}
