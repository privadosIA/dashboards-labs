import type { PreviewVideoItem } from '@lab/animation-core';
import { describe, expect, it } from 'vitest';

import { fileTime, itemAt, planVideo, scrimStrips } from './video-track-clock';

const item = (id: string, start: number, end: number, extra: Partial<PreviewVideoItem> = {}): PreviewVideoItem => ({ id, clip: `${id}.mp4`, url: `/${id}`, fileSeconds: 10, start, end, buildSeconds: end - start, scrim: 0.3, transitionSeconds: 0, from: 0, to: 10, speed: 1, repeats: false, ...extra });

describe('the second of the file at a song time', () => {
  it('maps the part of the file at the speed from the item\'s start: the formula of the server\'s request', () => {
    // from + ((t - start) * speed) mod (to - from), with a part of 3..9 played at half speed from second 12.
    const v = item('v', 12, 30, { from: 3, to: 9, speed: 0.5, repeats: true });
    expect(fileTime(v, 12)).toBe(3);
    expect(fileTime(v, 16)).toBe(5);
    expect(fileTime(v, 24)).toBe(3 + (6 % 6));
    expect(fileTime(v, 26)).toBe(3 + (7 % 6));
  });

  it('holds the last picture when the part does not repeat, and never goes before the start', () => {
    const v = item('v', 0, 20, { from: 0, to: 4, speed: 1, repeats: false });
    expect(fileTime(v, 3)).toBe(3);
    expect(fileTime(v, 15)).toBeCloseTo(4, 2);
    expect(fileTime(v, -2)).toBe(0);
  });

  it('is the start of the part when the part is empty', () => {
    expect(fileTime(item('v', 0, 5, { from: 2, to: 2 }), 3)).toBe(2);
  });

  it('repeats a part that is shorter than the item from its start: two seconds of the part at speed 2 on 1..3 go round twice', () => {
    const v = item('v', 10, 14, { from: 1, to: 3, speed: 2, repeats: true });
    expect([10, 10.5, 11, 11.5, 12].map((t) => fileTime(v, t))).toEqual([1, 2, 1, 2, 1]);
  });
});

describe('what is under the pages at a time', () => {
  const track = [item('a', 0, 10), item('b', 10, 20, { transitionSeconds: 2, scrim: 0.5, from: 1, to: 9 }), item('c', 25, 30, { scrim: 0.1 })];

  it('finds the item that holds a time, the later one at a shared edge', () => {
    expect(itemAt(track, 5)).toBe(0);
    expect(itemAt(track, 10)).toBe(1);
    expect(itemAt(track, 22)).toBe(-1);
    expect(itemAt(track, 30)).toBe(-1);
  });

  it('plays one item with its scrim', () => {
    const plan = planVideo(track, 4);
    expect(plan.layers.map((l) => [l.item.id, l.time, l.opacity])).toEqual([['a', 4, 1]]);
    expect(plan.scrim).toBe(0.3);
  });

  it('shows the design\'s background colour alone in a gap', () => {
    expect(planVideo(track, 22)).toEqual({ layers: [], scrim: 1 });
    expect(planVideo([], 3)).toEqual({ layers: [], scrim: 1 });
  });

  it('dissolves the two videos in the first seconds of an item that crossfades, the earlier one underneath and still playing', () => {
    const plan = planVideo(track, 11);
    expect(plan.layers.map((l) => [l.item.id, l.time, l.opacity])).toEqual([['a', fileTime(track[0], 11), 1], ['b', 2, 0.5]]);
    expect(plan.scrim).toBeCloseTo(0.3 * 0.5 + 0.5 * 0.5);
    expect(planVideo(track, 10).layers[1].opacity).toBe(0);
    expect(planVideo(track, 12).layers.map((l) => l.item.id)).toEqual(['b']);
  });

  it('does not dissolve an item that does not touch the one before, nor one with no crossfade', () => {
    expect(planVideo([item('a', 0, 5), item('b', 6, 12, { transitionSeconds: 2 })], 7).layers.map((l) => l.item.id)).toEqual(['b']);
    expect(planVideo([item('a', 0, 5), item('b', 5, 12)], 5.5).layers.map((l) => l.item.id)).toEqual(['b']);
  });
});

