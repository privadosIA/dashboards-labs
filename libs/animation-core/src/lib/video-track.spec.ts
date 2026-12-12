import { describe, expect, it } from 'vitest';

import type { Catalog, Part, Script, ScriptPiece, VideoItem } from './model';
import { MIN_ITEM_SECONDS, isLocked, lockedItem, addTrackItem, addTrackItemUnderPiece, freeId, gaps, hasVideoTrackFeature, hidingParts, itemFieldProblem, itemsOutsideSong, itemsTouching, moveTrackItem, partsOverVideo, trackOf, removeTrackItem, setTrackItemFields, trackPartProblem, trackPartProblems, trackProblems, trimTrackClip, trimTrackItem, clipSecondsFor } from './video-track';

const part = (name: string, overVideo: boolean | undefined): Part => ({ name, description: '', levels: ['simple'], costMs: 1, manual: false, params: [], ...(overVideo === undefined ? {} : { overVideo }) }) as Part;
const catalog = { parts: [part('flat-slabs', true), part('sunburst', false), part('blank', true), part('mystery', undefined)], features: ['video-track'] } as unknown as Catalog;
const piece = (extra: Partial<ScriptPiece> = {}): ScriptPiece => ({ id: 'p1', start: 0, end: 10, part: 'flat-slabs', ...extra });
const item = (id: string, start: number, end: number, extra: Partial<VideoItem> = {}): VideoItem => ({ id, clip: 'a.mp4', start, end, ...extra });
const script = (video?: VideoItem[], pieces: ScriptPiece[] = [piece(), piece({ id: 'p2', start: 10, end: 20 })], layers?: Script['layers']): Script => ({ version: 1, pieces, ...(video ? { video } : {}), ...(layers ? { layers } : {}) });
const SONG = 30;

describe('the feature and the parts over a video', () => {
  it('reads the feature from the catalog', () => {
    expect(hasVideoTrackFeature(catalog)).toBe(true);
    expect(hasVideoTrackFeature({ features: ['video-background'] })).toBe(false);
    expect(hasVideoTrackFeature(undefined)).toBe(false);
  });

  it('offers only the parts marked over_video: an unmarked one is not', () => {
    expect(partsOverVideo(catalog).map((p) => p.name)).toEqual(['flat-slabs', 'blank']);
  });

  it('asks the generation API for the length of the piece within what the option accepts', () => {
    expect(clipSecondsFor(6.743, 2, 10)).toBe(6.74);
    expect(clipSecondsFor(1, 2, 10)).toBe(2);
    expect(clipSecondsFor(40, 2, 10)).toBe(10);
  });
});

describe('what touches a piece', () => {
  it('lists the items that overlap a piece and not those that only touch its edge', () => {
    const s = script([item('v1', 8, 10), item('v2', 10, 12), item('v3', 25, 28)]);
    expect(itemsTouching(s, 0).map((i) => i.id)).toEqual(['v1']);
    expect(itemsTouching(s, 1).map((i) => i.id)).toEqual(['v2']);
    expect(itemsTouching(s, 5)).toEqual([]);
  });
});

describe('what hides a video', () => {
  it('names the piece and the part that is not over_video, as the server does', () => {
    const s = script([item('v1', 0, 10)], [piece({ part: 'sunburst' })]);
    expect(trackPartProblem(s, 0, catalog)).toBe('p1: the part "sunburst" (the main part) is not marked over_video: it can hide the video behind the piece');
    expect(hidingParts(s, 0, catalog)).toEqual(['sunburst']);
  });

  it('judges only a piece that an item touches', () => {
    const s = script([item('v1', 12, 18)], [piece({ part: 'sunburst' }), piece({ id: 'p2', start: 10, end: 20 })]);
    expect(trackPartProblem(s, 0, catalog)).toBe('');
    expect(trackPartProblems(s, catalog)).toBe('');
  });

  it('judges the extra parts and the layer items that show in the piece', () => {
    const extra = script([item('v1', 0, 10)], [piece({ with: [{ part: 'sunburst' }] })]);
    expect(trackPartProblem(extra, 0, catalog)).toContain('"sunburst" (an extra part)');
    const layered = script([item('v1', 0, 10)], [piece()], [{ id: 'l1', items: [{ part: 'sunburst', start: 2, end: 4 }] }]);
    expect(trackPartProblem(layered, 0, catalog)).toContain('"sunburst" (a layer item)');
    expect(hidingParts(layered, 0, catalog)).toEqual(['sunburst']);
  });

  it('does not judge a part the catalog does not know, and treats one that does not say as hiding', () => {
    expect(trackPartProblem(script([item('v1', 0, 10)], [piece({ part: 'unknown' })]), 0, catalog)).toBe('');
    expect(trackPartProblem(script([item('v1', 0, 10)], [piece({ part: 'mystery' })]), 0, catalog)).toContain('"mystery" (the main part)');
  });

  it('refuses a 3D piece', () => {
    const s = script([item('v1', 0, 10)], [{ id: 'p1', start: 0, end: 10, blender: { description: {} } }]);
    expect(trackPartProblem(s, 0, catalog)).toBe('p1: a 3D piece cannot have a video behind it');
  });
});

