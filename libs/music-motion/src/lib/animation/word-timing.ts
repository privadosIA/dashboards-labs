import { AnimationFailure, type Rhythm, type Separate, type Shot, type ShotReading, type SongMap, type SongMapWord, type WordMove } from '@lab/animation-core';

// The rules the in-memory adapter simulates the server's word timing and reference breakdown with. Pure and deterministic: the same
// map and the same moves always give the same answer, as the same sheet always gives the same text.

/** The shortest a word can last: the server refuses a move that would make it shorter. */
export const MIN_WORD = 0.05;
/** How near a beat a heard word has to start to be moved onto it. */
const BEAT_SNAP = 0.06;

const round1 = (n: number): number => Math.round(n * 10) / 10;
const round2 = (n: number): number => Math.round(n * 100) / 100;
const round3 = (n: number): number => Math.round(n * 1000) / 1000;

/** A small stable number from a text (FNV-1a), so a word always gets the same confidence. */
export function hashOf(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * The map after the words are heard. Two of every three words are heard, with a confidence from their text; the third is not and
 * keeps its time. With the voice separated (`auto` and `true` do it here: the separator is always installed in memory) the source is
 * `heard-voice`, every other heard word is on an attack and `attacks` counts the heard words; with the mix (`false`) the source is
 * `heard` and a heard word that starts within 60 ms of a beat is moved onto it.
 */
export function heardMap(map: SongMap, separate: Separate = 'auto'): SongMap {
  const voice = separate !== false;
  let heardCount = 0;
  const words = map.words.map((w, i): SongMapWord => {
    if (i % 3 === 2) return { ...withoutSnap(w), heard: false, confidence: 0 };
    heardCount++;
    const confidence = round2(0.6 + (hashOf(w.text) % 36) / 100);
    const heard = { ...withoutSnap(w), heard: true, confidence };
    if (voice) return heardCount % 2 === 1 ? { ...heard, snapped: 'attack' } : heard;
    const beat = map.beats.find((b) => Math.abs(b - w.start) <= BEAT_SNAP);
    const before = i > 0 ? map.words[i - 1].start : -1;
    return beat !== undefined && beat > before && w.end - beat >= MIN_WORD ? { ...heard, start: beat, snapped: 'beat' } : heard;
  });
  return { ...map, words, wordsEstimated: false, wordsSource: voice ? 'heard-voice' : 'heard', attacks: voice ? heardCount : 0 };
}

function withoutSnap(w: SongMapWord): SongMapWord {
  const { snapped: _snapped, ...rest } = w;
  return rest;
}

/** The map as it is before anything is heard: the words are spread, none is heard. */
export function estimatedMap(map: SongMap): SongMap {
  return { ...map, words: map.words.map((w) => ({ ...withoutSnap(w), heard: false, confidence: 0 })), wordsSource: 'estimated', attacks: 0 };
}

const refuse = (reason: string): never => {
  throw new AnimationFailure('refused', reason);
};

/**
 * The map with the words moved as the server moves them, or a `refused` failure with the server's words. A word is moved, never
 * reordered; the moved words say they were not heard; the map says its words are edited; the sections start again where their first word
 * is sung. The map given is not changed.
 */
export function movedMap(map: SongMap, moves: readonly WordMove[]): SongMap {
  if (!moves.length) refuse('words must name at least one word to move');
  const words = map.words.map((w) => ({ ...w }));
  const seen = new Set<number>();
  for (const mv of moves) {
    if (!Number.isInteger(mv.index) || mv.index < 0 || mv.index >= words.length) refuse(`word ${mv.index} does not exist: the map has ${words.length} words (indexes 0 to ${words.length - 1})`);
    if (seen.has(mv.index)) refuse(`word ${mv.index} is named twice`);
    seen.add(mv.index);
    const w = words[mv.index];
    const end = mv.end ?? mv.start + (w.end - w.start);
    if (!Number.isFinite(mv.start) || !Number.isFinite(end)) refuse(`word ${mv.index}: the times must be numbers`);
    if (mv.start < 0 || end > map.duration + 1e-9) refuse(`word ${mv.index}: ${mv.start.toFixed(3)} to ${end.toFixed(3)} is outside the song (0 to ${map.duration.toFixed(3)})`);
    if (end < mv.start + MIN_WORD - 1e-9) refuse(`word ${mv.index}: it must last at least ${MIN_WORD.toFixed(2)} s (it would last ${(end - mv.start).toFixed(3)} s)`);
    words[mv.index] = { ...w, start: round3(mv.start), end: round3(end), heard: false, confidence: 0 };
  }
  for (const i of seen) {
    if (i > 0 && words[i].start < words[i - 1].start) refuse(`word ${i} would start at ${words[i].start.toFixed(3)} s, before the word that precedes it (${words[i - 1].start.toFixed(3)} s): words are moved, never reordered`);
    if (i + 1 < words.length && words[i].start > words[i + 1].start) refuse(`word ${i} would start at ${words[i].start.toFixed(3)} s, after the word that follows it (${words[i + 1].start.toFixed(3)} s): words are moved, never reordered`);
  }
  return { ...map, words, wordsEstimated: false, wordsSource: 'edited', sections: sectionsFromWords(map, words) };
}

/** The sections start again where their first word is sung (the first keeps the start of the song) and each ends where the next begins. */
function sectionsFromWords(map: SongMap, words: readonly SongMapWord[]): SongMap['sections'] {
  const starts = map.sections.map((sec, k) => {
    if (k === 0) return sec.start;
    const first = map.words.findIndex((w) => w.start >= sec.start - 1e-6 && w.start < sec.end - 1e-6);
    return first < 0 ? sec.start : Math.min(words[first].start, sec.end);
  });
  return map.sections.map((sec, k) => ({ ...sec, start: starts[k], end: k === map.sections.length - 1 ? map.duration : Math.max(starts[k], starts[k + 1]) }));
}

// ------------------------------------------------------------------ the shots of a reference and its sheet

const READINGS: readonly ShotReading[] = [
  { subject: 'typography', text: 'block', textSize: 'huge', entrance: 'word', camera: 'static' },
  { subject: 'figure', text: 'none', textSize: 'unknown', entrance: 'cut', camera: 'zoom' },
  { subject: 'abstract', text: 'line', textSize: 'medium', entrance: 'fade', camera: 'pan' },
  { subject: 'typography', text: 'word', textSize: 'huge', entrance: 'letter', camera: 'static' },
];

/** The shots of a video of the given length: one every 2.5 s, a motion from a hash (every ninth is still), every fourth cut on the beat, a reading for the even ones when `read`. */
export function shotsOf(duration: number, colours: readonly string[], read: boolean): Shot[] {
  const count = Math.max(1, Math.floor(duration / 2.5));
  return Array.from({ length: count }, (_, i) => ({
    index: i,
    start: i * 2.5,
    end: i === count - 1 ? duration : (i + 1) * 2.5,
    motion: i % 9 === 0 ? 0.01 : round2(0.1 + (hashOf(`shot-${i}`) % 70) / 100),
    colour: colours[i % colours.length],
    ...(i > 0 ? { beatCut: i % 4 === 0 } : {}),
    ...(read && i % 2 === 0 ? { read: READINGS[(i / 2) % READINGS.length] } : {}),
  }));
}

const median = (xs: readonly number[]): number => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};

