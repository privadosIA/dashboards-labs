import { AnimationFailure, type AnimationPort, type PieceDetail, type Separate, type WordsSource } from '@lab/animation-core';
import { type Observable, map, switchMap, throwError } from 'rxjs';

import type { StepEvent } from '../execute';
import type { Plan } from '../model';

/** What the review of the song map shows. Plain data, so the flow keeps it as the step's result. */
export interface MapSummary {
  pieceId: string;
  title: string;
  seconds: number;
  bpm: number;
  sections: number;
  /** How many words the map has. */
  words: number;
  /** The word times were spread over the sections, not heard: Transcribe makes them real. */
  wordsEstimated: boolean;
  /** Why the words were not heard when they were asked for, if the server said. */
  notice?: string;
  /** Where the words' times come from, when the server says. */
  wordsSource?: WordsSource;
  /** How many words were heard and how many sit on an attack of the voice, when the map says. */
  heardWords?: number;
  snappedWords?: number;
}

export const summaryOf = (piece: PieceDetail): MapSummary => ({
  pieceId: piece.id,
  title: piece.title,
  seconds: piece.songMap.duration,
  bpm: piece.songMap.bpm,
  sections: piece.songMap.sections.length,
  words: piece.songMap.words.length,
  wordsEstimated: piece.songMap.wordsEstimated,
  ...(piece.notice ? { notice: piece.notice } : {}),
  ...(piece.songMap.wordsSource ? { wordsSource: piece.songMap.wordsSource } : {}),
  ...(piece.songMap.words.some((w) => w.heard !== undefined) ? { heardWords: piece.songMap.words.filter((w) => w.heard === true).length, snappedWords: piece.songMap.words.filter((w) => w.snapped === 'attack').length } : {}),
});

/**
 * The choices a piece is made with: the plan's, with the sentence as the prompt. `separate` is how the words are heard later, at Hear again, so it
 * does not go with the piece being made (the flow does not ask for the words then).
 */
export const choicesOf = (plan: Plan, prompt: string) => {
  const { separate: _later, ...choices } = plan.animation.choices;
  return { ...choices, prompt: choices.prompt || prompt };
};

/** Makes the piece (and its song map) from the song the library lists as `libraryKey`. A song the library does not list is a `missing` failure. */
export function makeMap(animation: AnimationPort, libraryKey: string, plan: Plan, prompt: string): Observable<StepEvent> {
  return animation.songs().pipe(
    switchMap((list) => {
      const song = list.find((s) => s.key === libraryKey);
      return song ? animation.create(song, choicesOf(plan, prompt)) : throwError(() => new AnimationFailure('missing', `the song ${libraryKey} is not in the library`));
    }),
    map((piece): StepEvent => ({ kind: 'done', result: { ...summaryOf(piece) }, refs: { pieceId: piece.id } })),
  );
}

/** Hears the words of the song again (the server listens to it) and returns the summary with real word times. */
export function transcribePiece(animation: AnimationPort, pieceId: string, separate?: Separate): Observable<MapSummary> {
  return (separate === undefined ? animation.transcribe(pieceId) : animation.transcribe(pieceId, { separate })).pipe(map(summaryOf));
}
