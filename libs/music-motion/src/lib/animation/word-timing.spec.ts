import { describe, expect, it } from 'vitest';

import { AnimationFailure, type Rhythm, type SongMap } from '@lab/animation-core';
import { SONGS, songMapOf } from './fixtures';
import { MIN_WORD, estimatedMap, heardMap, movedMap, rhythmOf, rhythmTextOf, shotsOf } from './word-timing';

const map = (): SongMap => estimatedMap(songMapOf(SONGS[0]));
const refused = (fn: () => unknown): string => {
  try {
    fn();
  } catch (e) {
    expect(e).toBeInstanceOf(AnimationFailure);
    expect((e as AnimationFailure).kind).toBe('refused');
    return (e as AnimationFailure).reason;
  }
  throw new Error('it was not refused');
};

describe('hearing the words in memory', () => {
  it('starts with the words estimated: none heard, a source of estimated and no attacks', () => {
    const m = map();
    expect(m.wordsSource).toBe('estimated');
    expect(m.attacks).toBe(0);
    expect(m.words.every((w) => w.heard === false && w.confidence === 0 && w.snapped === undefined)).toBe(true);
  });

  it('hears two of every three words with a confidence from the text and not the third, on the voice by default', () => {
    const heard = heardMap(map());
    expect(heard).toMatchObject({ wordsSource: 'heard-voice', wordsEstimated: false });
    heard.words.forEach((w, i) => {
      if (i % 3 === 2) expect(w).toMatchObject({ heard: false, confidence: 0 });
      else {
        expect(w.heard).toBe(true);
        expect(w.confidence).toBeGreaterThanOrEqual(0.6);
        expect(w.confidence).toBeLessThan(0.96);
      }
    });
    const count = heard.words.filter((w) => w.heard).length;
    expect(heard.attacks).toBe(count);
    expect(heard.attacks).toBeGreaterThan(0);
    expect(heard.words.filter((w) => w.snapped === 'attack').length).toBe(Math.ceil(count / 2));
  });

  it('is deterministic: the same map heard twice gives the same map', () => {
    expect(heardMap(map(), true)).toEqual(heardMap(map(), true));
    expect(heardMap(map(), false)).toEqual(heardMap(map(), false));
  });

  it('hears the mix when the voice is not separated: source heard, no attacks, only beats move words', () => {
    const heard = heardMap(map(), false);
    expect(heard).toMatchObject({ wordsSource: 'heard', attacks: 0 });
    expect(heard.words.some((w) => w.snapped === 'attack')).toBe(false);
    for (const w of heard.words.filter((x) => x.snapped === 'beat')) expect(heard.beats).toContain(w.start);
  });

  it('keeps the words in order', () => {
    for (const separate of ['auto', true, false] as const) {
      const words = heardMap(map(), separate).words;
      words.forEach((w, i) => i > 0 && expect(w.start).toBeGreaterThanOrEqual(words[i - 1].start));
    }
  });
});

describe('moving words in memory', () => {
  it('moves a word keeping its length, marks the map edited and the word not heard, and changes nothing else', () => {
    const m = heardMap(map());
    const w = m.words[4];
    const to = (m.words[4].start + m.words[5].start) / 2;
    const moved = movedMap(m, [{ index: 4, start: to }]);
    expect(moved.wordsSource).toBe('edited');
    expect(moved.wordsEstimated).toBe(false);
    expect(moved.words[4]).toMatchObject({ start: Math.round(to * 1000) / 1000, heard: false, confidence: 0 });
    expect(moved.words[4].end - moved.words[4].start).toBeCloseTo(w.end - w.start, 2);
    expect(moved.words[3]).toEqual(m.words[3]);
    expect(moved.beats).toEqual(m.beats);
    expect(m.words[4]).toEqual(w);
  });

  it('gives the same map for the same move', () => {
    const m = map();
    const move = [{ index: 3, start: (m.words[3].start + m.words[4].start) / 2 }];
    expect(movedMap(m, move)).toEqual(movedMap(m, move));
  });

  it('starts a section again where its first word is sung', () => {
    const m = map();
    const sec = m.sections[1];
    const first = m.words.findIndex((w) => w.start >= sec.start);
    const to = Math.round((sec.start + 0.01) * 100) / 100;
    const moved = movedMap(m, [{ index: first, start: to }]);
    expect(moved.sections[1].start).toBe(to);
    expect(moved.sections[0].end).toBe(to);
    expect(moved.sections[0].start).toBe(0);
    expect(moved.sections.at(-1)!.end).toBe(m.duration);
  });

  it('refuses with the words of the server and leaves the map as it was', () => {
    const m = map();
    const n = m.words.length;
    expect(refused(() => movedMap(m, []))).toBe('words must name at least one word to move');
    expect(refused(() => movedMap(m, [{ index: n, start: 1 }]))).toBe(`word ${n} does not exist: the map has ${n} words (indexes 0 to ${n - 1})`);
    expect(refused(() => movedMap(m, [{ index: -1, start: 1 }]))).toMatch(/does not exist/);
    expect(refused(() => movedMap(m, [{ index: 2, start: 1 }, { index: 2, start: 2 }]))).toBe('word 2 is named twice');
    expect(refused(() => movedMap(m, [{ index: 2, start: -1 }]))).toMatch(/word 2: -1.000 to .* is outside the song/);
    expect(refused(() => movedMap(m, [{ index: 2, start: m.duration - 0.01, end: m.duration + 1 }]))).toMatch(/is outside the song/);
    expect(refused(() => movedMap(m, [{ index: 2, start: m.words[2].start, end: m.words[2].start + MIN_WORD / 2 }]))).toMatch(/^word 2: it must last at least 0\.05 s \(it would last 0\.025 s\)$/);
    expect(refused(() => movedMap(m, [{ index: 2, start: m.words[3].start + 0.5 }]))).toMatch(/^word 2 would start at .* s, after the word that follows it \(.* s\): words are moved, never reordered$/);
    expect(refused(() => movedMap(m, [{ index: 3, start: m.words[2].start - 0.5 }]))).toMatch(/^word 3 would start at .* s, before the word that precedes it/);
    expect(m).toEqual(map());
  });

  it('counts the moves of the same call: two words can pass their old neighbours together', () => {
    const m = map();
    const a = m.words[3];
    const b = m.words[4];
    const gap = b.start - a.start;
    expect(movedMap(m, [{ index: 3, start: a.start + gap * 0.6 }, { index: 4, start: b.start + gap }]).words[4].start).toBeGreaterThan(b.start);
  });
});