describe('ids and gaps', () => {
  it('makes a free id', () => {
    expect(freeId([])).toBe('v1');
    expect(freeId([item('v1', 0, 1), item('v2', 1, 2)])).toBe('v3');
    expect(freeId([item('v2', 0, 1)])).toBe('v1');
  });

  it('lists the empty stretches of the song', () => {
    expect(gaps([], SONG)).toEqual([{ start: 0, end: 30 }]);
    expect(gaps([item('v1', 0, 10), item('v2', 10, 12), item('v3', 20, 30)], SONG)).toEqual([{ start: 12, end: 20 }]);
    expect(gaps([item('v1', 5, 8)], SONG)).toEqual([{ start: 0, end: 5 }, { start: 8, end: 30 }]);
  });
});

describe('putting a clip in the track', () => {
  it('adds an item with the whole clip as its part and nothing else', () => {
    const r = addTrackItem(script(), 'a.mp4', 10, 20, SONG)!;
    expect(r.id).toBe('v1');
    expect(r.script.video).toEqual([{ id: 'v1', clip: 'a.mp4', start: 10, end: 20 }]);
  });

  it('keeps the track in order', () => {
    const r = addTrackItem(script([item('v1', 20, 25)]), 'b.mp4', 0, 5, SONG)!;
    expect(r.script.video!.map((i) => i.id)).toEqual(['v2', 'v1']);
  });

  it('takes the free part of the gap when the stretch asked for is partly taken', () => {
    const r = addTrackItem(script([item('v1', 0, 12)]), 'a.mp4', 10, 20, SONG)!;
    expect(r.script.video![1]).toMatchObject({ start: 12, end: 20 });
  });

  it('says there is no room', () => {
    expect(addTrackItem(script([item('v1', 0, 30)]), 'a.mp4', 10, 20, SONG)).toBeNull();
    expect(addTrackItem(script([item('v1', 0, 19.95)]), 'a.mp4', 10, 20, SONG)).toBeNull();
  });

  it('puts a clip under a piece', () => {
    const r = addTrackItemUnderPiece(script(), 1, 'a.mp4', SONG)!;
    expect(r.script.video).toEqual([{ id: 'v1', clip: 'a.mp4', start: 10, end: 20 }]);
    expect(addTrackItemUnderPiece(script(), 9, 'a.mp4', SONG)).toBeNull();
  });
});

describe('moving and trimming', () => {
  const s = script([item('v1', 2, 6), item('v2', 10, 14)]);

  it('moves an item keeping its length', () => {
    expect(moveTrackItem(s, 'v1', 2, SONG).video![0]).toMatchObject({ start: 4, end: 8 });
  });

  it('stops a move at the neighbour and at the ends of the song', () => {
    expect(moveTrackItem(s, 'v1', 20, SONG).video![0]).toMatchObject({ start: 6, end: 10 });
    expect(moveTrackItem(s, 'v1', -20, SONG).video![0]).toMatchObject({ start: 0, end: 4 });
    expect(moveTrackItem(s, 'v2', 50, SONG).video![1]).toMatchObject({ start: 26, end: 30 });
  });

  it('leaves the script as it is when nothing moves', () => {
    expect(moveTrackItem(s, 'v1', 0, SONG)).toBe(s);
    expect(moveTrackItem(s, 'nope', 3, SONG)).toBe(s);
    expect(moveTrackItem(script([item('v1', 0, 30)]), 'v1', 5, SONG).video![0]).toMatchObject({ start: 0, end: 30 });
  });

  it('drags an edge and stops it at the neighbour and at the shortest item', () => {
    expect(trimTrackItem(s, 'v1', 'end', 8, SONG).video![0].end).toBe(8);
    expect(trimTrackItem(s, 'v1', 'end', 12, SONG).video![0].end).toBe(10);
    expect(trimTrackItem(s, 'v2', 'start', 0, SONG).video![1].start).toBe(6);
    expect(trimTrackItem(s, 'v1', 'start', 99, SONG).video![0].start).toBeCloseTo(6 - MIN_ITEM_SECONDS);
    expect(trimTrackItem(s, 'v1', 'start', -4, SONG).video![0].start).toBe(0);
  });

  it('trims the part of the file inside the file and leaves the shortest part', () => {
    const t = trimTrackClip(s, 'v1', 'clip_start', 3, 8);
    expect(t.video![0]).toMatchObject({ clip_start: 3 });
    expect(trimTrackClip(t, 'v1', 'clip_end', 99, 8).video![0].clip_end).toBe(8);
    expect(trimTrackClip(t, 'v1', 'clip_end', 2, 8).video![0].clip_end).toBeCloseTo(3 + MIN_ITEM_SECONDS);
    expect(trimTrackClip(s, 'v1', 'clip_start', -1, 8).video![0].clip_start).toBe(0);
    expect(trimTrackClip(s, 'v1', 'clip_start', 1, 0)).toBe(s);
  });
});

