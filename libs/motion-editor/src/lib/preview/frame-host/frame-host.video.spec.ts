import { TestBed, type ComponentFixture } from '@angular/core/testing';
import type { PreviewVideoItem } from '@lab/animation-core';

import { MOTION_EDITOR_LANG } from '../../provide-motion-editor';
import { FrameHost } from './frame-host';

const item = (id: string, start: number, end: number, extra: Partial<PreviewVideoItem> = {}): PreviewVideoItem => ({ id, clip: `${id}.mp4`, url: `http://server/${id}.mp4`, fileSeconds: 10, start, end, buildSeconds: end - start, scrim: 0.3, transitionSeconds: 0, from: 0, to: 10, speed: 1, repeats: false, ...extra });

function setup() {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [{ provide: MOTION_EDITOR_LANG, useValue: 'en' }] });
  const fixture: ComponentFixture<FrameHost> = TestBed.createComponent(FrameHost);
  fixture.componentRef.setInput('pages', []);
  fixture.componentRef.setInput('time', 0);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const videos = Array.from(el.querySelectorAll('video')) as HTMLVideoElement[];
  const calls = { play: [0, 0], pause: [0, 0] };
  videos.forEach((v, k) => {
    let current = 0;
    let paused = true;
    Object.defineProperty(v, 'currentTime', { get: () => current, set: (x: number) => (current = x), configurable: true });
    Object.defineProperty(v, 'paused', { get: () => paused, configurable: true });
    v.play = () => ((calls.play[k]++, (paused = false), Promise.resolve()));
    v.pause = () => ((calls.pause[k]++, (paused = true)));
    v.load = () => undefined;
  });
  const show = (video: readonly PreviewVideoItem[], time: number, playing = false, background = '#112233') => {
    fixture.componentRef.setInput('video', video);
    fixture.componentRef.setInput('background', background);
    fixture.componentRef.setInput('playing', playing);
    fixture.componentRef.setInput('time', time);
    fixture.detectChanges();
  };
  const opacity = (k: number) => videos[k].style.opacity;
  return { fixture, el, videos, calls, show, opacity };
}

