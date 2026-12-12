import { TestBed } from '@angular/core/testing';

import type { PreviewVideoItem, Script, SongMap, VideoItem } from '@lab/animation-core';

import { MOTION_EDITOR_LANG } from '../provide-motion-editor';
import { MotionTimeline, type TimelineEdit } from './timeline';
import type { LaneClip } from './video-lane/video-lane';

const MAP: SongMap = {
  duration: 60,
  bpm: 120,
  beats: Array.from({ length: 120 }, (_, i) => i * 0.5),
  beatBase: 0,
  gridAnchored: true,
  sections: [{ tag: 'verse', start: 0, end: 60 }],
  words: [],
  wordsEstimated: false,
  loudnessHop: 0.5,
  loudness: [],
};
const item = (id: string, start: number, end: number, extra: Partial<VideoItem> = {}): VideoItem => ({ id, clip: 'a.mp4', start, end, ...extra });
const script = (video?: VideoItem[]): Script => ({ version: 1, pieces: [{ id: 'p1', start: 0, end: 30, part: 'blank' }, { id: 'p2', start: 30, end: 60, part: 'blank' }], ...(video ? { video } : {}) });
const CLIPS = new Map<string, LaneClip>([['a.mp4', { seconds: 8, width: 1280, height: 720 }]]);

function setup(s: Script, inputs: Record<string, unknown> = {}) {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [{ provide: MOTION_EDITOR_LANG, useValue: 'en' }] });
  const fixture = TestBed.createComponent(MotionTimeline);
  fixture.componentRef.setInput('songMap', MAP);
  fixture.componentRef.setInput('script', s);
  fixture.componentRef.setInput('zoom', 10);
  fixture.componentRef.setInput('videoTrack', true);
  fixture.componentRef.setInput('videoClips', CLIPS);
  for (const [k, v] of Object.entries(inputs)) fixture.componentRef.setInput(k, v);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const edits: TimelineEdit[] = [];
  const picks: (string | null)[] = [];
  const cuts: { item: string; at: number }[] = [];
  const joins: { first: string; second: string }[] = [];
  const removes: string[] = [];
  const gaps: { start: number; end: number }[] = [];
  const c = fixture.componentInstance;
  c.edit.subscribe((e) => edits.push(e));
  c.selectVideo.subscribe((x) => picks.push(x));
  c.cutVideo.subscribe((x) => cuts.push(x));
  c.joinVideo.subscribe((x) => joins.push(x));
  c.removeVideo.subscribe((x) => removes.push(x));
  c.pickVideoGap.subscribe((x) => gaps.push(x));
  const lane = () => el.querySelector('[data-testid="video-lane"]') as SVGElement;
  const blocks = () => Array.from(el.querySelectorAll('[data-testid="video-item-block"]')) as SVGElement[];
  const body = (id: string) => el.querySelector(`[data-item="${id}"] .block-body`) as SVGElement;
  const pointer = (target: Element, type: string, clientX: number, init: MouseEventInit = {}) => target.dispatchEvent(new MouseEvent(type, { clientX, bubbles: true, button: 0, ...init }));
  const last = (from: Script) => edits.filter((e) => e.change).at(-1)!.change!(from);
  return { fixture, el, edits, picks, cuts, joins, removes, gaps, lane, blocks, body, pointer, last };
}

