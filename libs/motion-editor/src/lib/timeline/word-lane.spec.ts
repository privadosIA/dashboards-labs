import type { SongMapWord } from '@lab/animation-core';

import { motionEditorTexts } from '../texts';
import { placeWord, wordClasses, wordLabel } from './word-lane';

const word = (extra: Partial<SongMapWord> = {}): SongMapWord => ({ text: 'go', start: 16.06, end: 16.62, line: 0, ...extra });
const WORDS: SongMapWord[] = [word({ start: 15.14, end: 15.7 }), word({ start: 16.06, end: 16.62 }), word({ start: 17, end: 17.4 }), word({ start: 118.5, end: 119.5 })];

describe('how a word is drawn', () => {
  it('tells a heard word, a guess, a snapped word and a doubtful one, and leaves an older word with no class', () => {
    expect(wordClasses(word({ heard: true, confidence: 0.87 }))).toEqual(['heard']);
    expect(wordClasses(word({ heard: false, confidence: 0 }))).toEqual(['guessed']);
    expect(wordClasses(word({ heard: true, confidence: 0.9, snapped: 'attack' }))).toEqual(['heard', 'snapped-attack']);
    expect(wordClasses(word({ heard: true, confidence: 0.9, snapped: 'beat' }))).toEqual(['heard', 'snapped-beat']);
    expect(wordClasses(word({ heard: true, confidence: 0.39 }))).toEqual(['heard', 'low']);
    expect(wordClasses(word({ heard: true, confidence: 0.4 }))).toEqual(['heard']);
    expect(wordClasses(word({ heard: false, confidence: 0 }))).not.toContain('low');
    expect(wordClasses(word())).toEqual([]);
  });

  it('says its times and what is known of how it was timed, in both languages', () => {
    const en = motionEditorTexts('en').timeline.word;
    const es = motionEditorTexts('es').timeline.word;
    expect(wordLabel(word({ heard: true, confidence: 0.87, snapped: 'attack' }), en)).toBe('16.06 → 16.62 s · heard 0.87 · on the attack of the voice');
    expect(wordLabel(word({ heard: true, confidence: 0.87, snapped: 'attack' }), es)).toBe('16.06 → 16.62 s · oída 0.87 · sobre el ataque de la voz');
    expect(wordLabel(word({ heard: false, confidence: 0 }), en)).toBe('16.06 → 16.62 s · not heard: its time is a guess');
    expect(wordLabel(word({ heard: true, confidence: 0.2, snapped: 'beat' }), en)).toBe('16.06 → 16.62 s · heard 0.20 · low confidence · on the beat');
    expect(wordLabel(word(), en)).toBe('16.06 → 16.62 s');
  });
});

describe('where a word may be put', () => {
  it('keeps the word 40 ms after the word before and before the word after, and its length', () => {
    expect(placeWord(WORDS, 1, 16.5, 120)).toEqual({ start: 16.5, end: 17.06 });
    expect(placeWord(WORDS, 1, 10, 120)).toEqual({ start: 15.18, end: 15.74 });
    expect(placeWord(WORDS, 1, 20, 120)).toEqual({ start: 16.96, end: 17.52 });
  });

  it('keeps the first word after 0 and the last inside the song', () => {
    expect(placeWord(WORDS, 0, -3, 120).start).toBe(0);
    expect(placeWord(WORDS, 3, 150, 120)).toEqual({ start: 119, end: 120 });
  });

  it('moves only the start when the end is held, and never makes the word shorter than the shortest', () => {
    expect(placeWord(WORDS, 1, 16.3, 120, true)).toEqual({ start: 16.3, end: 16.62 });
    expect(placeWord(WORDS, 1, 16.9, 120, true)).toEqual({ start: 16.57, end: 16.62 });
    expect(placeWord(WORDS, 1, 10, 120, true).start).toBe(15.18);
  });
});
