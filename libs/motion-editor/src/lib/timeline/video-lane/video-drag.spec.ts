import type { Script, VideoItem } from '@lab/animation-core';
import { describe, expect, it } from 'vitest';

import { dragVideoItem, itemAtTime, joinCandidate } from './video-drag';

const item = (id: string, start: number, end: number, extra: Partial<VideoItem> = {}): VideoItem => ({ id, clip: 'a.mp4', start, end, ...extra });
const script = (video: VideoItem[]): Script => ({ version: 1, pieces: [{ id: 'p1', start: 0, end: 30, part: 'blank' }], video });
const SONG = 30;

describe('dragging an item of the video lane', () => {
  const s = script([item('v1', 2, 6), item('v2', 10, 14)]);

  it('moves a block by the distance of the pointer, from where the press began', () => {
    expect(dragVideoItem(s, 'v1', 'move', 2, SONG).video![0]).toMatchObject({ start: 4, end: 8 });
    expect(dragVideoItem(s, 'v1', 'move', 0.5, SONG).video![0]).toMatchObject({ start: 2.5, end: 6.5 });
  });

  it('snaps the start of a block to the beat', () => {
    const beat = (t: number): number => Math.round(t / 0.5) * 0.5;
    expect(dragVideoItem(s, 'v1', 'move', 0.6, SONG, beat).video![0]).toMatchObject({ start: 2.5, end: 6.5 });
  });

  it('stops a block at its neighbour and at the ends of the song', () => {
    expect(dragVideoItem(s, 'v1', 'move', 50, SONG).video![0]).toMatchObject({ start: 6, end: 10 });
    expect(dragVideoItem(s, 'v2', 'move', -50, SONG).video![1]).toMatchObject({ start: 6, end: 10 });
    expect(dragVideoItem(s, 'v1', 'move', -50, SONG).video![0]).toMatchObject({ start: 0, end: 4 });
  });

  it('drags an edge and stops it at the neighbour', () => {
    expect(dragVideoItem(s, 'v1', 'end', 1, SONG).video![0].end).toBe(7);
    expect(dragVideoItem(s, 'v1', 'end', 50, SONG).video![0].end).toBe(10);
    expect(dragVideoItem(s, 'v2', 'start', -50, SONG).video![1].start).toBe(6);
  });

  it('does not change the item when the pointer is back where it began', () => {
    expect(dragVideoItem(s, 'v1', 'move', 0, SONG)).toBe(s);
    expect(dragVideoItem(s, 'v1', 'end', 0, SONG)).toBe(s);
  });

  it('drags the part of the file an item plays, in seconds of the file (the speed turns seconds of the song into seconds of the file)', () => {
    const clip = { fileSeconds: 8, speed: 2 };
    expect(dragVideoItem(s, 'v1', 'clip-start', 1, SONG, undefined, clip).video![0].clip_start).toBe(2);
    expect(dragVideoItem(s, 'v1', 'clip-end', -1, SONG, undefined, clip).video![0].clip_end).toBe(6);
    expect(dragVideoItem(s, 'v1', 'clip-start', 1, SONG)).toBe(s);
    expect(dragVideoItem(s, 'v1', 'clip-start', 1, SONG, undefined, { fileSeconds: 0, speed: 1 })).toBe(s);
  });

  it('leaves the script as it is for an item that is not there', () => {
    expect(dragVideoItem(s, 'nope', 'move', 3, SONG)).toBe(s);
  });
});

describe('what is under the playhead and what can be joined', () => {
  const s = script([item('v1', 0, 5), item('v2', 5, 9), item('v3', 12, 14, { clip: 'b.mp4' })]);

  it('finds the item that holds a time, the later one at a shared edge', () => {
    expect(itemAtTime(s, 2)).toBe('v1');
    expect(itemAtTime(s, 5)).toBe('v2');
    expect(itemAtTime(s, 10)).toBeNull();
    expect(itemAtTime(s, 14)).toBeNull();
  });

  it('offers to join an item with the one that touches it on the same clip', () => {
    expect(joinCandidate(s, 'v1')).toBe('v2');
    expect(joinCandidate(s, 'v2')).toBeNull();
    expect(joinCandidate(s, 'v3')).toBeNull();
    expect(joinCandidate(s, 'nope')).toBeNull();
  });
});
