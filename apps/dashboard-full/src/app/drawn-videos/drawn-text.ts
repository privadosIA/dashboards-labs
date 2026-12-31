import { Lang } from '../core/language';
import { DrawnPiece, FilmStep, Look } from './drawn-videos.types';
import { isVertical } from './format';

/** What the section says about a piece, shared by the list and the page of a video. */

export type VideoState = 'draft' | 'running' | 'done' | 'failed' | 'cancelled';

export const ACTIVE_STEPS: readonly FilmStep[] = ['listening', 'planning', 'drawing'];

export const isActive = (piece: DrawnPiece): boolean => (piece.film ? ACTIVE_STEPS.includes(piece.film.step) : piece.state === 'queued' || piece.state === 'running');

/** The film says more than the piece; a piece drawn without it (through the API) is read by its own state. */
export function videoState(piece: DrawnPiece): VideoState {
  if (isActive(piece)) return 'running';
  if (piece.film?.step === 'failed' || piece.state === 'failed') return 'failed';
  if (piece.film?.step === 'cancelled') return 'cancelled';
  return piece.film?.step === 'done' || piece.state === 'done' ? 'done' : 'draft';
}

export function stateLabel(state: VideoState): string {
  switch (state) {
    case 'running':
      return $localize`:@@drawn.state.running:Being made`;
    case 'done':
      return $localize`:@@drawn.state.done:Ready`;
    case 'failed':
      return $localize`:@@drawn.state.failed:Failed`;
    case 'cancelled':
      return $localize`:@@drawn.state.cancelled:Stopped`;
    default:
      return $localize`:@@drawn.state.draft:Not started`;
  }
}

export const lookText = (text: Look['title'], lang: Lang): string => text[lang];

/** Seconds of video as `m:ss`. */
export function clockOf(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * The part of a whole song a piece plays, in seconds of that song; `null` for a whole video. `excerpt` says it in an excerpt and in whatever is
 * made again from one; a piece from before it was said only tells where it was cut.
 */
export function partOf(piece: DrawnPiece): { from: number; to: number } | null {
  if (piece.excerpt) return piece.excerpt;
  const { from, to } = piece.version_of ?? {};
  return from !== undefined && to !== undefined ? { from, to } : null;
}

/** The name a video is downloaded with: its title, "vertical" when it is one and, for an excerpt, where it starts and ends. */
export function fileName(piece: DrawnPiece): string {
  const part = partOf(piece);
  const at = (seconds: number) => clockOf(seconds).replace(':', 'm') + 's';
  const parts = [(piece.title || piece.id).replace(/[\\/:*?"<>|]+/g, ' ').trim() || piece.id, isVertical(piece) ? 'vertical' : '', part ? `${at(part.from)}-${at(part.to)}` : ''];
  return `${parts.filter(Boolean).join(' ')}.mp4`;
}

/** How long an excerpt lasts, as `m:ss`; empty for a whole video. */
export function excerptLength(piece: DrawnPiece): string {
  const part = partOf(piece);
  return part ? clockOf(part.to - part.from) : '';
}

/** A wait in whole minutes, never "0 min". */
export const minutesOf = (seconds: number): number => Math.max(1, Math.round(seconds / 60));