describe('the shots of a reference and its sheet in memory', () => {
  const colours = ['#e63946', '#f4a261', '#2a9d8f'];

  it('gives shots every 2.5 s that cover the video, with every fourth cut on the beat and a reading for the even ones', () => {
    const shots = shotsOf(90, colours, true);
    expect(shots).toHaveLength(36);
    expect([shots[0].start, shots.at(-1)!.end]).toEqual([0, 90]);
    shots.forEach((s, i) => i > 0 && expect(s.start).toBe(shots[i - 1].end));
    expect(shots[0].beatCut).toBeUndefined();
    expect(shots.slice(1).filter((s) => s.beatCut).map((s) => s.index)).toEqual([4, 8, 12, 16, 20, 24, 28, 32]);
    expect(shots.filter((s) => s.read).map((s) => s.index % 2)).toEqual(Array(18).fill(0));
    expect(shotsOf(90, colours, false).some((s) => s.read)).toBe(false);
    expect(shotsOf(90, colours, true)).toEqual(shots);
  });

  it('computes the sheet with the server formulas', () => {
    const shots = shotsOf(90, colours, true);
    const r = rhythmOf(shots, 90);
    // 35 cuts, at 2.5 s, 5 s … 87.5 s: 11, 12 and 12 in the thirds of 30 s, so 22, 24 and 24 a minute
    expect(r.cutsPerMinute).toEqual([22, 24, 24]);
    expect(r).toMatchObject({ firstCut: 2.5, medianShot: 2.5, longestShot: 2.5, medianShotByThird: [2.5, 2.5, 2.5], beatCutShare: 0.23 });
    expect(r.burst).toEqual({ start: 2.5, end: 12.5, cuts: 4 });
    expect(r.hold).toEqual({ start: 30, end: 32.5 });
    expect(r.staticShare).toBeCloseTo(4 / 36, 1);
    expect(r.textLedShare).toBeGreaterThan(0);
    expect(r.subjects).toBeDefined();
    expect(rhythmOf(shotsOf(90, colours, false), 90).textLedShare).toBeUndefined();
  });
});

describe('the paragraph of a sheet', () => {
  // The worked example of the server's docs (docs/MUSIC_MODE_MOTION.md): a 4 min 5 s video, 28 shots, no reading.
  const sheet: Rhythm = {
    cutsPerMinute: [8.1, 3.7, 8.1],
    firstCut: 32.5,
    burst: { start: 67, end: 77, cuts: 10 },
    hold: { start: 141, end: 196.3 },
    longestShot: 55.3,
    medianShot: 1.4,
    medianShotByThird: [0.5, 2.4, 1.9],
    beatCutShare: 0,
    staticShare: 0.14,
  };

  it('is the text the server writes for the same sheet', () => {
    expect(rhythmTextOf(sheet)).toBe('Cuts: 8.1, 3.7, 8.1/min by thirds; first cut at 32.5 s; burst at 1:07–1:17 (10 cuts); longest hold 55.3 s at 2:21; median shot 1.4 s; 0 % of cuts on the beat; 14 % of shots static.');
  });

  it('leaves out what is not known and adds what the reading says', () => {
    const { firstCut: _f, burst: _b, hold: _h, beatCutShare: _s, ...bare } = sheet;
    expect(rhythmTextOf(bare)).toBe('Cuts: 8.1, 3.7, 8.1/min by thirds; median shot 1.4 s; 14 % of shots static.');
    const read = { ...sheet, textLedShare: 0.62, entrances: { word: 31, letter: 12, fade: 3, cut: 1 }, subjects: { typography: 38, figure: 9, photo: 2, ui: 1, chart: 1 } };
    expect(rhythmTextOf(read)).toMatch(/; 62 % of shots are text filling the frame, entering by word \(31\) or letter \(12\) or fade \(3\); subjects: typography 38, figure 9, photo 2, chart 1\.$/);
  });

  it('is the same text for the same sheet and never longer than 600 characters', () => {
    expect(rhythmTextOf(sheet)).toBe(rhythmTextOf({ ...sheet }));
    const huge = { ...sheet, subjects: Object.fromEntries(Array.from({ length: 80 }, (_, i) => [`subject-with-a-long-name-${i}`, 80 - i])) };
    expect([...rhythmTextOf(huge)].length).toBeLessThanOrEqual(600);
  });
});