const textLed = (r: ShotReading): boolean => r.subject === 'typography' || (r.text !== 'none' && r.text !== 'unknown' && r.textSize === 'huge');

/** The sheet of a list of shots, with the server's formulas: cuts per minute by thirds, the burst, the hold, the medians, the shares and, with readings, the text-led share and the counts. */
export function rhythmOf(shots: readonly Shot[], duration: number): Rhythm {
  const third = duration / 3;
  const thirdOf = (t: number): number => Math.min(2, Math.floor(t / third));
  const cuts = shots.slice(1).map((s) => s.start);
  const perMinute: [number, number, number] = [0, 0, 0];
  for (const c of cuts) perMinute[thirdOf(c)]++;
  const lengths = shots.map((s) => s.end - s.start);
  const byThird: number[][] = [[], [], []];
  shots.forEach((s, i) => byThird[thirdOf(s.start)].push(lengths[i]));
  let burst: Rhythm['burst'];
  if (cuts.length >= 2) {
    let best = 0;
    let at = 0;
    cuts.forEach((c, i) => {
      const n = cuts.slice(i).filter((d) => d < c + 10).length;
      if (n > best) {
        best = n;
        at = i;
      }
    });
    burst = { start: round1(cuts[at]), end: round1(Math.min(cuts[at] + 10, duration)), cuts: best };
  }
  let hold: Shot | undefined;
  for (const s of shots) if (s.start >= third && (!hold || s.end - s.start > hold.end - hold.start)) hold = s;
  const known = shots.slice(1).filter((s) => s.beatCut !== undefined);
  const read = shots.map((s) => s.read).filter((r): r is ShotReading => !!r && r.subject !== 'unknown');
  const entrances: Record<string, number> = {};
  const subjects: Record<string, number> = {};
  for (const r of read) {
    subjects[r.subject] = (subjects[r.subject] ?? 0) + 1;
    if (r.text !== 'none' && r.entrance !== 'unknown') entrances[r.entrance] = (entrances[r.entrance] ?? 0) + 1;
  }
  return {
    cutsPerMinute: perMinute.map((n) => round1(n / (third / 60))) as unknown as Rhythm['cutsPerMinute'],
    ...(cuts.length ? { firstCut: round1(cuts[0]) } : {}),
    ...(burst ? { burst } : {}),
    ...(hold ? { hold: { start: round1(hold.start), end: round1(hold.end) } } : {}),
    longestShot: round1(Math.max(...lengths)),
    medianShot: round1(median(lengths)),
    medianShotByThird: byThird.map((l) => round1(median(l))) as unknown as Rhythm['medianShotByThird'],
    ...(known.length ? { beatCutShare: round2(known.filter((s) => s.beatCut).length / known.length) } : {}),
    staticShare: round2(shots.filter((s) => s.motion < 0.02).length / shots.length),
    ...(read.length
      ? {
          textLedShare: round2(read.filter(textLed).length / read.length),
          ...(Object.keys(entrances).length ? { entrances } : {}),
          subjects,
        }
      : {}),
  };
}