describe('the fields of an item', () => {
  const s = script([item('v1', 0, 10)]);

  it('writes only the fields that were given', () => {
    expect(setTrackItemFields(s, 'v1', { clip_start: 2, clip_speed: 0.5 }).video![0]).toEqual({ id: 'v1', clip: 'a.mp4', start: 0, end: 10, clip_start: 2, clip_speed: 0.5 });
  });

  it('takes a field out with undefined and leaves the script alone when nothing changes', () => {
    const set = setTrackItemFields(s, 'v1', { scrim: 0.4 });
    expect(setTrackItemFields(set, 'v1', { scrim: undefined }).video![0]).toEqual(item('v1', 0, 10));
    expect(setTrackItemFields(set, 'v1', { scrim: 0.4 })).toBe(set);
    expect(setTrackItemFields(s, 'nope', { scrim: 0.4 })).toBe(s);
  });

  it('removes an item and leaves a script with no track without the key', () => {
    const two = script([item('v1', 0, 5), item('v2', 5, 10)]);
    expect(removeTrackItem(two, 'v1').video!.map((i) => i.id)).toEqual(['v2']);
    expect('video' in removeTrackItem(s, 'v1')).toBe(false);
    expect(removeTrackItem(s, 'nope')).toBe(s);
  });
});

describe('the checks before the server decides', () => {
  const clips = new Map([['a.mp4', 8]]);
  const texts = (s: Script, withClips = true): string[] => trackProblems(s, SONG, withClips ? clips : undefined).map((p) => p.text);

  it('has no problem for a good track and for none', () => {
    expect(texts(script([item('v1', 0, 10), item('v2', 10, 20, { clip_start: 1, clip_speed: 2, scrim: 0.5, transition_seconds: 1 })]))).toEqual([]);
    expect(texts(script())).toEqual([]);
  });

  it('names an item outside the song', () => {
    expect(texts(script([item('v1', 25, 31)]))).toEqual(['item "v1": it ends after the song does (30 s)']);
    expect(itemsOutsideSong(script([item('v1', 25, 31), item('v2', 0, 5)]), SONG)).toEqual(['v1']);
  });

  it('names a bad id, a repeated id and an overlap', () => {
    expect(texts(script([item('V 1', 0, 5)]))).toEqual(['item "V 1": the id may have only lower case letters, digits and dashes']);
    expect(texts(script([item('v1', 0, 5), item('v1', 6, 9)]))).toEqual(['item "v1": the id is repeated']);
    expect(texts(script([item('v1', 0, 8), item('v2', 6, 9)]))).toEqual(['item "v2": it overlaps "v1"']);
    expect(texts(script([item('v1', 6, 9), item('v2', 0, 4)]))).toEqual(['item "v2": the items are out of order']);
  });

  it('names a clip the piece does not keep, and skips that check without the clips', () => {
    expect(texts(script([item('v1', 0, 5, { clip: 'b.mp4' })]))).toEqual(['item "v1": the piece does not keep the clip "b.mp4"']);
    expect(texts(script([item('v1', 0, 5, { clip: 'b.mp4' })]), false)).toEqual([]);
  });

  it('names a field out of range', () => {
    expect(itemFieldProblem(item('v1', 0, 5, { clip_speed: 5 }))).toBe('clip_speed is not between 0.25 and 4');
    expect(itemFieldProblem(item('v1', 0, 5, { scrim: 0.9 }))).toBe('scrim is not between 0 and 0.8');
    expect(itemFieldProblem(item('v1', 0, 5, { clip_start: 3, clip_end: 2 }))).toBe('clip_end is not after clip_start');
    expect(itemFieldProblem(item('v1', 0, 5, { clip_start: 9 }), 8)).toBe('clip_start is past the end of the clip (8 s)');
    expect(itemFieldProblem(item('v1', 0, 5, { transition_seconds: -1 }))).toBe('transition_seconds is below 0');
    expect(itemFieldProblem(item('v1', 0, 5, { clip_start: 1, clip_end: 4, clip_speed: 1, scrim: 0.8 }), 8)).toBe('');
    expect(texts(script([item('v1', 0, 5, { clip_start: 9 })]))).toEqual(['item "v1": clip_start is past the end of the clip (8 s)']);
  });

  it('refuses more than 64 items', () => {
    const many = Array.from({ length: 65 }, (_, n) => item(`v${n + 1}`, n * 0.4, n * 0.4 + 0.4));
    expect(trackProblems(script(many), SONG).some((p) => p.item === '' && p.text.includes('more than 64'))).toBe(true);
  });
});