describe('the video lane of the timeline', () => {
  it('is not drawn where the server has no video track', () => {
    const ctx = setup(script([item('v1', 0, 10)]), { videoTrack: false });
    expect(ctx.lane()).toBeNull();
    expect(ctx.el.querySelector('[data-testid="video-label"]')).toBeNull();
  });

  it('draws a block for each item on the song\'s axis, and a gap where there is none', () => {
    const ctx = setup(script([item('v1', 5, 15), item('v2', 20, 30)]));
    expect(ctx.el.querySelector('[data-testid="video-label"]')!.textContent).toContain('Video');
    expect(ctx.blocks().map((b) => [b.getAttribute('data-item'), (b.firstElementChild as SVGElement).getAttribute('x'), (b.firstElementChild as SVGElement).getAttribute('width')])).toEqual([['v1', '50', '100'], ['v2', '200', '100']]);
    expect(ctx.el.querySelectorAll('[data-testid="video-gap"]').length).toBe(3);
  });

  it('draws the whole lane empty for a script without a track', () => {
    const ctx = setup(script());
    expect(ctx.blocks()).toEqual([]);
    expect(ctx.el.querySelectorAll('[data-testid="video-gap"]').length).toBe(1);
  });

  it('draws the strip of a clip with the address the host gives, and a plain block when it cannot or the server could not', () => {
    const asked: [string, number, number][] = [];
    const ctx = setup(script([item('v1', 0, 16)]), { videoThumbUrl: (clip: string, count: number, height: number) => (asked.push([clip, count, height]), `/thumbs/${clip}?count=${count}&height=${height}`) });
    const image = ctx.el.querySelector('[data-testid="video-strip"]') as SVGImageElement;
    expect(image.getAttribute('href')).toMatch(/^\/thumbs\/a\.mp4\?count=\d+&height=44$/);
    expect(asked[0][0]).toBe('a.mp4');
    image.dispatchEvent(new Event('error'));
    ctx.fixture.detectChanges();
    expect(ctx.el.querySelector('[data-testid="video-strip"]')).toBeNull();
    expect(ctx.blocks().length).toBe(1);
    expect(setup(script([item('v1', 0, 16)])).el.querySelector('[data-testid="video-strip"]')).toBeNull();
  });

  it('crops the strip to the part of the file the item plays', () => {
    const ctx = setup(script([item('v1', 0, 4, { clip_start: 2, clip_end: 4 })]), { videoThumbUrl: () => '/t.png' });
    const image = ctx.el.querySelector('[data-testid="video-strip"]') as SVGImageElement;
    // 4 s at 10 px a second = 40 px for 2 s of the file's 8: the strip is 160 px wide and starts a quarter of it to the left.
    expect([image.getAttribute('width'), image.getAttribute('x')]).toEqual(['160', '-40']);
  });

  it('marks a part that repeats, a crossfade, an item outside the song and a refusal', () => {
    const preview = [{ id: 'v1', repeats: true }] as unknown as PreviewVideoItem[];
    const ctx = setup(script([item('v1', 0, 10), item('v2', 10, 20, { transition_seconds: 1 }), item('v3', 25, 70)]), { videoPreview: preview, videoOutside: ['v3'], videoProblems: { v2: 'clip_speed is not between 0.25 and 4' } });
    expect(ctx.el.querySelector('[data-item="v1"] [data-testid="video-repeats"]')).not.toBeNull();
    expect(ctx.el.querySelector('[data-item="v2"] [data-testid="video-fade"]')).not.toBeNull();
    expect(ctx.el.querySelector('[data-item="v3"] [data-testid="video-outside"]')).not.toBeNull();
    expect(ctx.el.querySelector('[data-item="v2"] [data-testid="video-refused"] title')!.textContent).toContain('clip_speed');
  });

  it('marks an item the server advises about, in the colour of advice and with its words as the title, and it blocks nothing', () => {
    const ctx = setup(script([item('v1', 0, 10), item('v2', 10, 20)]), { videoNotes: { v1: 'The clip leaves the accent at 2.1:1 on the bottom band.' } });
    const mark = ctx.el.querySelector('[data-item="v1"] [data-testid="video-advice-mark"]')!;
    expect(mark.querySelector('title')!.textContent).toContain('2.1:1');
    expect(ctx.el.querySelector('[data-item="v2"] [data-testid="video-advice-mark"]')).toBeNull();
    expect(ctx.el.querySelector('[data-item="v1"] [data-testid="video-refused"]')).toBeNull();
    expect(ctx.el.querySelector('[data-item="v1"] [data-testid="video-outside"]')).toBeNull();
    ctx.pointer(ctx.body('v1'), 'pointerdown', 20);
    ctx.pointer(ctx.lane(), 'pointermove', 80);
    expect(ctx.edits.length).toBeGreaterThan(0);
  });

  it('selects an item on a click, and the selected one offers to remove it', () => {
    const ctx = setup(script([item('v1', 0, 10)]));
    ctx.pointer(ctx.body('v1'), 'pointerdown', 20);
    ctx.pointer(ctx.lane(), 'pointerup', 20);
    expect(ctx.picks).toEqual(['v1']);
    expect(ctx.edits).toEqual([]);
    ctx.fixture.componentRef.setInput('videoSelected', 'v1');
    ctx.fixture.detectChanges();
    (ctx.el.querySelector('[data-testid="video-remove"]') as SVGElement).dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(ctx.removes).toEqual(['v1']);
  });

  it('moves a block by dragging it: begin, updates from where the press began, end; the beat attracts it', () => {
    const base = script([item('v1', 10, 20), item('v2', 30, 40)]);
    const ctx = setup(base);
    ctx.pointer(ctx.body('v1'), 'pointerdown', 100);
    ctx.pointer(ctx.lane(), 'pointermove', 125);
    expect(ctx.edits[0]).toEqual({ phase: 'begin' });
    expect(ctx.last(base).video![0]).toMatchObject({ start: 12.5, end: 22.5 });
    ctx.pointer(ctx.lane(), 'pointermove', 132);
    expect(ctx.last(base).video![0]).toMatchObject({ start: 13.0, end: 23.0 });
    ctx.pointer(ctx.lane(), 'pointermove', 500);
    expect(ctx.last(base).video![0]).toMatchObject({ start: 20, end: 30 });
    ctx.pointer(ctx.lane(), 'pointerup', 500);
    expect(ctx.edits.at(-1)).toEqual({ phase: 'end' });
    expect(ctx.picks).toEqual([]);
  });

  it('drags an edge, and with Shift the part of the file', () => {
    const base = script([item('v1', 10, 20)]);
    const ctx = setup(base, { videoPreview: [{ id: 'v1', speed: 1 }] });
    ctx.pointer(ctx.el.querySelector('[data-item="v1"] [data-testid="video-end"]')!, 'pointerdown', 200);
    ctx.pointer(ctx.lane(), 'pointermove', 230);
    expect(ctx.last(base).video![0]).toMatchObject({ start: 10, end: 23 });
    ctx.pointer(ctx.lane(), 'pointerup', 230);
    const shifted = setup(base, { videoPreview: [{ id: 'v1', speed: 1 }] });
    shifted.pointer(shifted.el.querySelector('[data-item="v1"] [data-testid="video-start"]')!, 'pointerdown', 100, { shiftKey: true });
    shifted.pointer(shifted.lane(), 'pointermove', 120);
    expect(shifted.last(base).video![0]).toMatchObject({ start: 10, end: 20, clip_start: 2 });
  });

  it('does not drag while it is locked: a press only selects', () => {
    const ctx = setup(script([item('v1', 10, 20)]), { locked: true });
    expect(ctx.el.querySelector('[data-testid="video-start"]')).toBeNull();
    ctx.pointer(ctx.body('v1'), 'pointerdown', 100);
    ctx.pointer(ctx.lane(), 'pointermove', 300);
    expect(ctx.edits).toEqual([]);
    expect(ctx.picks).toEqual(['v1']);
  });

  it('cuts at the playhead only when it is inside the selected item, and offers to join with the item that touches it', () => {
    const ctx = setup(script([item('v1', 0, 10), item('v2', 10, 20), item('v3', 25, 30, { clip: 'b.mp4' })]), { videoSelected: 'v1', playhead: 4 });
    (ctx.el.querySelector('[data-testid="video-cut"]') as SVGElement).dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(ctx.cuts).toEqual([{ item: 'v1', at: 4 }]);
    (ctx.el.querySelector('[data-testid="video-join"]') as SVGElement).dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(ctx.joins).toEqual([{ first: 'v1', second: 'v2' }]);
    ctx.fixture.componentRef.setInput('playhead', 15);
    ctx.fixture.detectChanges();
    expect(ctx.el.querySelector('[data-testid="video-cut"]')).toBeNull();
    ctx.fixture.componentRef.setInput('videoSelected', 'v3');
    ctx.fixture.detectChanges();
    expect(ctx.el.querySelector('[data-testid="video-join"]')).toBeNull();
  });

  it('is operated with the keys: arrows move, Shift moves the end, C cuts, J joins, Delete removes', () => {
    const base = script([item('v1', 10, 20), item('v2', 20, 30)]);
    const ctx = setup(base, { playhead: 12 });
    const key = (k: string, init: KeyboardEventInit = {}) => ctx.body('v1').dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, ...init }));
    key('ArrowLeft');
    expect(ctx.last(base).video![0]).toMatchObject({ start: 9.9, end: 19.9 });
    key('ArrowRight', { shiftKey: true });
    key('c');
    key('j');
    key('Delete');
    key(' ');
    expect(ctx.cuts).toEqual([{ item: 'v1', at: 12 }]);
    expect(ctx.joins).toEqual([{ first: 'v1', second: 'v2' }]);
    expect(ctx.removes).toEqual(['v1']);
    expect(ctx.picks).toEqual(['v1']);
  });

  it('offers a gap for a clip', () => {
    const ctx = setup(script([item('v1', 0, 20)]));
    ctx.pointer(ctx.el.querySelector('[data-testid="video-gap-add"]')!, 'pointerdown', 300);
    expect(ctx.gaps).toEqual([{ start: 20, end: 60 }]);
  });

  describe('the locked video of a lyric video over the person\'s own video', () => {
    const own = (end = 40): VideoItem => item('own-video', 0, end, { clip_start: 0, clip_speed: 1, scrim: 0.15, locked: true });

    it('marks the block as locked, with its words, and gives it no start handle', () => {
      const ctx = setup(script([own()]));
      expect(ctx.el.querySelector('[data-item="own-video"]')!.classList.contains('locked')).toBe(true);
      expect(ctx.el.querySelector('[data-testid="video-locked"] title')!.textContent).toContain('Your video');
      expect(ctx.el.querySelector('[data-testid="video-start"]')).toBeNull();
      expect(ctx.el.querySelector('[data-testid="video-end"]')).not.toBeNull();
    });

    it('does not move by dragging the block: a press only selects', () => {
      const ctx = setup(script([own()]));
      ctx.pointer(ctx.body('own-video'), 'pointerdown', 100);
      ctx.pointer(ctx.lane(), 'pointermove', 300);
      ctx.pointer(ctx.lane(), 'pointerup', 300);
      expect(ctx.edits).toEqual([]);
      expect(ctx.picks).toEqual(['own-video']);
    });

    it('takes its end in when the end handle is dragged, never out', () => {
      const base = script([own()]);
      const ctx = setup(base);
      ctx.pointer(ctx.el.querySelector('[data-testid="video-end"]')!, 'pointerdown', 400);
      ctx.pointer(ctx.lane(), 'pointermove', 300);
      expect(ctx.last(base).video![0]).toMatchObject({ end: 30, locked: true });
      ctx.pointer(ctx.lane(), 'pointermove', 500);
      expect(ctx.last(base).video![0].end).toBe(40);
    });

    it('has no tools when selected: no cut, no join, no remove', () => {
      const ctx = setup(script([own()]), { videoSelected: 'own-video' });
      expect(ctx.el.querySelector('[data-testid="video-remove"]')).toBeNull();
      expect(ctx.el.querySelector('[data-testid="video-cut"]')).toBeNull();
    });

    it('is not moved or removed by the keys, but its end comes in with Shift and the arrow', () => {
      const base = script([own()]);
      const ctx = setup(base);
      const key = (init: KeyboardEventInit) => ctx.body('own-video').dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, ...init }));
      key({ key: 'ArrowRight' });
      key({ key: 'Delete' });
      expect(ctx.edits).toEqual([]);
      expect(ctx.removes).toEqual([]);
      key({ key: 'ArrowLeft', shiftKey: true, ctrlKey: true });
      expect(ctx.last(base).video![0].end).toBe(39);
    });

    it('offers to add only the gap after its end, and none when the video fills the song', () => {
      const short = setup(script([own(40)]));
      expect(short.el.querySelectorAll('[data-testid="video-gap"]').length).toBe(1);
      short.pointer(short.el.querySelector('[data-testid="video-gap-add"]')!, 'pointerdown', 500);
      expect(short.gaps).toEqual([{ start: 40, end: 60 }]);
      const full = setup(script([own(60)]));
      expect(full.el.querySelectorAll('[data-testid="video-gap"]').length).toBe(0);
    });
  });
});