const MAX_RHYTHM_TEXT = 600;
const trim = (v: number): string => v.toFixed(1).replace(/\.0$/, '');
const percent = (v: number): number => Math.round(v * 100);
const clock = (t: number): string => {
  const s = Math.round(t);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const ranked = (m: Readonly<Record<string, number>>): string[] => Object.keys(m).sort((a, b) => m[b] - m[a] || (a < b ? -1 : 1));

/** The sheet as one short paragraph in English: the same template as the server's (`motionref.RhythmText`), the same text for the same sheet, leaving out what is not known. */
export function rhythmTextOf(r: Rhythm): string {
  const parts = [`Cuts: ${r.cutsPerMinute.map(trim).join(', ')}/min by thirds`];
  if (r.firstCut !== undefined) parts.push(`first cut at ${trim(r.firstCut)} s`);
  if (r.burst) parts.push(`burst at ${clock(r.burst.start)}–${clock(r.burst.end)} (${r.burst.cuts} cuts)`);
  if (r.hold) parts.push(`longest hold ${trim(r.hold.end - r.hold.start)} s at ${clock(r.hold.start)}`);
  parts.push(`median shot ${trim(r.medianShot)} s`);
  if (r.beatCutShare !== undefined) parts.push(`${percent(r.beatCutShare)} % of cuts on the beat`);
  parts.push(`${percent(r.staticShare)} % of shots static`);
  if (r.textLedShare !== undefined) {
    let s = `${percent(r.textLedShare)} % of shots are text filling the frame`;
    const entering = ranked(r.entrances ?? {}).slice(0, 3);
    if (entering.length) s += `, entering by ${entering.map((k) => `${k} (${r.entrances![k]})`).join(' or ')}`;
    parts.push(s);
  }
  if (r.subjects) parts.push(`subjects: ${ranked(r.subjects).slice(0, 4).map((k) => `${k} ${r.subjects![k]}`).join(', ')}`);
  const text = `${parts.join('; ')}.`;
  return [...text].length > MAX_RHYTHM_TEXT ? `${[...text].slice(0, MAX_RHYTHM_TEXT - 1).join('')}…` : text;
}