describe('the locked item of a lyric video made over the person\'s own video', () => {
  const own = item('own-video', 0, 20, { clip_start: 0, clip_speed: 1, scrim: 0.15, locked: true });
  const locked = (): Script => script([own]);

  it('knows which item is locked', () => {
    expect(isLocked(own)).toBe(true);
    expect(isLocked(item('v1', 0, 5))).toBe(false);
    expect(isLocked(undefined)).toBe(false);
    expect(lockedItem(locked())?.id).toBe('own-video');
    expect(lockedItem(script([item('v1', 0, 5)]))).toBeUndefined();
  });

  it('does not move, trim its start, trim its clip or remove it', () => {
    const s = locked();
    expect(moveTrackItem(s, 'own-video', 3, SONG)).toBe(s);
    expect(trimTrackItem(s, 'own-video', 'start', 4, SONG)).toBe(s);
    expect(trimTrackClip(s, 'own-video', 'clip_start', 2, 25)).toBe(s);
    expect(removeTrackItem(s, 'own-video')).toBe(s);
  });

  it('takes its end in but never out', () => {
    const s = locked();
    expect(trackOf(trimTrackItem(s, 'own-video', 'end', 12, SONG))[0].end).toBe(12);
    expect(trimTrackItem(s, 'own-video', 'end', 27, SONG)).toBe(s);
    expect(trackOf(trimTrackItem(s, 'own-video', 'end', -4, SONG))[0].end).toBe(MIN_ITEM_SECONDS);
    expect(trackOf(trimTrackItem(s, 'own-video', 'end', 12, SONG))[0].locked).toBe(true);
  });

  it('takes only the veil and a shorter end from a patch', () => {
    const s = locked();
    const out = trackOf(setTrackItemFields(s, 'own-video', { scrim: 0.5, clip: 'b.mp4', clip_speed: 2, start: 3, end: 15, clip_start: 1, transition_seconds: 1 }))[0];
    expect(out).toEqual({ ...own, scrim: 0.5, end: 15 });
    expect(setTrackItemFields(s, 'own-video', { end: 25, clip_speed: 2 })).toBe(s);
  });

  it('never adds an item over it: the only room is after its end', () => {
    const s = locked();
    expect(addTrackItem(s, 'b.mp4', 5, 15, SONG)).toBeNull();
    expect(addTrackItemUnderPiece(s, 0, 'b.mp4', SONG)).toBeNull();
    const short = setTrackItemFields(s, 'own-video', { end: 12 });
    const added = addTrackItem(short, 'b.mp4', 5, 25, SONG);
    expect(added && trackOf(added.script).map((it) => [it.id, it.start, it.end])).toEqual([['own-video', 0, 12], [added?.id, 12, 25]]);
    expect(trackProblems(added!.script, SONG)).toEqual([]);
    expect(gaps(trackOf(short), SONG)).toEqual([{ start: 12, end: 30 }]);
  });

  it('lets the item after it move only inside the room it leaves', () => {
    const s = script([{ ...own, end: 10 }, item('v1', 14, 20)]);
    const out = trackOf(moveTrackItem(s, 'v1', -9, SONG));
    expect(out.map((it) => [it.id, it.start, it.end])).toEqual([['own-video', 0, 10], ['v1', 10, 16]]);
  });
});
