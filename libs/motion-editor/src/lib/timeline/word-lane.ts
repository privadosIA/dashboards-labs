import type { SongMapWord } from '@lab/animation-core';

import type { MotionEditorTexts } from '../texts';

/** A heard word below this confidence is drawn as a doubtful one. */
export const LOW_CONFIDENCE = 0.4;

/** The least a word may start after the start of the word before it, and before the start of the one after it, in seconds: the server's order rule with some room. */
export const WORD_GAP = 0.04;

/** The least a word may last, in seconds (the server's own limit). */
export const MIN_WORD_SECONDS = 0.05;

/** What a key press moves a focused word, in seconds: Shift for coarse. */
export const WORD_KEY_STEP = 0.01;
export const WORD_KEY_STEP_COARSE = 0.1;

const round3 = (n: number): number => Math.round(n * 1000) / 1000;

/**
 * How the lane draws a word, by what the map knows of it: `heard` (its time is from a word that was heard), `guessed` (it was not: its time
 * is made up between its neighbours), `snapped-attack` and `snapped-beat` (its start was moved onto something) and `low` (heard, but the model
 * was not sure). A map from an older server says nothing of the word, so it has no class and looks as it always did.
 */
export function wordClasses(word: SongMapWord): string[] {
  const out: string[] = [];
  if (word.heard === true) out.push('heard');
  else if (word.heard === false) out.push('guessed');
  if (word.snapped) out.push(`snapped-${word.snapped}`);
  if (word.heard === true && word.confidence !== undefined && word.confidence < LOW_CONFIDENCE) out.push('low');
  return out;
}

/** The tooltip and the accessible label of a word: its times and what is known of how it was timed, in the editor's language. */
export function wordLabel(word: SongMapWord, texts: MotionEditorTexts['timeline']['word']): string {
  const parts = [texts.times(word.start.toFixed(2), word.end.toFixed(2))];
  if (word.heard === true) {
    parts.push(word.confidence !== undefined ? texts.heard(word.confidence.toFixed(2)) : texts.heard('').trim());
    if (wordClasses(word).includes('low')) parts.push(texts.lowConfidence);
  } else if (word.heard === false) parts.push(texts.notHeard);
  if (word.snapped === 'attack') parts.push(texts.onAttack);
  if (word.snapped === 'beat') parts.push(texts.onBeat);
  return parts.join(' · ');
}

/** A move of one word as the lane emits it. */
export interface WordPlace {
  readonly start: number;
  readonly end: number;
}

/**
 * Where a word may be put when the pointer wants it at `wanted`: its start stays 40 ms after the start of the word before and 40 ms before the
 * start of the one after, and inside the song. The end goes with the start (the word keeps its length) unless `keepEnd`, when only the start
 * moves and the word keeps at least the shortest length. Never reads or writes the map.
 */
export function placeWord(words: readonly SongMapWord[], index: number, wanted: number, duration: number, keepEnd = false): WordPlace {
  const word = words[index];
  const length = word.end - word.start;
  const lo = index > 0 ? words[index - 1].start + WORD_GAP : 0;
  const next = index + 1 < words.length ? words[index + 1].start - WORD_GAP : Infinity;
  const hi = keepEnd ? Math.min(next, word.end - MIN_WORD_SECONDS) : Math.min(next, duration - length);
  const start = round3(Math.min(Math.max(wanted, lo), Math.max(lo, hi)));
  return { start, end: keepEnd ? word.end : round3(start + length) };
}
