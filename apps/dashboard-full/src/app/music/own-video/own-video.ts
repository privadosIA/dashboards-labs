import type { OwnVideoRequest } from '../../core/api.models';
import { APP_CLIENT } from '../../core/app-client';

/** What the server takes as the video of a lyric video. */
export const OWN_VIDEO_FILE = /\.(mp4|mov|webm|mkv)$/i;
/** The veil the server lays over the video when none is asked for (the contract's default). */
export const OWN_VIDEO_SCRIM = 0.15;
/** The most veil the server takes. */
export const OWN_VIDEO_SCRIM_MAX = 0.8;
export const VERSE_STYLES = ['karaoke', 'highlight', 'plain'] as const;
export type OwnVideoVerseStyle = (typeof VERSE_STYLES)[number];

/** The title a file name suggests: its name without the extension, with spaces where the separators are. */
export function videoTitleOf(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Whether a veil is one the server takes (a number from 0 to 0.8). */
export const scrimValid = (value: number): boolean => Number.isFinite(value) && value >= 0 && value <= OWN_VIDEO_SCRIM_MAX;

/** What the person set, as the dialog's store holds it. */
export interface OwnVideoChoices {
  readonly clip: string;
  readonly title: string;
  readonly lyrics: string;
  readonly instrumental: boolean;
  readonly language: string;
  readonly verseStyle: OwnVideoVerseStyle;
  readonly preset: string;
  readonly scrim: number;
}

/**
 * The body of the request. It carries only what was set: `transcribe: false` always (the words are heard afterwards, in the editor, so the request does not stay open), the verse style always,
 * and the lyrics, the language, the style and the veil only when the person gave them or changed them from the defaults. `rights_confirmed: true` is written here, and the caller
 * calls this only after the person's tick.
 */
export function ownVideoRequest(c: OwnVideoChoices): OwnVideoRequest {
  const lyrics = c.lyrics.trim();
  return {
    clip: c.clip,
    title: c.title.trim(),
    verse_style: c.verseStyle,
    transcribe: false,
    ...(!c.instrumental && lyrics ? { lyrics: c.lyrics } : {}),
    ...(c.instrumental ? { instrumental: true } : {}),
    ...(c.language ? { vocal_language: c.language } : {}),
    ...(c.preset ? { preset: c.preset } : {}),
    ...(c.scrim !== OWN_VIDEO_SCRIM ? { scrim: c.scrim } : {}),
    rights_confirmed: true,
    client: APP_CLIENT,
  };
}