describe('FrameHost: the video track under the pages', () => {
  it('draws no video, scrim or note for a script without a track', () => {
    const { el, show } = setup();
    show([], 3);
    expect(el.querySelector('[data-testid="video-scrim"]')).toBeNull();
    expect(el.querySelector('[data-testid="video-approx"]')).toBeNull();
    expect(el.querySelector('[data-testid="video-missing"]')).toBeNull();
  });

  it('puts the video of the item that holds the time at the second of its file, with its scrim in the design\'s colour', () => {
    const { el, videos, show, opacity } = setup();
    show([item('v', 12, 30, { from: 3, to: 9, speed: 0.5, repeats: true, scrim: 0.4 })], 16);
    expect(videos[0].getAttribute('src')).toBe('http://server/v.mp4');
    expect(videos[0].currentTime).toBe(5);
    expect(videos[0].playbackRate).toBe(0.5);
    expect(opacity(0)).toBe('1');
    expect(opacity(1)).toBe('0');
    const scrim = el.querySelector('[data-testid="video-scrim"]') as HTMLElement;
    expect([scrim.style.opacity, scrim.style.background]).toEqual(['0.4', 'rgb(17, 34, 51)']);
    expect(el.querySelector('[data-testid="video-approx"]')!.textContent).toContain('approximately');
  });

  it('shows the design\'s colour alone in a gap: no video, the scrim all the way', () => {
    const { el, videos, show, opacity } = setup();
    show([item('a', 0, 5), item('b', 8, 12)], 6);
    expect([opacity(0), opacity(1)]).toEqual(['0', '0']);
    expect((el.querySelector('[data-testid="video-scrim"]') as HTMLElement).style.opacity).toBe('1');
    expect(videos[0].getAttribute('src')).toBeNull();
    expect(el.querySelector('[data-testid="video-approx"]')).toBeNull();
  });

  it('dissolves the two videos in a crossfade, the earlier one underneath', () => {
    const { videos, show, opacity } = setup();
    show([item('a', 0, 10), item('b', 10, 20, { transitionSeconds: 2 })], 11);
    expect(videos.map((v) => v.getAttribute('src'))).toEqual(['http://server/a.mp4', 'http://server/b.mp4']);
    expect([opacity(0), opacity(1)]).toEqual(['1', '0.5']);
    show([item('a', 0, 10), item('b', 10, 20, { transitionSeconds: 2 })], 13);
    expect([opacity(0), opacity(1)]).toEqual(['0', '1']);
  });

  it('frees the element of a clip the time has left and gives the next clip a free one', () => {
    const { videos, show } = setup();
    show([item('a', 0, 10), item('b', 10, 20)], 4);
    expect(videos.map((v) => v.getAttribute('src'))).toEqual(['http://server/a.mp4', null]);
    show([item('a', 0, 10), item('b', 10, 20)], 12);
    const holding = videos.filter((v) => v.getAttribute('src') === 'http://server/b.mp4');
    expect(holding.length).toBe(1);
    expect(holding[0].currentTime).toBe(2);
    expect(videos.filter((v) => v.getAttribute('src') !== null).length).toBe(1);
  });

  it('plays with the clock and seeks only when the video drifts a quarter of a second', () => {
    const { videos, calls, show } = setup();
    show([item('a', 0, 20)], 1, true);
    expect(calls.play[0]).toBe(1);
    videos[0].currentTime = 1.1;
    show([item('a', 0, 20)], 1.2, true);
    expect(videos[0].currentTime).toBe(1.1);
    show([item('a', 0, 20)], 3, true);
    expect(videos[0].currentTime).toBe(3);
  });

  it('is set exactly while paused and when it is seeked', () => {
    const { videos, calls, show } = setup();
    show([item('a', 0, 20)], 5);
    expect(videos[0].currentTime).toBe(5);
    expect(calls.play[0]).toBe(0);
    show([item('a', 0, 20)], 5.5);
    expect(videos[0].currentTime).toBe(5.5);
  });

  it('says the video cannot be shown for an item with no address, and for one that fails to load, and the page and clock go on', () => {
    const { el, videos, show } = setup();
    show([item('a', 0, 20, { url: undefined })], 3);
    expect(el.querySelector('[data-testid="video-missing"]')!.textContent).toContain('cannot be shown');
    expect(videos[0].getAttribute('src')).toBeNull();
    const again = setup();
    again.show([item('a', 0, 20)], 3);
    again.videos[0].dispatchEvent(new Event('error'));
    again.fixture.detectChanges();
    expect(again.el.querySelector('[data-testid="video-missing"]')).not.toBeNull();
    expect(again.opacity(0)).toBe('1');
  });

  it('lays a strip of the design\'s colour over the band of the verse, with the profile of the server: the rows, the fades and the scrim', () => {
    const { el, show } = setup();
    show([item('v', 0, 20, { localScrims: [{ band: 'bottom', scrim: 0.5 }] })], 5);
    const strips = [...el.querySelectorAll('[data-testid="video-strip-scrim"]')] as HTMLElement[];
    expect(strips).toHaveLength(1);
    expect([strips[0].style.top, strips[0].style.height, strips[0].style.opacity, strips[0].getAttribute('data-band')]).toEqual(['72%', '28%', '1', 'bottom']);
    const gradient = strips[0].style.background;
    expect(gradient).toContain('linear-gradient');
    expect(gradient).toContain('21.4%');
    expect(gradient).toContain('78.6%');
    // the global scrim stays as it was
    expect((el.querySelector('[data-testid="video-scrim"]') as HTMLElement).style.opacity).toBe('0.3');
  });

  it('draws no strip for an item with no local scrims, nor in a gap, and takes it away when the clock leaves the item', () => {
    const { el, show } = setup();
    show([item('v', 0, 10, { localScrims: [{ band: 'top', scrim: 0.4 }] }), item('w', 12, 20)], 15);
    expect(el.querySelectorAll('[data-testid="video-strip-scrim"]')).toHaveLength(0);
    show([item('v', 0, 10, { localScrims: [{ band: 'top', scrim: 0.4 }] }), item('w', 12, 20)], 5);
    expect(el.querySelectorAll('[data-testid="video-strip-scrim"]')).toHaveLength(1);
    show([item('v', 0, 10, { localScrims: [{ band: 'top', scrim: 0.4 }] }), item('w', 12, 20)], 11);
    expect(el.querySelectorAll('[data-testid="video-strip-scrim"]')).toHaveLength(0);
  });

  it('fades the strip with its layer through a crossfade', () => {
    const { el, show } = setup();
    const track = [item('a', 0, 10), item('b', 10, 20, { transitionSeconds: 2, localScrims: [{ band: 'center', scrim: 0.6 }] })];
    show(track, 11);
    expect((el.querySelector('[data-testid="video-strip-scrim"]') as HTMLElement).style.opacity).toBe('0.5');
    show(track, 13);
    expect((el.querySelector('[data-testid="video-strip-scrim"]') as HTMLElement).style.opacity).toBe('1');
  });
});