describe('the track of the server\'s real run (video-track-pruebas/RESULTADOS.md, commit b6d0a632)', () => {
  // The four items of `pieza-final.json`; the lengths of the files (and so `from`/`to`/`speed` of the automatic ones) are assumed here, the preview gives them.
  const run = [
    item('city', 0, 13.77, { clip: 'verso1.mp4', speed: 0.5, scrim: 0.35, from: 0, to: 7, repeats: false }),
    item('a', 13.77, 25.27, { clip: 'estribillo.mp4', scrim: 0.3, from: 0, to: 11.5, speed: 1 }),
    item('b', 25.27, 31, { clip: 'verso2.mp4', scrim: 0.35, transitionSeconds: 0.6, from: 0, to: 5.73, speed: 1 }),
    item('c', 33, 37.14, { clip: 'verso1.mp4', scrim: 0.35, from: 2, to: 7, speed: 1 }),
  ];

  it('plays the clip of the first item at half speed across two pieces', () => {
    expect(planVideo(run, 6.885).layers[0].time).toBeCloseTo(3.4425, 4);
  });

  it('dissolves the second clip over the first for 0.6 s from 25.27 and then plays it alone', () => {
    const during = planVideo(run, 25.27 + 0.3);
    expect(during.layers.map((l) => l.item.id)).toEqual(['a', 'b']);
    expect(during.layers[1].opacity).toBeCloseTo(0.5, 6);
    expect(planVideo(run, 26).layers.map((l) => l.item.id)).toEqual(['b']);
  });

  it('shows the background colour alone in the gap of 2 s (31 to 33) and plays the last clip from its 2nd second', () => {
    expect(planVideo(run, 32)).toEqual({ layers: [], scrim: 1 });
    expect(planVideo(run, 33).layers[0].time).toBe(2);
    expect(planVideo(run, 33.5).layers[0].time).toBeCloseTo(2.5, 6);
  });
});

describe('the strips of the local scrims', () => {
  it('has none for an item with no local scrims', () => {
    expect(scrimStrips(item('a', 0, 5))).toEqual([]);
    expect(planVideo([item('a', 0, 5)], 2).layers[0].strips).toEqual([]);
  });

  it('is the rows of the band with 6 % of fade above and below: the contract\'s profile for the three bands', () => {
    const [top, center, bottom] = (['top', 'center', 'bottom'] as const).map((band) => scrimStrips({ localScrims: [{ band, scrim: 0.5 }] })[0]);
    // top: rows 6 to 22 -> the box runs 0 to 28 (the fade above is cut by the edge of the frame at 0)
    expect([top.top, top.height]).toEqual([0, 28]);
    expect(top.from).toBeCloseTo(6 / 28, 6);
    expect(top.to).toBeCloseTo(22 / 28, 6);
    // centre: rows 42 to 58 -> 36 to 64
    expect([center.top, center.height]).toEqual([36, 28]);
    expect(center.from).toBeCloseTo(6 / 28, 6);
    expect(center.to).toBeCloseTo(22 / 28, 6);
    // bottom: rows 78 to 94 -> 72 to 100
    expect([bottom.top, bottom.height]).toEqual([72, 28]);
    expect(bottom.from).toBeCloseTo(6 / 28, 6);
    expect(bottom.to).toBeCloseTo(22 / 28, 6);
    expect([top.scrim, center.scrim, bottom.scrim]).toEqual([0.5, 0.5, 0.5]);
  });

  it('keeps a scrim inside 0 to 1 and the strips of each item with its layer, so a crossfade can fade them with it', () => {
    expect(scrimStrips({ localScrims: [{ band: 'bottom', scrim: 3 }] })[0].scrim).toBe(1);
    const track = [item('a', 0, 10), item('b', 10, 20, { transitionSeconds: 2, localScrims: [{ band: 'bottom', scrim: 0.5 }] })];
    const plan = planVideo(track, 11);
    expect(plan.layers.map((l) => [l.item.id, l.opacity, l.strips.length])).toEqual([['a', 1, 0], ['b', 0.5, 1]]);
  });
});
